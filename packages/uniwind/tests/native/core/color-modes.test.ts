import { colorMix, createVarGetter, parseColor } from '../../../src/core/native/native-utils'

// Metro resolves the runtime's 'culori' to 'culori/fn', which registers no color spaces
jest.mock('culori', () => jest.requireActual('culori/fn'))

describe('CSS color modes', () => {
    test.each([
        ['rgb', '255 0 0 / 50%', '#ff000080'],
        ['hsl', '120 100% 50%', '#00ff00'],
        ['hwb', '120 10% 20%', '#1acc1a'],
        ['lab', '50% 40 59.5', '#bf5700'],
        ['lch', '52.2% 72.2 50', '#cd561a'],
        ['oklab', '0.5 0.1 -0.1', '#81459a'],
        ['oklch', '62.3% 0.214 259.815 / 0.4', '#2b7fff66'],
        ['color', 'srgb 1 0 0', '#ff0000'],
        ['color', 'srgb-linear 1 0 0', '#ff0000'],
        ['color', 'display-p3 1 0 0', '#ff0000'],
        ['color', 'rec2020 1 0 0', '#ff0000'],
        ['color', 'a98-rgb 1 0 0', '#ff0000'],
        ['color', 'prophoto-rgb 1 0 0', '#ff0000'],
        ['color', 'xyz 0.4 0.2 0.1', '#f80053'],
        ['color', 'xyz-d50 0.4 0.2 0.1', '#f10063'],
        ['color', 'xyz-d65 0.4 0.2 0.1', '#f80053'],
    ])('parseColor parses %s(%s)', (type, color, expected) => {
        expect(parseColor(type, color)).toBe(expected)
    })

    test.each([
        ['#abc', '#aabbcc'],
        ['rebeccapurple', '#663399'],
        ['transparent', '#00000000'],
        ['rgba(255, 0, 0, 0.5)', '#ff000080'],
        ['hsla(120, 100%, 50%, 0.3)', '#00ff004d'],
        ['oklch(0.623 0.214 259.815)', '#2b7fff'],
    ])('createVarGetter normalizes %s', (value, expected) => {
        expect(createVarGetter(value)({})).toBe(expected)
    })

    test('colorMix mixes colors from different spaces', () => {
        expect(colorMix('hwb(120 10% 20%)', 0.25, 'lab(50% 40 59.5)')).toBe('#967406')
        expect(colorMix('oklch(0.6 0.2 250)', '30%', '#000000')).toBe('#002748')
        expect(colorMix('red', 0.5, '#00000000')).toBe('#ff000080')
    })

    test('leaves spaces CSS cannot express unregistered', () => {
        expect(parseColor('color', '--okhsl 120 0.5 0.5')).toBe('--okhsl 120 0.5 0.5')
    })
})
