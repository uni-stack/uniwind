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
    // Native UI such as the tab bar, the status bar and the keyboard follows the theme.
    // On Android a change recreates the Activity and its tab bar shows a jump, so it waits for the next task.
    // TODO: call it directly once https://github.com/margelo/nitro-ui/pull/981 is merged and released
    setColorScheme: colorScheme => {
        setTimeout(() => Appearance.setColorScheme(colorScheme ?? 'auto'), 0)
    },
    isRTL: () => false,
    pixelRatio: () => 1,
    fontScale: () => 1,
    platformColor: (_iosNames, _androidNames, fallback) => fallback,
}
