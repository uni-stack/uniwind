import type { ColorScheme } from '../common/consts'

type Window = {
    width: number
    height: number
}

// Platform APIs the runtime reads, implemented by each supported UI framework
export type UniwindHost = {
    // ios, android, android-tv, apple-tv, web or another platform name
    platform: string
    hairlineWidth: number
    getWindow: () => Window
    onWindowChange: (listener: (window: Window) => void) => void
    getColorScheme: () => ColorScheme
    onColorSchemeChange: (listener: (colorScheme: ColorScheme) => void) => void
    // undefined follows the system color scheme
    setColorScheme: (colorScheme: ColorScheme | undefined) => void
    isRTL: () => boolean
    pixelRatio: () => number
    fontScale: () => number
    platformColor: (iosNames: Array<string>, androidNames: Array<string>, fallback?: string) => unknown
}

// Used until a platform installs its host: Uniwind can be called before that (a top-level `Uniwind.setTheme` in a
// module evaluated before the CSS entry, or a test that skips the bundler), as it could before platform hosts.
// It reports neutral values, and the color scheme asked for is applied to the real host once it is installed.
let pendingColorScheme: { colorScheme: ColorScheme | undefined } | undefined

const placeholderHost: UniwindHost = {
    platform: 'unknown',
    hairlineWidth: 1,
    getWindow: () => ({ width: 0, height: 0 }),
    onWindowChange: () => {},
    getColorScheme: () => 'light' as ColorScheme,
    onColorSchemeChange: () => {},
    setColorScheme: colorScheme => {
        pendingColorScheme = { colorScheme }
    },
    isRTL: () => false,
    pixelRatio: () => 1,
    fontScale: () => 1,
    platformColor: (_iosNames, _androidNames, fallback) => fallback,
}

let currentHost = placeholderHost

export const setHost = (host: UniwindHost) => {
    currentHost = host

    if (pendingColorScheme !== undefined) {
        host.setColorScheme(pendingColorScheme.colorScheme)
        pendingColorScheme = undefined
    }
}

export const getHost = () => currentHost

export const isHostInstalled = () => currentHost !== placeholderHost
