import { Application, renderRoot as nitroRenderRoot, ViewController, Window } from 'nitro-ui-renderer'
import { type ComponentType, createElement } from 'react'
import { Uniwind } from '../../core'
import { updateWindow } from '../../platforms/nitro-ui/host'

let isWindowTracked = false

// Uniwind has one window size and one set of insets, so they follow the first root
const trackWindow = (controller: ViewController) => {
    if (isWindowTracked) {
        return
    }

    isWindowTracked = true
    updateWindow(controller.view.getFrame())
    Uniwind.updateInsets(controller.view.safeAreaInsets)
    controller.addOnSizeChangedListener(updateWindow)
    controller.addOnSafeAreaInsetsChangedListener(insets => Uniwind.updateInsets(insets))
}

export const renderRoot: typeof nitroRenderRoot = (reactElement, rootViewController) => {
    trackWindow(rootViewController)
    nitroRenderRoot(reactElement, rootViewController)
}

// NitroUI's registerApp, calling the renderRoot above instead of NitroUI's own
export const registerApp = (App: ComponentType) => {
    Application.registerRoot(scene => {
        const controller = new ViewController()

        controller.view.setBackgroundColor(0xffffffff)
        renderRoot(createElement(App), controller)

        return new Window(scene, controller)
    })
}
