// Maps React Native style entries to NitroUI's prop names at build time, so the cascade resolves NitroUI props.
// Values are processed JS: string literals are quoted, anything else is an expression read at runtime.
// Keys NitroUI has no prop for are kept, NitroUI ignores them.

// The NitroUI host has no RTL, so logical sides and corners resolve as left-to-right
const renames: Record<string, Array<string>> = {
    backgroundColor: ['background'],
    experimental_backgroundImage: ['backgroundImage'],
    accentColor: ['tintColor'],
    objectFit: ['resizeMode'],
    borderCurve: ['cornerCurve'],
    WebkitLineClamp: ['numberOfLines'],
    rotateZ: ['rotate'],
    start: ['left'],
    end: ['right'],
    insetInlineStart: ['left'],
    insetInlineEnd: ['right'],
    insetBlockStart: ['top'],
    insetBlockEnd: ['bottom'],
    inset: ['top', 'right', 'bottom', 'left'],
    insetInline: ['left', 'right'],
    insetBlock: ['top', 'bottom'],
    marginStart: ['marginLeft'],
    marginEnd: ['marginRight'],
    paddingStart: ['paddingLeft'],
    paddingEnd: ['paddingRight'],
    borderTopStartRadius: ['borderTopLeftRadius'],
    borderStartStartRadius: ['borderTopLeftRadius'],
    borderTopEndRadius: ['borderTopRightRadius'],
    borderStartEndRadius: ['borderTopRightRadius'],
    borderBottomStartRadius: ['borderBottomLeftRadius'],
    borderEndStartRadius: ['borderBottomLeftRadius'],
    borderBottomEndRadius: ['borderBottomRightRadius'],
    borderEndEndRadius: ['borderBottomRightRadius'],
}
const literals: Record<string, Record<string, unknown>> = {
    textAlign: { '"left"': '"start"', '"right"': '"end"' },
    // scale-down shrinks a large image to fit and keeps a small one at its size; contain is the closest mode
    resizeMode: { '"fill"': '"stretch"', '"none"': '"center"', '"scale-down"': '"contain"' },
    numberOfLines: { '"unset"': 0, '"none"': 0 },
}
// NitroUI throws on keywords for lengths, an unset length is its auto
const lengthKeys = new Set(['width', 'height', 'minWidth', 'maxWidth', 'minHeight', 'maxHeight', 'top', 'right', 'bottom', 'left', 'aspectRatio'])
const angleUnits: Record<string, number> = { deg: 1, rad: 180 / Math.PI, turn: 360 }

const toDegrees = (value: any) => {
    const match = typeof value === 'string' ? /^"(-?[\d.]+)(deg|rad|turn)"$/.exec(value) : null

    return match ? Number(match[1]) * angleUnits[match[2]!]! : value
}

const toNitroValue = (property: string, value: any) => {
    if (lengthKeys.has(property) && (value === '"auto"' || value === '"none"')) {
        return undefined
    }

    if (property === 'rotate') {
        return toDegrees(value)
    }

    const literal = literals[property]?.[value]

    return literal === undefined ? value : literal
}

export const toNitro = ([property, value]: [string, any]): Array<[string, any]> => {
    // NitroUI derives the basis from flex, where a positive flex means a zero basis that overrides the size.
    // flex: 0 keeps the basis auto, so flex-none undoes a default flex (ScrollView, List).
    if (property === 'flexBasis' && value === '"auto"') {
        return [['flex', 0]]
    }

    return (renames[property] ?? [property]).map(nitroProperty => [nitroProperty, toNitroValue(nitroProperty, value)])
}
