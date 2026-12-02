import { Platform } from 'nitro-ui-core'
import { Appearance } from 'nitro-ui-renderer'
import { ColorScheme } from '../../common/consts'
import type { UniwindHost } from '../../core/host'

// NitroUI has no global window size, RTL, pixel ratio, font scale or platform color APIs yet,
// so those fall back to fixed values until it does.
export const nitroUIHost: UniwindHost = {
    platform: Platform.OS,
    hairlineWidth: 1,
    getWindow: () => ({ width: 0, height: 0 }),
    onWindowChange: () => {},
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
    setColorScheme: colorScheme => {
        Appearance.setColorScheme(colorScheme ?? 'auto')
    },
    isRTL: () => false,
    pixelRatio: () => 1,
    fontScale: () => 1,
    platformColor: (_iosNames, _androidNames, fallback) => fallback,
}
