import { Platform } from 'nitro-ui-core'
import { Appearance } from 'nitro-ui-renderer'
import { ColorScheme } from '../../common/consts'
import type { UniwindHost } from '../../core/host'

type Window = ReturnType<UniwindHost['getWindow']>

// NitroUI has no global window size. The size of the first root view controller's view stands in for it,
// reported by the renderRoot wrapper (components/nitro-ui/renderRoot) and 0×0 until then.
let currentWindow: Window = { width: 0, height: 0 }
let onWindowChange: ((window: Window) => void) | undefined

export const updateWindow = ({ width, height }: Window) => {
    currentWindow = { width, height }
    onWindowChange?.(currentWindow)
}

// NitroUI has no RTL, pixel ratio, font scale or platform color APIs yet,
// so those fall back to fixed values until it does.
export const nitroUIHost: UniwindHost = {
    platform: Platform.OS,
    hairlineWidth: 1,
    getWindow: () => currentWindow,
    onWindowChange: listener => {
        onWindowChange = listener
    },
    getColorScheme: () => {
        try {
            return Appearance.getColorScheme() as ColorScheme
        } catch {
            // iOS throws before the app's first window is created
            return ColorScheme.Light
        }
    },
    onColorSchemeChange: listener => {
        Appearance.addOnColorSchemeChangedListener(colorScheme => listener(colorScheme as ColorScheme))
    },
    // Native UI (tab bar, status bar, keyboard) should follow the theme through Appearance.setColorScheme, but we can't
    // call it until NitroUI ships a fix: on Android (NitroUI 0.4.0) it recreates the Activity, which freezes the app
    // for about 1.5 s on every theme switch. Once a NitroUI release switches the scheme without recreating the Activity,
    // call Appearance.setColorScheme(colorScheme ?? 'auto') here again, restore the development reset in index.ts and
    // the color scheme harness test.
    setColorScheme: () => {},
    isRTL: () => false,
    pixelRatio: () => 1,
    fontScale: () => 1,
    platformColor: (_iosNames, _androidNames, fallback) => fallback,
}
