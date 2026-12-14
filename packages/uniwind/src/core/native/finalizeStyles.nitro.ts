import type { BoxShadow, ImageProps, ImageStyleProps, LinearGradientBackground, StyleProps, TextProps, ViewProps } from 'nitro-ui-renderer'
import { Logger } from '../logger'

// The resolved style split into NitroUI's layout, style and component props, cached with the class string.
// The build already maps property names and static values to NitroUI's.
// Components ignore style keys and props they don't take, except that only View draws a gradient background.
export type NitroStyles = {
    layout: NonNullable<ViewProps['layout']>
    // For View, the only component that draws a gradient background
    style: StyleProps & ImageStyleProps
    // For every other component: style with the color under a gradient instead of the gradient
    sharedStyle: StyleProps & ImageStyleProps
    props:
        & Pick<TextProps, 'color' | 'fontSize' | 'fontWeight' | 'lineHeight' | 'textAlign' | 'numberOfLines' | 'ellipsizeMode'>
        & Pick<ImageProps, 'resizeMode'>
}

// CSS keywords that NitroUI's color parser rejects; Uniwind resolves `currentColor` itself
const colorKeywords = new Set(['inherit', 'initial', 'unset', 'revert', 'revert-layer', 'currentcolor', 'auto'])

// What the platform supports, set by the NitroUI host when it is installed (platforms/nitro-ui)
export const nitroCapabilities = {
    // Box shadows and drop-shadow filters, which NitroUI throws on below Android 12 (API 31)
    shadows: true,
    // Whether NitroUI parses a color, which its setters throw on otherwise. The host checks with NitroUI's own
    // parser; this stand-in, for tests, rejects the CSS keywords a stylesheet can produce.
    isColor: (value: unknown) =>
        typeof value === 'number' || (typeof value === 'string' && value.trim() !== '' && !colorKeywords.has(value.trim().toLowerCase())),
}

type Corner = NonNullable<StyleProps['maskedCorners']>[number]

const layoutKeys = new Set([
    'position',
    'top',
    'right',
    'bottom',
    'left',
    'flex',
    'flexDirection',
    'flexWrap',
    'gap',
    'rowGap',
    'columnGap',
    'flexShrink',
    'flexGrow',
    'justifyContent',
    'alignItems',
    'alignSelf',
    'width',
    'height',
    'aspectRatio',
    'minWidth',
    'maxWidth',
    'minHeight',
    'maxHeight',
    'margin',
    'marginHorizontal',
    'marginVertical',
    'marginTop',
    'marginBottom',
    'marginLeft',
    'marginRight',
    'padding',
    'paddingTop',
    'paddingBottom',
    'paddingLeft',
    'paddingRight',
    'paddingHorizontal',
    'paddingVertical',
    'overflow',
    'borderWidth',
])
const propKeys = new Set(['color', 'fontSize', 'fontWeight', 'lineHeight', 'textAlign', 'numberOfLines', 'ellipsizeMode', 'resizeMode'])
const corners: Array<[key: string, corner: Corner]> = [
    ['borderTopLeftRadius', 'topLeft'],
    ['borderTopRightRadius', 'topRight'],
    ['borderBottomRightRadius', 'bottomRight'],
    ['borderBottomLeftRadius', 'bottomLeft'],
]
const gradientDirections: Record<string, number> = {
    'to top': 0,
    'to top right': 45,
    'to right': 90,
    'to bottom right': 135,
    'to bottom': 180,
    'to bottom left': 225,
    'to left': 270,
    'to top left': 315,
}
// Layout props NitroUI takes as a number or a percent string, and throws on any other string
const lengthKeys = new Set([
    'width',
    'height',
    'minWidth',
    'maxWidth',
    'minHeight',
    'maxHeight',
    'gap',
    'rowGap',
    'columnGap',
    'top',
    'right',
    'bottom',
    'left',
    'marginTop',
    'marginRight',
    'marginBottom',
    'marginLeft',
    'marginHorizontal',
    'marginVertical',
    'margin',
    'paddingTop',
    'paddingRight',
    'paddingBottom',
    'paddingLeft',
    'paddingHorizontal',
    'paddingVertical',
    'padding',
])
const isLength = (key: string, value: string) => /^-?(\d+\.?\d*|\.\d+)%$/.test(value) || (value === 'auto' && key.startsWith('margin'))
// NitroUI's Text default size, which a relative line height multiplies when no size is set
const defaultFontSize = 17
const resizeModes = new Set(['cover', 'contain', 'center', 'stretch'])
const colorKeys = ['color', 'background', 'borderColor', 'tintColor']
// The style keys NitroUI views take (View, Text, Image and the containers); the others are ignored by them
const nitroStyleKeys = new Set([
    'opacity',
    'cornerRadius',
    'maskedCorners',
    'cornerCurve',
    'translateX',
    'translateY',
    'translateZ',
    'scale',
    'scaleX',
    'scaleY',
    'rotate',
    'borderColor',
    'background',
    'boxShadow',
    'androidBoxShadowRenderer',
    'tintColor',
    'filter',
])
// Values of unsupported keys that only restate NitroUI's default, so a class string can have them silently
const defaultValues: Record<string, Set<unknown>> = {
    display: new Set(['flex']),
    visibility: new Set(['visible']),
    borderStyle: new Set(['solid']),
    fontStyle: new Set(['normal']),
    textTransform: new Set(['none']),
    textDecorationLine: new Set(['none']),
    letterSpacing: new Set([0]),
    zIndex: new Set([0, 'auto']),
    transform: new Set(['none']),
    scaleZ: new Set([1, '100%']),
}

const warned = new Set<string>()

const warnOnce = (key: string, message: string) => {
    if (!__DEV__ || warned.has(key)) {
        return
    }

    warned.add(key)
    Logger.warn(message)
}

// Warns about and rejects a color NitroUI would throw on
const isNitroColor = (value: unknown) => {
    if (nitroCapabilities.isColor(value)) {
        return true
    }

    warnOnce(`color:${String(value)}`, `the color "${String(value)}" has no NitroUI equivalent and is ignored.`)

    return false
}

// Splits a CSS value at spaces outside parentheses
const splitParts = (value: string) => value.trim().split(/\s+(?![^(]*\))/).filter(part => part !== '' && part !== 'undefined')

// Image draws drop-shadow() filters. Other filter functions have no NitroUI equivalent and are left out.
const toImageFilter = (value: string) => {
    const functions = value.match(/[a-z-]+\((?:[^()]|\([^()]*\))*\)/gi) ?? []
    const shadows = functions.flatMap(filter => {
        if (!filter.startsWith('drop-shadow(')) {
            warnOnce(
                `filter:${filter.slice(0, filter.indexOf('('))}`,
                `the ${
                    filter.slice(0, filter.indexOf('('))
                }() filter has no NitroUI equivalent and is ignored. Only drop-shadow() is drawn, on Image.`,
            )

            return []
        }

        const parts = splitParts(filter.slice('drop-shadow('.length, -1))
        const isLengthPart = (part: string) => /^-?\d*\.?\d+(px)?$/.test(part)
        const [offsetX = 0, offsetY = 0, blurRadius = 0] = parts.filter(isLengthPart).map(part => parseFloat(part))
        const color = parts.find(part => !isLengthPart(part)) ?? '#000000'

        // CSS blurs a drop shadow by a standard deviation of half its blur radius
        return isNitroColor(color) ? [{ dropShadow: { offsetX, offsetY, standardDeviation: blurRadius / 2, color } }] : []
    })

    return shadows.length > 0 ? shadows : undefined
}

// Shared by every class string without props of a kind, so they keep one identity
const empty = Object.freeze({})

const isNumber = (value: unknown) => typeof value === 'number'

const toFontWeight = (value: number | string): NitroStyles['props']['fontWeight'] => {
    const weight = value === 'bold' ? 700 : Number(value)

    if (weight >= 700) {
        return 'bold'
    }

    if (weight >= 600) {
        return 'semibold'
    }

    if (weight >= 500) {
        return 'medium'
    }

    return 'regular'
}

const toScale = (value: unknown) => typeof value === 'string' && value.endsWith('%') ? parseFloat(value) / 100 : value

// NitroUI rounds a set of corners with one radius, so mixed radii use the largest
const mergeCorners = (styles: Record<string, any>) => {
    const radii = corners.map(([key]) => styles[key] ?? styles.borderRadius)

    if (radii.every(radius => radius === undefined)) {
        return
    }

    radii.filter(radius => radius !== undefined && !isNumber(radius)).forEach(radius => {
        warnOnce(`radius:${String(radius)}`, `the corner radius "${String(radius)}" has no NitroUI equivalent and is ignored.`)
    })

    const roundedCorners = corners.filter((_, index) => radii[index] > 0).map(([, corner]) => corner)

    corners.forEach(([key]) => delete styles[key])
    delete styles.borderRadius
    styles.cornerRadius = Math.max(0, ...radii.filter(isNumber))

    if (roundedCorners.length > 0 && roundedCorners.length < corners.length) {
        styles.maskedCorners = roundedCorners
    }
}

// Parses a CSS box-shadow list, skipping shadows that draw nothing (Tailwind's unset shadow layers)
const toBoxShadows = (value: string) =>
    value.split(/,(?![^(]*\))/).flatMap(shadow => {
        const parts = shadow.trim().split(/\s+(?![^(]*\))/).filter(part => part !== 'undefined')
        const isLengthPart = (part: string) => /^-?\d*\.?\d+(px)?$/.test(part)
        const lengths = parts.filter(isLengthPart).map(part => parseFloat(part))
        const color = parts.find(part => part !== 'inset' && !isLengthPart(part))

        if (color === undefined || lengths.every(length => length === 0) || !isNitroColor(color)) {
            return []
        }

        const [offsetX = 0, offsetY = 0, blurRadius = 0, spreadDistance = 0] = lengths

        return [{ offsetX, offsetY, blurRadius, spreadDistance, color, inset: parts.includes('inset') } satisfies BoxShadow]
    })

// Parses Tailwind's resolved gradient stops: an optional direction, then `color position` stops
const toGradient = (value: string): LinearGradientBackground | undefined => {
    const [first = '', ...rest] = value.split(', ')
    const hasDirection = /^(to |-?[\d.]+deg)/.test(first)
    const stops = (hasDirection ? rest : [first, ...rest]).map(stop => stop.split(' '))

    // A gradient with a color NitroUI can't parse is left out, keeping the background color under it
    if (stops.length < 2 || !stops.every(([color]) => isNitroColor(color))) {
        return undefined
    }

    // The CSS gradient line passes through the center and reaches the box's corners in its direction
    const direction = hasDirection ? first.replace(/ in .*$/, '') : 'to bottom'
    const angle = (gradientDirections[direction] ?? parseFloat(direction)) * Math.PI / 180
    const x = Math.sin(angle)
    const y = -Math.cos(angle)
    const reach = (Math.abs(x) + Math.abs(y)) / 2
    const locations = stops.map(([, position]) => parseFloat(position ?? '') / 100)

    return {
        type: 'linear-gradient',
        colors: stops.map(([color]) => color!),
        locations: locations.some(Number.isNaN) ? undefined : locations,
        start: { x: 0.5 - x * reach, y: 0.5 - y * reach },
        end: { x: 0.5 + x * reach, y: 0.5 + y * reach },
    }
}

// Normalizes the values that depend on the cascade or on variables, then splits the props per component
export const finalizeStyles = (styles: Record<string, any>): NitroStyles => {
    const fontSize = typeof styles.fontSize === 'number' ? styles.fontSize : defaultFontSize

    // A percent line height is relative to the font size, as a multiplier is
    if (typeof styles.lineHeight === 'string' && styles.lineHeight.trim().endsWith('%')) {
        styles.lineHeight = parseFloat(styles.lineHeight) / 100 * fontSize
    } else if (typeof styles.lineHeight === 'number' && styles.lineHeight < 6) {
        styles.lineHeight *= fontSize
    }

    // NitroUI throws on a line height that isn't a positive number. Without one it uses the font's, as CSS `normal`.
    if (styles.lineHeight !== undefined && !(Number.isFinite(styles.lineHeight) && styles.lineHeight > 0)) {
        if (styles.lineHeight !== 'normal') {
            warnOnce(
                `lineHeight:${String(styles.lineHeight)}`,
                `the line height "${String(styles.lineHeight)}" has no NitroUI equivalent and is ignored.`,
            )
        }

        delete styles.lineHeight
    }

    // NitroUI throws on a length it can't parse, such as a calc() Uniwind couldn't resolve
    for (const key in styles) {
        if (lengthKeys.has(key) && typeof styles[key] === 'string' && !isLength(key, styles[key])) {
            warnOnce(`length:${styles[key]}`, `the length "${styles[key]}" (${key}) has no NitroUI equivalent and is ignored.`)
            delete styles[key]
        }
    }

    // NitroUI throws on a color it can't parse, such as a CSS keyword
    for (const key of colorKeys) {
        if (styles[key] !== undefined && !isNitroColor(styles[key])) {
            delete styles[key]
        }
    }

    // A border without a color is black, as on React Native
    if (styles.borderStyle !== undefined && styles.borderColor === undefined) {
        styles.borderColor = '#000000'
    }

    if (styles.resizeMode !== undefined && !resizeModes.has(styles.resizeMode)) {
        warnOnce(`resizeMode:${styles.resizeMode}`, `"${styles.resizeMode}" has no NitroUI image resize mode and is ignored.`)
        delete styles.resizeMode
    }

    // `truncate` and `whitespace-nowrap` keep the text on one line, which NitroUI ends with an ellipsis by default
    if (styles.whiteSpace === 'nowrap' && styles.numberOfLines === undefined) {
        styles.numberOfLines = 1
    }

    if (styles.whiteSpace !== undefined) {
        delete styles.whiteSpace
    }

    // line-clamp-* set the line count with the box display that clamps text in CSS. NitroUI only needs the count.
    if (styles.boxOrient !== undefined) {
        delete styles.boxOrient

        if (styles.display !== 'none') {
            delete styles.display
        }
    }

    if (styles.textOverflow !== undefined) {
        if (styles.textOverflow === 'clip') {
            styles.ellipsizeMode = 'clip'
        }

        delete styles.textOverflow
    }

    if (typeof styles.filter === 'string') {
        const filter = toImageFilter(styles.filter)

        if (filter === undefined) {
            delete styles.filter
        } else {
            styles.filter = filter
        }
    }

    if (styles.fontWeight !== undefined) {
        styles.fontWeight = toFontWeight(styles.fontWeight)
    }

    if (styles.scaleX !== undefined) {
        styles.scaleX = toScale(styles.scaleX)
    }

    if (styles.scaleY !== undefined) {
        styles.scaleY = toScale(styles.scaleY)
    }

    // NitroUI throws on a translate in percent of the view, which it can't express
    if (styles.translateX !== undefined && typeof styles.translateX !== 'number') {
        delete styles.translateX
    }

    if (styles.translateY !== undefined && typeof styles.translateY !== 'number') {
        delete styles.translateY
    }

    if (typeof styles.boxShadow === 'string') {
        styles.boxShadow = toBoxShadows(styles.boxShadow)
    }

    if (!nitroCapabilities.shadows && (styles.boxShadow !== undefined || styles.filter !== undefined)) {
        warnOnce('shadows', 'shadows need Android 12 (API 31) or later, and are not drawn on this device.')
        delete styles.boxShadow
        delete styles.filter
    }

    // NitroUI has one background, where a gradient is drawn instead of the color
    let backgroundColor: unknown
    let hasGradient = false

    if (typeof styles.backgroundImage === 'string') {
        const gradient = toGradient(styles.backgroundImage)

        delete styles.backgroundImage

        if (gradient !== undefined) {
            backgroundColor = styles.background
            hasGradient = true
            styles.background = gradient
        }
    }

    mergeCorners(styles)

    let layout: Record<string, any> | undefined
    let style: Record<string, any> | undefined
    let props: Record<string, any> | undefined

    for (const key in styles) {
        const value = styles[key]

        if (layoutKeys.has(key)) {
            layout ??= {}
            layout[key] = value
        } else if (propKeys.has(key)) {
            props ??= {}
            props[key] = value
        } else {
            style ??= {}
            style[key] = value
        }
    }

    let sharedStyle = style ?? empty

    // Only View draws a gradient, every other component throws on one
    if (hasGradient) {
        const { background: _gradient, ...rest } = sharedStyle as Record<string, any>

        sharedStyle = backgroundColor === undefined ? rest : { ...rest, background: backgroundColor }
    }

    return {
        layout: layout ?? empty,
        style: style ?? empty,
        sharedStyle,
        props: props ?? empty,
    } as NitroStyles
}

const reported = new WeakSet<object>()

// Warns once in development about the classes of a class string that NitroUI views can't draw. Called where the
// styles are written to NitroUI views: withUniwind and useResolveClassNames may pass the keys to other components.
export const reportUnsupportedStyles = (styles: NitroStyles, className: string, component?: string) => {
    if (!__DEV__) {
        return
    }

    // The same class string can style an Image, which draws it, and other components, which don't
    if (component !== undefined && component !== 'Image' && 'filter' in styles.style) {
        warnOnce(`filter:${component}`, `drop-shadow() (from "${className}") is only drawn on Image, not on ${component}.`)
    }

    if (reported.has(styles.style)) {
        return
    }

    reported.add(styles.style)

    for (const key in styles.style) {
        const value = (styles.style as Record<string, unknown>)[key]

        if (nitroStyleKeys.has(key) || value === undefined || defaultValues[key]?.has(value)) {
            continue
        }

        if (key === 'display' && value === 'none') {
            warnOnce(
                'display:none',
                `NitroUI has no \`display: none\` (from "${className}"), the view stays visible. Render it conditionally instead.`,
            )

            continue
        }

        warnOnce(`key:${key}`, `"${key}" (from "${className}") has no NitroUI equivalent and is ignored.`)
    }
}
