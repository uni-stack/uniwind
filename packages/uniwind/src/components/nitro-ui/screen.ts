import type { EdgeInsets, ListenerSubscription, ViewController } from 'nitro-ui-renderer'
import { StyleDependency } from '../../common/consts'
import { UniwindListener } from '../../core/listener'
import type { UniwindScreen } from '../../core/types'

type Insets = UniwindScreen['insets']

const toInsets = ({ top, right, bottom, left }: EdgeInsets): Insets => ({ top, right, bottom, left })

const areEqual = (a: Insets, b: Insets) => a.top === b.top && a.right === b.right && a.bottom === b.bottom && a.left === b.left

// The safe area of a view controller. In NitroUI every navigation screen is one and passes itself down through
// React context, so a component belongs to the closest one, as NitroUI's useSafeAreaInsets does.
class Screen implements UniwindScreen {
    private watchers = 0
    private watched: Insets | undefined
    private rendered: Insets | undefined
    private subscription: ListenerSubscription | undefined

    constructor(private readonly viewController: ViewController) {}

    // Read from the native view until a mounted component watches the screen. A render can be thrown away,
    // so a listener added from one could never be removed.
    get insets() {
        if (this.watched !== undefined) {
            return this.watched
        }

        const insets = toInsets(this.viewController.view.safeAreaInsets)

        // the same object while the values stay, so styles keep their cache key
        if (this.rendered === undefined || !areEqual(this.rendered, insets)) {
            this.rendered = insets
        }

        return this.rendered
    }

    // Keeps the insets current while the components that use them are mounted, called from a layout effect or a ref
    watch() {
        this.watchers++

        if (this.watchers === 1) {
            const rendered = this.rendered

            this.watched = toInsets(this.viewController.view.safeAreaInsets)
            this.subscription = this.viewController.addOnSafeAreaInsetsChangedListener(insets => this.update(toInsets(insets)))

            // the safe area can change between the render and the mount
            if (rendered !== undefined && !areEqual(rendered, this.watched)) {
                UniwindListener.notify([StyleDependency.Insets])
            }
        }

        let isWatching = true

        return () => {
            if (!isWatching) {
                return
            }

            isWatching = false
            this.watchers--

            if (this.watchers === 0) {
                this.subscription?.remove()
                this.subscription = undefined
                this.rendered = this.watched
                this.watched = undefined
            }
        }
    }

    private update(insets: Insets) {
        if (this.watched !== undefined && areEqual(this.watched, insets)) {
            return
        }

        this.watched = insets
        UniwindListener.notify([StyleDependency.Insets])
    }
}

const screens = new WeakMap<ViewController, Screen>()

export const getScreen = (viewController: ViewController | undefined) => {
    if (viewController === undefined) {
        return undefined
    }

    let screen = screens.get(viewController)

    if (screen === undefined) {
        screen = new Screen(viewController)
        screens.set(viewController, screen)
    }

    return screen
}
