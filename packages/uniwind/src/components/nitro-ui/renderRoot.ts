import { Application, renderRoot as nitroRenderRoot, ViewController, Window } from 'nitro-ui-renderer'
import { type ComponentType, createElement, Fragment, useInsertionEffect, useSyncExternalStore } from 'react'
import { Uniwind } from '../../core'
import { updateWindow } from '../../platforms/nitro-ui/host'

let isWindowTracked = false

// syncColorScheme is protected to keep it off the public Uniwind API
const config = Uniwind as unknown as { syncColorScheme: () => void }

// Uniwind has one window size, and the insets of code outside a component, so they follow the first root
const trackWindow = (controller: ViewController) => {
    // On iOS the color scheme can't be read before the app has a window, which may be the case when Uniwind
    // is installed. NitroUI's splash window exists by the time a root renders, so it is read again before the
    // first render, and after the root's window is created in registerApp.
    config.syncColorScheme()

    if (isWindowTracked) {
        return
    }

    isWindowTracked = true
    updateWindow(controller.view.getFrame())
    Uniwind.updateInsets(controller.view.safeAreaInsets)
    controller.addOnSizeChangedListener(updateWindow)
    controller.addOnSafeAreaInsetsChangedListener(insets => Uniwind.updateInsets(insets))
}

// NitroUI lays a root out at the end of a React commit that changed something, and gives no other way to ask
// for it. When Uniwind writes a size or a position without React, the anchor of each root renders again: React
// commits it right away (an update through useSyncExternalStore is synchronous), and its insertion effect is the
// change that makes NitroUI lay the root out. The same approach as Unistyles' NitroUI port.
let version = 0
const anchors = new Set<() => void>()

const subscribe = (onChange: () => void) => {
    anchors.add(onChange)

    return () => {
        anchors.delete(onChange)
    }
}

const getVersion = () => version

const noop = () => {}

const LayoutAnchor = () => {
    const current = useSyncExternalStore(subscribe, getVersion, getVersion)

    useInsertionEffect(noop, [current])

    return null
}

export const requestLayout = () => {
    version++
    anchors.forEach(onChange => onChange())
}

export const renderRoot: typeof nitroRenderRoot = (reactElement, rootViewController) => {
    trackWindow(rootViewController)
    nitroRenderRoot(createElement(Fragment, null, reactElement, createElement(LayoutAnchor)), rootViewController)
}

// NitroUI's registerApp, calling the renderRoot above instead of NitroUI's own
export const registerApp = (App: ComponentType) => {
    Application.registerRoot(scene => {
        const controller = new ViewController()

        controller.view.setBackgroundColor(0xffffffff)
        renderRoot(createElement(App), controller)

        const window = new Window(scene, controller)

        config.syncColorScheme()

        return window
    })
}
