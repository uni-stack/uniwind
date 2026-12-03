const toKebabCase = (str: string) => str.replace(/[A-Z]/g, letter => `-${letter.toLowerCase()}`)

const generateExtraUtilities = (map: Record<string, Record<string, string>>) => {
    return Object.entries(map)
        .map(([name, style]) =>
            [
                `@utility ${name} {`,
                ...Object.entries(style).map(([key, value]) => `  ${toKebabCase(key)}: ${value};`),
                `}`,
                '',
            ].join('\n')
        ).join('\n')
}

const EXTRA_UTILITIES_MAP = {
    'border-continuous': {
        borderCurve: 'continuous',
    },
    'border-circular': {
        borderCurve: 'circular',
    },
} satisfies Record<string, Record<string, string>>

export const EXTRA_UTILITIES_CSS = generateExtraUtilities(EXTRA_UTILITIES_MAP)
