import { ColorScheme, Orientation } from '../../common/consts'
import { getHost } from '../host'
import type { UniwindRuntime as UniwindRuntimeType } from '../types'
import { colorMix, lightDark, parseColor } from './native-utils'

// Platform values are filled in by UniwindStore.attachHost
export const UniwindRuntime = {
    screen: {
        width: 0,
        height: 0,
    },
    colorScheme: ColorScheme.Light,
    currentThemeName: ColorScheme.Light,
    orientation: Orientation.Portrait,
    fontScale: value => value * getHost().fontScale(),
    hairlineWidth: 0,
    rtl: false,
    insets: {
        top: 0,
        left: 0,
        bottom: 0,
        right: 0,
    },
    colorMix,
    pixelRatio: value => value * getHost().pixelRatio(),
    cubicBezier: () => '',
    lightDark,
    parseColor,
    platformColor: (iosNames, androidNames, fallback) => getHost().platformColor(iosNames, androidNames, fallback),
} as UniwindRuntimeType
