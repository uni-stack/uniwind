import type { BoxShadow, ImageProps, ImageStyleProps, LinearGradientBackground, StyleProps, TextProps, ViewProps } from 'nitro-ui-renderer'

// The resolved style split into NitroUI's layout, style and component props, cached with the class string.
// The build already maps property names and static values to NitroUI's.
// Components ignore style keys and props they don't take, except that only View draws a gradient background.
export type NitroStyles = {
    layout: NonNullable<ViewProps['layout']>
    // For View, the only component that draws a gradient background
    style: StyleProps & ImageStyleProps
    // For every other component: style with the color under a gradient instead of the gradient
    sharedStyle: StyleProps & ImageStyleProps
    props: Pick<TextProps, 'color' | 'fontSize' | 'fontWeight' | 'lineHeight' | 'textAlign' | 'numberOfLines'> & Pick<ImageProps, 'resizeMode'>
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
const propKeys = new Set(['color', 'fontSize', 'fontWeight', 'lineHeight', 'textAlign', 'numberOfLines', 'resizeMode'])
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

        if (color === undefined || lengths.every(length => length === 0)) {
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

    if (stops.length < 2) {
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
    if (styles.lineHeight !== undefined && styles.lineHeight < 6) {
        styles.lineHeight *= styles.fontSize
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
