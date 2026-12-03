import type {
    BoxShadow,
    ImageProps,
    ImageStyleProps,
    LinearGradientBackground,
    SharedStyleProps,
    StyleProps,
    TextProps,
    ViewProps,
} from 'nitro-ui-renderer'

export type NitroStyle = {
    layout: NonNullable<ViewProps['layout']>
    style: SharedStyleProps
    // Styles only View draws. Other components throw on a gradient background.
    container: Pick<StyleProps, 'background' | 'boxShadow'>
    text: Pick<TextProps, 'color' | 'fontSize' | 'fontWeight' | 'lineHeight' | 'textAlign' | 'numberOfLines'>
    // Image only: resizeMode is a prop, tintColor a style
    image: Pick<ImageProps, 'resizeMode'> & Pick<ImageStyleProps, 'tintColor'>
}

const isNumber = (value: unknown) => typeof value === 'number'
const isLength = (value: unknown) => isNumber(value) || typeof value === 'string' && /^-?\d*\.?\d+%$/.test(value)
const isMargin = (value: unknown) => value === 'auto' || isLength(value)
const isOneOf = (...values: Array<string>) => (value: unknown) => values.includes(value as string)
// NitroUI falls back to its default for values it doesn't know
const isAny = () => true

// React Native style keys that NitroUI's layout props take unchanged, with the values NitroUI accepts.
// Other values (auto sizes, none, fixed or sticky positions) throw inside NitroUI, so they are dropped.
const layoutKeys: Record<string, (value: unknown) => boolean> = {
    position: isOneOf('static', 'relative', 'absolute'),
    top: isLength,
    right: isLength,
    bottom: isLength,
    left: isLength,
    flex: isNumber,
    flexDirection: isAny,
    flexWrap: isAny,
    gap: isLength,
    rowGap: isLength,
    columnGap: isLength,
    flexShrink: isNumber,
    flexGrow: isNumber,
    justifyContent: isAny,
    alignItems: isAny,
    alignSelf: isAny,
    width: isLength,
    height: isLength,
    aspectRatio: isNumber,
    minWidth: isLength,
    maxWidth: isLength,
    minHeight: isLength,
    maxHeight: isLength,
    margin: isMargin,
    marginHorizontal: isMargin,
    marginVertical: isMargin,
    marginTop: isMargin,
    marginBottom: isMargin,
    marginLeft: isMargin,
    marginRight: isMargin,
    padding: isLength,
    paddingTop: isLength,
    paddingBottom: isLength,
    paddingLeft: isLength,
    paddingRight: isLength,
    paddingHorizontal: isLength,
    paddingVertical: isLength,
    overflow: isOneOf('visible', 'hidden', 'scroll'),
    borderWidth: isNumber,
}
// The NitroUI host has no RTL, so logical sides and corners resolve as left-to-right.
// Like Yoga, a logical side wins over its physical side.
const logicalKeys: Record<string, string> = {
    start: 'left',
    end: 'right',
    insetInlineStart: 'left',
    insetInlineEnd: 'right',
    insetBlockStart: 'top',
    insetBlockEnd: 'bottom',
    marginStart: 'marginLeft',
    marginEnd: 'marginRight',
    paddingStart: 'paddingLeft',
    paddingEnd: 'paddingRight',
    borderTopStartRadius: 'borderTopLeftRadius',
    borderStartStartRadius: 'borderTopLeftRadius',
    borderTopEndRadius: 'borderTopRightRadius',
    borderStartEndRadius: 'borderTopRightRadius',
    borderBottomStartRadius: 'borderBottomLeftRadius',
    borderEndStartRadius: 'borderBottomLeftRadius',
    borderBottomEndRadius: 'borderBottomRightRadius',
    borderEndEndRadius: 'borderBottomRightRadius',
}
// Shorthands fill only the sides no other key sets, the narrowest first
const insetShorthands = {
    insetInline: ['left', 'right'],
    insetBlock: ['top', 'bottom'],
    inset: ['top', 'right', 'bottom', 'left'],
}
type Corner = NonNullable<SharedStyleProps['maskedCorners']>[number]

const corners: Array<[key: string, corner: Corner]> = [
    ['borderTopLeftRadius', 'topLeft'],
    ['borderTopRightRadius', 'topRight'],
    ['borderBottomRightRadius', 'bottomRight'],
    ['borderBottomLeftRadius', 'bottomLeft'],
]
const textAlignments: Record<string, NitroStyle['text']['textAlign']> = {
    left: 'start',
    start: 'start',
    center: 'center',
    right: 'end',
    end: 'end',
    justify: 'justify',
}
// object-scale-down has no equivalent
const resizeModes: Record<string, NitroStyle['image']['resizeMode']> = {
    cover: 'cover',
    contain: 'contain',
    fill: 'stretch',
    none: 'center',
}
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

const toFontWeight = (value: number | string): NitroStyle['text']['fontWeight'] => {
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

const toDegrees = (value: number | string) => {
    if (typeof value === 'number') {
        return value
    }

    return value.endsWith('rad') ? parseFloat(value) * 180 / Math.PI : parseFloat(value)
}

const applyTransform = (style: Record<string, unknown>, transform: Array<Record<string, number | string>>) => {
    transform.forEach(operation => {
        Object.entries(operation).forEach(([key, value]) => {
            switch (key) {
                // NitroUI translates by points only, and reports no size to resolve a percentage against
                case 'translateX':
                case 'translateY':
                    if (isNumber(value)) {
                        style[key] = value
                    }
                    break
                case 'scale':
                case 'scaleX':
                case 'scaleY':
                    style[key] = value
                    break
                case 'rotate':
                case 'rotateZ':
                    style.rotate = toDegrees(value)
                    break
                default:
                    break
            }
        })
    })
}

const toPhysicalStyle = (rnStyle: Record<string, any>) => {
    const physicalStyle = { ...rnStyle }

    Object.entries(logicalKeys).forEach(([logicalKey, physicalKey]) => {
        if (rnStyle[logicalKey] !== undefined) {
            physicalStyle[physicalKey] = rnStyle[logicalKey]
        }
    })
    Object.entries(insetShorthands).forEach(([shorthand, sides]) => {
        sides.forEach(side => {
            physicalStyle[side] ??= rnStyle[shorthand]
        })
    })

    return physicalStyle
}

// NitroUI rounds a set of corners with one radius, so mixed radii use the largest
const applyCorners = (style: Record<string, unknown>, rnStyle: Record<string, any>) => {
    const radii = corners.map(([key]) => rnStyle[key] ?? rnStyle.borderRadius)

    if (!radii.some(isNumber)) {
        return
    }

    const roundedCorners = corners.filter((_, index) => radii[index] > 0).map(([, corner]) => corner)

    style.cornerRadius = Math.max(0, ...radii.filter(isNumber))

    if (roundedCorners.length > 0 && roundedCorners.length < corners.length) {
        style.maskedCorners = roundedCorners
    }
}

// Parses a CSS box-shadow list, skipping shadows that draw nothing (Tailwind's unset shadow layers)
const toBoxShadows = (value: string) =>
    value.split(/,(?![^(]*\))/).flatMap(shadow => {
        const parts = shadow.trim().split(/\s+(?![^(]*\))/)
        const isLengthPart = (part: string) => /^-?\d*\.?\d+(px)?$/.test(part)
        const lengths = parts.filter(isLengthPart).map(part => parseFloat(part))
        const color = parts.find(part => part !== 'inset' && !isLengthPart(part))

        if (color === undefined || lengths.every(length => length === 0)) {
            return []
        }

        const [offsetX = 0, offsetY = 0, blurRadius = 0, spreadDistance = 0] = lengths

        return [{ offsetX, offsetY, blurRadius, spreadDistance, color, inset: parts.includes('inset') } satisfies BoxShadow]
    })

const toGradient = (backgroundImage: Array<Record<string, any>>): LinearGradientBackground | undefined => {
    const gradient = backgroundImage.find(image => image.type === 'linear-gradient')
    const stops: Array<{ color: string; positions?: Array<string> }> = gradient?.colorStops ?? []

    if (stops.length < 2) {
        return undefined
    }

    // The CSS gradient line passes through the center and reaches the box's corners in its direction
    const angle = (gradientDirections[gradient!.direction] ?? toDegrees(gradient!.direction ?? 180)) * Math.PI / 180
    const x = Math.sin(angle)
    const y = -Math.cos(angle)
    const reach = (Math.abs(x) + Math.abs(y)) / 2
    // Like CSS, a stop before the previous one moves to it. NitroUI throws on decreasing locations.
    let previousLocation = 0
    const locations = stops.map(stop => {
        previousLocation = Math.min(1, Math.max(previousLocation, parseFloat(stop.positions?.[0] ?? '') / 100))

        return previousLocation
    })

    return {
        type: 'linear-gradient',
        colors: stops.map(stop => stop.color),
        locations: locations.every(location => !Number.isNaN(location)) ? locations : undefined,
        start: { x: 0.5 - x * reach, y: 0.5 - y * reach },
        end: { x: 0.5 + x * reach, y: 0.5 + y * reach },
    }
}

// Splits a resolved React Native style into NitroUI's layout props, style props, View-only style props,
// Text props, and Image props. Keys and values NitroUI has no equivalent for are dropped.
export const toNitroStyle = (rnStyle: Record<string, any>): NitroStyle => {
    const physicalStyle = toPhysicalStyle(rnStyle)
    const layout: Record<string, unknown> = {}
    const style: Record<string, unknown> = {}
    const container: Record<string, unknown> = {}
    const text: Record<string, unknown> = {}
    const image: Record<string, unknown> = {}

    Object.entries(physicalStyle).forEach(([key, value]) => {
        if (value === undefined) {
            return
        }

        if (key in layoutKeys) {
            if (layoutKeys[key]!(value)) {
                layout[key] = value
            }

            return
        }

        switch (key) {
            case 'flexBasis':
                // NitroUI derives the basis from flex, where a positive flex means a zero basis that overrides
                // the size. flex: 0 keeps the basis auto, so flex-none undoes a default flex (ScrollView, List).
                if (value === 'auto' && rnStyle.flex === undefined) {
                    layout.flex = 0
                }
                break
            case 'backgroundColor':
                style.background = value
                break
            case 'experimental_backgroundImage':
                if (Array.isArray(value)) {
                    const gradient = toGradient(value)

                    if (gradient) {
                        container.background = gradient
                    }
                }
                break
            case 'boxShadow':
                if (typeof value === 'string') {
                    container.boxShadow = toBoxShadows(value)
                }
                break
            case 'borderColor':
            case 'opacity':
                style[key] = value
                break
            case 'transform':
                if (Array.isArray(value)) {
                    applyTransform(style, value)
                }
                break
            case 'color':
            case 'fontSize':
            case 'lineHeight':
                text[key] = value
                break
            case 'fontWeight':
                text.fontWeight = toFontWeight(value)
                break
            case 'textAlign':
                text.textAlign = textAlignments[value]
                break
            case 'accentColor':
                image.tintColor = value
                break
            case 'objectFit':
                if (resizeModes[value] !== undefined) {
                    image.resizeMode = resizeModes[value]
                }
                break
            case 'WebkitLineClamp':
                // line-clamp-none resolves to unset
                text.numberOfLines = isNumber(value) ? value : 0
                break
            default:
                break
        }
    })

    applyCorners(style, physicalStyle)

    return { layout, style, container, text, image } as NitroStyle
}
