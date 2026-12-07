import { toNitro } from '../../../src/bundler/css-processor/nitro'

describe('toNitro', () => {
    test('renames React Native properties to NitroUI props', () => {
        expect(toNitro(['backgroundColor', 'vars["--color-red-500"]'])).toEqual([['background', 'vars["--color-red-500"]']])
        expect(toNitro(['accentColor', '"#ffffff"'])).toEqual([['tintColor', '"#ffffff"']])
        expect(toNitro(['WebkitLineClamp', 2])).toEqual([['numberOfLines', 2]])
        expect(toNitro(['borderCurve', '"continuous"'])).toEqual([['cornerCurve', '"continuous"']])
        expect(toNitro(['opacity', 0.5])).toEqual([['opacity', 0.5]])
    })

    test('resolves logical sides and corners as left-to-right', () => {
        expect(toNitro(['marginStart', 4])).toEqual([['marginLeft', 4]])
        expect(toNitro(['end', 4])).toEqual([['right', 4]])
        expect(toNitro(['insetInlineStart', 0])).toEqual([['left', 0]])
        expect(toNitro(['borderEndEndRadius', 4])).toEqual([['borderBottomRightRadius', 4]])
    })

    test('expands inset shorthands into sides', () => {
        expect(toNitro(['inset', 0])).toEqual([['top', 0], ['right', 0], ['bottom', 0], ['left', 0]])
        expect(toNitro(['insetInline', 2])).toEqual([['left', 2], ['right', 2]])
    })

    test('maps static values', () => {
        expect(toNitro(['textAlign', '"right"'])).toEqual([['textAlign', '"end"']])
        expect(toNitro(['objectFit', '"fill"'])).toEqual([['resizeMode', '"stretch"']])
        expect(toNitro(['objectFit', '"scale-down"'])).toEqual([['resizeMode', '"contain"']])
        expect(toNitro(['WebkitLineClamp', '"unset"'])).toEqual([['numberOfLines', 0]])
        expect(toNitro(['rotateZ', '"-90deg"'])).toEqual([['rotate', -90]])
        expect(toNitro(['flexBasis', '"auto"'])).toEqual([['flex', 0]])
        expect(toNitro(['width', '"auto"'])).toEqual([['width', undefined]])
        expect(toNitro(['marginLeft', '"auto"'])).toEqual([['marginLeft', '"auto"']])
    })

    test('keeps values read at runtime', () => {
        expect(toNitro(['textAlign', 'vars["--align"]'])).toEqual([['textAlign', 'vars["--align"]']])
        expect(toNitro(['translateX', '"-50%"'])).toEqual([['translateX', '"-50%"']])
    })
})
