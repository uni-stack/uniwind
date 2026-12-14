// What the NitroUI bundler plugin compiles `<View className>`, `<Text className>` and `<Image className>` to
// (see bundler/adapters/nitro-ui/compile.ts). It is not meant to be imported by hand.
//
// The elements become Uniwind's own NitroUI views with one prop, `uw`: a frame naming the class string and the
// scope it resolves in (scoped theme, layout direction, scoped variables and the screen whose safe area it uses).
// The wrapper components are gone, so a render costs what NitroUI's own views cost. When a theme, variable, the
// window or a screen's safe area changes, Uniwind resolves the frames that depend on it again and writes the new
// styles straight to their views, without a render.

import { Application, processColor, registerView, ViewControllerContext, viewPropsSetters } from 'nitro-ui-renderer'
import { ImageView, Label } from 'nitro-ui-renderer/hybrids'
import { use } from 'react'
import { StyleDependency } from '../../common/consts'
import { useUniwindContext } from '../../core/context'
import { UniwindListener } from '../../core/listener'
import { UniwindStore } from '../../core/native'
import { type NitroStyles, reportUnsupportedStyles } from '../../core/native/finalizeStyles.nitro'
import type { UniwindContextType } from '../../core/types'
import { requestLayout } from './renderRoot'
import { getScreen } from './screen'

type Kind = 'View' | 'Text' | 'Image'

type Screen = NonNullable<ReturnType<typeof getScreen>>

type Scope = {
    context: UniwindContextType
    screen: Screen | undefined
}

type Frame = {
    kind: Kind
    className: string
    scope: Scope
    // the styles of the current theme and runtime, and what they depend on
    styles: NitroStyles | undefined
    dependencySum: number
    // the views on screen that use this frame
    views: Set<NativeView>
}

type NativeView = Record<string, any> & { afterUpdate(): void }

type ViewState = {
    frame: Frame
    applied: NitroStyles
    attached: boolean
    // stops following the screen's safe area
    unwatch: (() => void) | undefined
}

const insetsDependency = 1 << StyleDependency.Insets
const viewStates = new WeakMap<NativeView, ViewState>()
const framesByScope = new WeakMap<Scope, Map<string, Frame>>()
// frames with at least one view on screen
const mountedFrames = new Set<Frame>()

const resolve = (frame: Frame) => {
    const { styles, dependencySum } = UniwindStore.getStyles(frame.className, undefined, undefined, frame.scope.context, frame.scope.screen)

    frame.styles = styles as unknown as NitroStyles
    frame.dependencySum = dependencySum
    reportUnsupportedStyles(frame.styles, frame.className, frame.kind)

    return frame.styles
}

// The same frame for the same class string in the same scope, so NitroUI skips `uw` on renders that change nothing
export const frame = (kind: Kind, className: string, scope: Scope): Frame => {
    let frames = framesByScope.get(scope)

    if (frames === undefined) {
        frames = new Map()
        framesByScope.set(scope, frames)
    }

    const key = kind + className
    let existing = frames.get(key)

    if (existing === undefined) {
        existing = { kind, className, scope, styles: undefined, dependencySum: 0, views: new Set() }
        frames.set(key, existing)
    }

    return existing
}

const noScreen = {}
const scopes = new WeakMap<UniwindContextType, WeakMap<object, Scope>>()

// Where the component renders: one object for each Uniwind context and screen
export const useScope = (): Scope => {
    'use no memo'
    const context = useUniwindContext()
    const screen = getScreen(use(ViewControllerContext))
    let byScreen = scopes.get(context)

    if (byScreen === undefined) {
        byScreen = new WeakMap()
        scopes.set(context, byScreen)
    }

    let scope = byScreen.get(screen ?? noScreen)

    if (scope === undefined) {
        scope = { context, screen }
        byScreen.set(screen ?? noScreen, scope)
    }

    return scope
}

const isGradient = (value: unknown): value is Record<string, any> => typeof value === 'object' && value !== null

const toBoxShadow = (shadow: Record<string, any>) => ({
    offsetX: shadow.offsetX,
    offsetY: shadow.offsetY,
    blurRadius: shadow.blurRadius ?? 0,
    spreadDistance: shadow.spreadDistance ?? 0,
    color: processColor(shadow.color),
    inset: shadow.inset ?? false,
})

// The gradient and the shadows, which only View draws
const applyViewOnly = (view: NativeView, next: Record<string, any>, previous: Record<string, any> | undefined) => {
    const background = next.background

    if (isGradient(background)) {
        if (background !== previous?.background) {
            const { type: _type, ...gradient } = background

            view.setBackgroundGradient({ ...gradient, colors: background.colors.map(processColor) })
        }
    } else if (isGradient(previous?.background)) {
        // only a color replaces a gradient natively, and the shared setter skips a color that didn't change
        view.setBackgroundColor(background === undefined ? undefined : processColor(background))
    }

    if (next.boxShadow !== previous?.boxShadow) {
        view.setBoxShadows((next.boxShadow ?? []).map(toBoxShadow))
    }
}

// Same defaults as NitroUI's own Text (components/Text.tsx) and Image
const propSetters: Record<Kind, Record<string, (view: NativeView, value: any) => void>> = {
    View: {},
    Text: {
        color: (view, value) => {
            view.color = value === undefined ? 0x000000ff : processColor(value)
        },
        fontSize: (view, value) => {
            view.fontSize = value ?? 17
        },
        fontWeight: (view, value) => {
            view.fontWeight = value ?? 'regular'
        },
        lineHeight: (view, value) => {
            view.lineHeight = value
        },
        textAlign: (view, value) => {
            view.textAlign = value
        },
        numberOfLines: (view, value) => {
            view.numberOfLines = value ?? 0
        },
        ellipsizeMode: (view, value) => {
            view.ellipsizeMode = value ?? 'tail'
        },
    },
    Image: {
        resizeMode: (view, value) => {
            view.resizeMode = value
        },
    },
}

const isSameLayout = (next: Record<string, any>, previous: Record<string, any>) => {
    if (next === previous) {
        return true
    }

    const keys = Object.keys(next)

    return keys.length === Object.keys(previous).length && keys.every(key => next[key] === previous[key])
}

// Writes the difference between two resolved styles to a view. Returns whether its layout changed:
// a layout prop, or for Text a typography prop, which changes the size it measures.
const apply = (view: NativeView, kind: Kind, next: NitroStyles, previous: NitroStyles | undefined) => {
    let textChanged = false

    if (next.layout !== previous?.layout) {
        viewPropsSetters.layout?.(view as never, next.layout, previous?.layout)
    }

    if (next.style !== previous?.style) {
        // without the gradient, which the shared setter can't take: View draws it below
        viewPropsSetters.style?.(view as never, next.sharedStyle, previous?.sharedStyle)

        if (kind === 'View') {
            applyViewOnly(view, next.style, previous?.style)
        }

        if (kind === 'Image' && next.style.tintColor !== previous?.style.tintColor) {
            view.setTintColor(next.style.tintColor === undefined ? undefined : processColor(next.style.tintColor))
        }

        // drop shadows, which NitroUI's shared style setter doesn't draw
        if (kind === 'Image' && next.style.filter !== previous?.style.filter) {
            view.setDropShadows((next.style.filter ?? []).map(({ dropShadow }) => ({
                offsetX: dropShadow.offsetX,
                offsetY: dropShadow.offsetY,
                standardDeviation: dropShadow.standardDeviation ?? 0,
                color: processColor(dropShadow.color),
            })))
        }
    }

    if (next.props !== previous?.props) {
        const setters = propSetters[kind]
        const props = next.props as Record<string, any>
        const previousProps = (previous?.props ?? {}) as Record<string, any>

        for (const key in setters) {
            if (props[key] !== previousProps[key]) {
                setters[key]!(view, props[key])
                textChanged ||= kind === 'Text' && key !== 'color'
            }
        }
    }

    return previous !== undefined && (textChanged || !isSameLayout(next.layout, previous.layout))
}

const attach = (view: NativeView, state: ViewState) => {
    state.attached = true
    state.frame.views.add(view)
    mountedFrames.add(state.frame)

    if ((state.frame.dependencySum & insetsDependency) !== 0) {
        state.unwatch = state.frame.scope.screen?.watch()
    }
}

const detach = (view: NativeView, state: ViewState) => {
    state.attached = false
    state.frame.views.delete(view)
    state.unwatch?.()
    state.unwatch = undefined

    if (state.frame.views.size === 0) {
        mountedFrames.delete(state.frame)
    }
}

// NitroUI calls this when the element gets a new frame: on mount, and when its class string or scope changes
const commit = (view: NativeView, next: Frame) => {
    const state = viewStates.get(view)
    // resolved again, as a frame not on screen doesn't follow changes
    const styles = resolve(next)

    if (state === undefined) {
        apply(view, next.kind, styles, undefined)
        viewStates.set(view, { frame: next, applied: styles, attached: false, unwatch: undefined })

        return
    }

    if (state.attached && state.frame !== next) {
        detach(view, state)
        state.frame = next
        attach(view, state)
    }

    state.frame = next
    apply(view, next.kind, styles, state.applied)
    state.applied = styles
}

// The ref of every compiled element: a view on screen follows changes until it unmounts
export const hostRef = (view: NativeView | null) => {
    const state = view === null ? undefined : viewStates.get(view)

    if (view === null || state === undefined) {
        return undefined
    }

    attach(view, state)

    // a change landed between the render and the mount
    const styles = resolve(state.frame)

    if (styles !== state.applied) {
        // NitroUI laid the root out before React attached the refs, so a layout change needs another pass
        const layoutChanged = apply(view, state.frame.kind, styles, state.applied)

        state.applied = styles
        view.afterUpdate()

        if (layoutChanged) {
            requestLayout()
        }
    }

    return () => detach(view, state)
}

let dirty = 0
let isFlushScheduled = false

// Runs after every listener of the change, the store's cache included, has seen it
const flush = () => {
    const changed = dirty
    let layoutChanged = false

    dirty = 0
    isFlushScheduled = false

    for (const frame of mountedFrames) {
        // a stylesheet reload changes everything, also for a class string resolved before its styles existed
        if (changed !== allDependencies && (frame.dependencySum & changed) === 0) {
            continue
        }

        const styles = resolve(frame)

        for (const view of frame.views) {
            const state = viewStates.get(view)!

            if (state.applied === styles) {
                continue
            }

            layoutChanged = apply(view, frame.kind, styles, state.applied) || layoutChanged
            state.applied = styles
            view.afterUpdate()
        }
    }

    if (layoutChanged) {
        requestLayout()
    }
}

const dependencies = [
    StyleDependency.ColorScheme,
    StyleDependency.Theme,
    StyleDependency.Dimensions,
    StyleDependency.Orientation,
    StyleDependency.Insets,
    StyleDependency.FontScale,
    StyleDependency.Rtl,
    StyleDependency.AdaptiveThemes,
    StyleDependency.Variables,
]

const allDependencies = dependencies.reduce((sum, dependency) => sum | 1 << dependency, 0)

dependencies.forEach(dependency => {
    UniwindListener.subscribe(() => {
        dirty |= 1 << dependency

        if (!isFlushScheduled) {
            isFlushScheduled = true
            queueMicrotask(flush)
        }
    }, [dependency])
})

const register = registerView as unknown as (type: string, factory: (props: any) => unknown, setters: object) => unknown

const withFrame = (setters: object) =>
    Object.assign(Object.create(viewPropsSetters) as object, setters, {
        uw: (view: NativeView, next: Frame) => commit(view, next),
    })

export const ViewType = register('UniwindView', () => Application.createView(), withFrame({}))

type TextInteraction = { explicit: boolean | undefined; hasGestures: boolean }

const textInteractions = new WeakMap<NativeView, TextInteraction>()

// As in NitroUI's Text: a label takes touches only with user interaction enabled, which gestures enable
// unless an explicit isUserInteractionEnabled says otherwise, in whichever order the two props are applied
const updateTextInteraction = (view: NativeView, change: Partial<TextInteraction>) => {
    const next = { ...textInteractions.get(view) ?? { explicit: undefined, hasGestures: false }, ...change }

    textInteractions.set(view, next)
    view.isUserInteractionEnabled = next.explicit ?? next.hasGestures
}

// Text takes its content as `text`, as NitroUI treats string children as content only for its own Text
export const TextType = register(
    'UniwindText',
    // iOS picks the text renderer when the label is created
    (props: { iosRenderer?: Label['iosRenderer'] }) => new Label(props.iosRenderer),
    withFrame({
        text: (view: NativeView, value: unknown) => {
            // what React renders of each child: nothing for null, undefined and booleans
            const toText = (child: unknown): string =>
                typeof child === 'string'
                    ? child
                    : typeof child === 'number' || typeof child === 'bigint'
                    ? String(child)
                    : Array.isArray(child)
                    ? child.map(toText).join('')
                    : ''

            view.text = toText(value)
        },
        ellipsizeMode: (view: NativeView, value: unknown) => {
            view.ellipsizeMode = value ?? 'tail'
        },
        isUserInteractionEnabled: (view: NativeView, value: unknown) => {
            updateTextInteraction(view, { explicit: value as boolean | undefined })
        },
        gestureRecognizers: (view: NativeView, value: unknown) => {
            updateTextInteraction(view, { hasGestures: Array.isArray(value) && value.length > 0 })
            viewPropsSetters.gestureRecognizers?.(view as never, value as never)
        },
    }),
)

// The props of NitroUI's Image (components/Image/Image.tsx)
export const ImageType = register(
    'UniwindImage',
    () => new ImageView(),
    withFrame({
        image: (view: NativeView, value: unknown) => {
            view.image = value
        },
        recyclingKey: (view: NativeView, value: unknown) => {
            view.recyclingKey = value
        },
        decodeSize: (view: NativeView, value: unknown) => {
            view.decodeSize = value
        },
        androidEnableHardwareBitmap: (view: NativeView, value: unknown) => {
            view.androidEnableHardwareBitmap = value
        },
    }),
)
