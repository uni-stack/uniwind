import { Appearance, Dimensions, I18nManager, PixelRatio, Platform, StyleSheet } from 'react-native'
import { ColorScheme, Platform as UniwindPlatform } from '../../common/consts'
import type { UniwindHost } from '../../core/host'
import { isReactNativeAtLeast } from './reactNativeVersion'

// RN 0.87 deprecated 'unspecified' in favor of 'auto'
const SYSTEM_COLOR_SCHEME = isReactNativeAtLeast(87)
    ? 'auto'
    : isReactNativeAtLeast(82)
    ? 'unspecified'
    : undefined

// RN <0.87 also reports 'unspecified'
type RNColorScheme = 'light' | 'dark' | 'unspecified' | null | undefined

const toColorScheme = (colorScheme: RNColorScheme) => {
    if (colorScheme === 'unspecified') {
        return ColorScheme.Light
    }

    return (colorScheme ?? ColorScheme.Light) as ColorScheme
}

const getPlatform = () => {
    if (Platform.OS === 'android') {
        return Platform.isTV ? UniwindPlatform.AndroidTV : UniwindPlatform.Android
    }

    if (Platform.OS === 'ios') {
        return Platform.isTV ? UniwindPlatform.AppleTV : UniwindPlatform.iOS
    }

    return Platform.OS
}

// React Native reads a fallback from 0.88, Android below it drops a color object with one
const takesPlatformColorFallback = isReactNativeAtLeast(88)
const isIOS = Platform.OS === UniwindPlatform.iOS
const isAndroid = Platform.OS === UniwindPlatform.Android

const platformColor: UniwindHost['platformColor'] = (iosNames, androidNames, fallback) => {
    const names = isIOS ? iosNames : isAndroid ? androidNames : []

    if (names.length === 0) {
        return fallback
    }

    // Android resolves a resource when the prop changes, so the color carries the appearance it was resolved in
    const color = isIOS
        ? { semantic: names }
        : { resource_paths: names, uniwindColorScheme: [Appearance.getColorScheme() ?? ColorScheme.Light] }

    return fallback !== undefined && takesPlatformColorFallback ? { ...color, fallback } : color
}

export const reactNativeHost: UniwindHost = {
    platform: getPlatform(),
    hairlineWidth: StyleSheet.hairlineWidth,
    getWindow: () => {
        const window = Dimensions.get('window')

        return { width: window.width, height: window.height }
    },
    onWindowChange: listener => {
        Dimensions.addEventListener('change', ({ window }: { window: ReturnType<typeof Dimensions.get> }) => {
            listener({ width: window.width, height: window.height })
        })
    },
    getColorScheme: () => toColorScheme(Appearance.getColorScheme() as RNColorScheme),
    onColorSchemeChange: listener => {
        Appearance.addChangeListener(event => listener(toColorScheme(event.colorScheme as RNColorScheme)))
    },
    setColorScheme: colorScheme => {
        if (Platform.OS === 'web') {
            return
        }

        // @ts-expect-error RN >0.82 - breaking change
        Appearance.setColorScheme(colorScheme ?? SYSTEM_COLOR_SCHEME)
    },
    isRTL: () => I18nManager.isRTL,
    pixelRatio: () => PixelRatio.get(),
    fontScale: () => PixelRatio.getFontScale(),
    platformColor,
}
