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

let currentHost: UniwindHost | undefined

export const setHost = (host: UniwindHost) => {
    currentHost = host
}

export const getHost = () => {
    if (currentHost === undefined) {
        throw new Error(
            'Uniwind: no platform host is installed. Check that your bundler is set up with Uniwind (the Metro config, the Vite plugin, or the NitroUI bundler plugin). In tests, import \'uniwind/components\' in your setup file.',
        )
    }

    return currentHost
}
