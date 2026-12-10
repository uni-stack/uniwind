import { describe, expect, test, vi } from 'vitest'
import { formatColor, parseCSSValue } from '../../../src/core/web/webUtils'

// The Vite plugin resolves the runtime's 'culori' to 'culori/fn', which registers no color spaces
vi.mock('culori', () => vi.importActual('culori/fn'))

describe('CSS color modes', () => {
    test.each([
        ['#abc', '#aabbcc'],
        ['rebeccapurple', '#663399'],
        ['transparent', '#00000000'],
        ['rgb(255 0 0 / 50%)', '#ff000080'],
        ['hsl(120 100% 50%)', '#00ff00'],
        ['hwb(120 10% 20%)', '#1acc1a'],
        ['lab(50% 40 59.5)', '#bf5700'],
        ['lch(52.2% 72.2 50)', '#cd561a'],
        ['oklab(0.5 0.1 -0.1)', '#81459a'],
        ['oklch(62.3% 0.214 259.815 / 0.4)', '#2b7fff66'],
        ['color(srgb 1 0 0)', '#ff0000'],
        ['color(srgb-linear 1 0 0)', '#ff0000'],
        ['color(display-p3 1 0 0)', '#ff0000'],
        ['color(rec2020 1 0 0)', '#ff0000'],
        ['color(a98-rgb 1 0 0)', '#ff0000'],
        ['color(prophoto-rgb 1 0 0)', '#ff0000'],
        ['color(xyz 0.4 0.2 0.1)', '#f80053'],
        ['color(xyz-d50 0.4 0.2 0.1)', '#f10063'],
        ['color(xyz-d65 0.4 0.2 0.1)', '#f80053'],
    ])('formats %s', (color, expected) => {
        expect(formatColor(color)).toBe(expected)
        expect(parseCSSValue(color)).toBe(expected)
    })

    test('leaves spaces CSS cannot express unregistered', () => {
        expect(formatColor('color(--okhsl 120 0.5 0.5)')).toBe('color(--okhsl 120 0.5 0.5)')
    })

    test('leaves non-color values unchanged', () => {
        expect(parseCSSValue('12px')).toBe('12px')
        expect(parseCSSValue('0.5')).toBe('0.5')
    })
})
