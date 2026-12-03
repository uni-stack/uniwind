import type { SharedStyleProps, TextProps, ViewProps } from 'nitro-ui-renderer'

export type NitroStyle = {
    layout: NonNullable<ViewProps['layout']>
    style: SharedStyleProps
    text: Pick<TextProps, 'color' | 'fontSize' | 'fontWeight' | 'lineHeight' | 'textAlign'>
}

// React Native style keys that NitroUI's layout props take unchanged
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
const insetKeys = ['top', 'right', 'bottom', 'left'] as const
const cornerKeys = ['borderTopLeftRadius', 'borderTopRightRadius', 'borderBottomRightRadius', 'borderBottomLeftRadius'] as const
const textAlignments: Record<string, NitroStyle['text']['textAlign']> = {
    left: 'start',
    start: 'start',
    center: 'center',
    right: 'end',
    end: 'end',
    justify: 'justify',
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
                case 'translateX':
                case 'translateY':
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

// Splits a resolved React Native style into NitroUI's layout props, style props, and Text props.
// Keys NitroUI has no equivalent for are dropped.
export const toNitroStyle = (rnStyle: Record<string, any>): NitroStyle => {
    const layout: Record<string, unknown> = {}
    const style: Record<string, unknown> = {}
    const text: Record<string, unknown> = {}

    Object.entries(rnStyle).forEach(([key, value]) => {
        if (value === undefined) {
            return
        }

        if (layoutKeys.has(key)) {
            layout[key] = value

            return
        }

        switch (key) {
            case 'inset':
                insetKeys.forEach(side => {
                    layout[side] = rnStyle[side] ?? value
                })
                break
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
            case 'borderRadius':
                style.cornerRadius = value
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
            default:
                break
        }
    })

    // NitroUI has a single corner radius, which matches when all corners are equal
    const [firstCorner, ...otherCorners] = cornerKeys.map(key => rnStyle[key])

    if (style.cornerRadius === undefined && firstCorner !== undefined && otherCorners.every(corner => corner === firstCorner)) {
        style.cornerRadius = firstCorner
    }

    return { layout, style, text } as NitroStyle
}
