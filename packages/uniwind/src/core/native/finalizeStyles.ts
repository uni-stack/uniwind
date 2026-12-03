import {
    parseBoxShadow,
    parseFontVariant,
    parseFontVariationSettings,
    parseTextShadowMutation,
    parseTransformsMutation,
    resolveGradient,
} from './parsers'

// Turns the resolved cascade into a React Native style, once per cached class string
export const finalizeStyles = (result: Record<string, any>) => {
    if (result.lineHeight !== undefined && result.lineHeight < 6) {
        result.lineHeight *= result.fontSize
    }

    if (result.boxShadow !== undefined) {
        result.boxShadow = parseBoxShadow(result.boxShadow)
    }

    if (result.visibility === 'hidden') {
        result.display = 'none'
    }

    if (
        result.borderStyle !== undefined && result.borderColor === undefined
    ) {
        result.borderColor = '#000000'
    }

    if (
        result.outlineStyle !== undefined && result.outlineColor === undefined
    ) {
        result.outlineColor = '#000000'
    }

    if (result.fontVariant !== undefined) {
        result.fontVariant = parseFontVariant(result.fontVariant)
    }

    if (typeof result.fontVariationSettings === 'string') {
        result.fontVariationSettings = parseFontVariationSettings(result.fontVariationSettings)
    }

    parseTransformsMutation(result)

    if (result.experimental_backgroundImage !== undefined) {
        result.experimental_backgroundImage = resolveGradient(result.experimental_backgroundImage)
    }

    if (result.textShadow !== undefined) {
        parseTextShadowMutation(result)
    }

    return result
}
