import type { ViewStyle } from 'react-native'

type InferFromReadonlyArray<T> = T extends ReadonlyArray<infer U> ? U : never

type BackgroundImageValue = InferFromReadonlyArray<ViewStyle['backgroundImage']>

const gradientDirectionTokens = new Set(['to', 'top', 'right', 'bottom', 'left'])
const gradientAngleRegex = /\d(?:deg|grad|rad|turn)\b/

// RN reads lengths as numbers and percentages as strings, "20" would drop the whole gradient.
// The RN types only list strings, hence the cast.
const resolvePosition = (position: string) => {
    const length = Number(position)

    return (Number.isNaN(length) ? position : length) as string
}

export const resolveGradient = (value: string) => {
    const tokens = value.split(', ')
    const directionToken = tokens.find(token => token.includes('to') || gradientAngleRegex.test(token))
    const filtered = tokens.filter(token => token !== directionToken)

    const colorStops = filtered.map(token => {
        const [color, ...positions] = token.trim().split(/\s+/)

        return {
            color: color!,
            positions: positions.length > 0 ? positions.map(resolvePosition) : undefined,
        } satisfies InferFromReadonlyArray<BackgroundImageValue['colorStops']>
    })

    const direction = directionToken
        ?.split(' ')
        .reduce((acc, token) => {
            if (gradientDirectionTokens.has(token) || gradientAngleRegex.test(token)) {
                return `${acc} ${token.replace(',', '')}`
            }

            return acc
        }, '')
        .trim()

    return [
        {
            colorStops,
            type: 'linear-gradient',
            direction,
        },
    ] satisfies Array<BackgroundImageValue>
}
