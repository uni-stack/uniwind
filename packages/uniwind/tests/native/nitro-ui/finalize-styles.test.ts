import { finalizeStyles, nitroCapabilities, reportUnsupportedStyles } from '../../../src/core/native/finalizeStyles.nitro'

describe('finalizeStyles on NitroUI', () => {
    test('splits the props per component', () => {
        expect(finalizeStyles({
            flex: 1,
            paddingHorizontal: 8,
            width: '50%',
            background: '#fb2c36',
            opacity: 0.5,
            color: '#ffffff',
            fontSize: 16,
            fontWeight: 600,
            textAlign: 'end',
            resizeMode: 'cover',
            display: 'flex',
        })).toMatchObject({
            layout: { flex: 1, paddingHorizontal: 8, width: '50%' },
            style: { background: '#fb2c36', opacity: 0.5, display: 'flex' },
            props: { color: '#ffffff', fontSize: 16, fontWeight: 'semibold', textAlign: 'end', resizeMode: 'cover' },
        })
    })

    test('shares one object for every empty group', () => {
        const styles = finalizeStyles({ opacity: 0.5 })
        const emptyStyles = finalizeStyles({})

        expect(styles.layout).toBe(emptyStyles.layout)
        expect(emptyStyles.style).toBe(emptyStyles.props)
    })

    test('parses shadows and draws a gradient instead of the background color', () => {
        const styles = finalizeStyles({
            background: '#000000',
            tintColor: '#ffffff',
            boxShadow: '0 0 #0000, undefined, 0 4 6 -4 #0000001a',
            backgroundImage: 'to right, #ff0000 0%, #0000ff 100%',
        })

        expect(styles.style).toEqual({
            tintColor: '#ffffff',
            background: {
                type: 'linear-gradient',
                colors: ['#ff0000', '#0000ff'],
                locations: [0, 1],
                start: { x: 0, y: expect.closeTo(0.5) },
                end: { x: 1, y: expect.closeTo(0.5) },
            },
            boxShadow: [{ offsetX: 0, offsetY: 4, blurRadius: 6, spreadDistance: -4, color: '#0000001a', inset: false }],
        })
    })

    test('keeps the gradient to View, giving the other components the color under it', () => {
        const styles = finalizeStyles({ background: '#000000', opacity: 0.5, backgroundImage: 'to right, #ff0000 0%, #0000ff 100%' })

        expect(styles.sharedStyle).toEqual({ opacity: 0.5, background: '#000000' })
        expect(finalizeStyles({ backgroundImage: 'to right, #ff0000 0%, #0000ff 100%' }).sharedStyle).toEqual({})
    })

    test('gives every component the same style without a gradient', () => {
        const styles = finalizeStyles({ background: '#000000' })

        expect(styles.sharedStyle).toBe(styles.style)
    })

    test('drops a translate in percent, which NitroUI throws on', () => {
        expect(finalizeStyles({ translateX: '-50%', translateY: 8 }).style).toEqual({ translateY: 8 })
        expect(finalizeStyles({ translateX: 4, translateY: '50%' }).style).toEqual({ translateX: 4 })
    })

    test('reads the gradient direction', () => {
        expect(finalizeStyles({ backgroundImage: 'to bottom in oklab, #ff0000 0%, #0000ff 100%' }).style.background)
            .toMatchObject({ start: { x: expect.closeTo(0.5), y: expect.closeTo(0) }, end: { x: expect.closeTo(0.5), y: expect.closeTo(1) } })
        expect(finalizeStyles({ backgroundImage: '90deg, #ff0000 0%, #0000ff 100%' }).style.background)
            .toMatchObject({ start: { x: expect.closeTo(0), y: expect.closeTo(0.5) }, end: { x: expect.closeTo(1), y: expect.closeTo(0.5) } })
        expect(finalizeStyles({ backgroundImage: '#ff0000, #0000ff' }).style.background)
            .toMatchObject({ colors: ['#ff0000', '#0000ff'], locations: undefined, start: { y: expect.closeTo(0) }, end: { y: expect.closeTo(1) } })
    })

    test('rounds corners with one radius', () => {
        expect(finalizeStyles({ borderRadius: 4, borderTopLeftRadius: 12, borderTopRightRadius: 0 }).style).toEqual({
            cornerRadius: 12,
            maskedCorners: ['topLeft', 'bottomRight', 'bottomLeft'],
        })
        expect(finalizeStyles({ borderTopLeftRadius: 8, borderTopRightRadius: 8 }).style).toEqual({
            cornerRadius: 8,
            maskedCorners: ['topLeft', 'topRight'],
        })
        expect(finalizeStyles({ borderRadius: 8 }).style).toEqual({ cornerRadius: 8 })
    })

    test('resolves relative line heights and percent scales', () => {
        const styles = finalizeStyles({ fontSize: 16, lineHeight: 1.5, scaleX: '90%', scaleY: 2 })

        expect(styles.props).toEqual({ fontSize: 16, lineHeight: 24 })
        expect(styles.style).toEqual({ scaleX: 0.9, scaleY: 2 })
    })
})

describe('finalizeStyles on NitroUI, values NitroUI would throw on', () => {
    let warn: jest.SpyInstance

    beforeEach(() => {
        warn = jest.spyOn(console, 'warn').mockImplementation(() => {})
    })

    afterEach(() => {
        warn.mockRestore()
        nitroCapabilities.shadows = true
    })

    test('parses drop shadows into Image filters and drops other filter functions', () => {
        expect(finalizeStyles({ filter: 'drop-shadow(0 4 4 #00000026) grayscale(1)' }).style).toEqual({
            filter: [{ dropShadow: { offsetX: 0, offsetY: 4, standardDeviation: 2, color: '#00000026' } }],
        })
        expect(finalizeStyles({ filter: 'blur(8px)' }).style).toEqual({})
        expect(finalizeStyles({ filter: 'undefined undefined' }).style).toEqual({})
        expect(warn).toHaveBeenCalledWith(expect.stringContaining('grayscale() filter'))
    })

    test('resolves relative line heights against the font size, or NitroUI\'s default without one', () => {
        expect(finalizeStyles({ fontSize: 20, lineHeight: 1.5 }).props).toMatchObject({ fontSize: 20, lineHeight: 30 })
        expect(finalizeStyles({ lineHeight: 1.25 }).props).toEqual({ lineHeight: 21.25 })
        expect(finalizeStyles({ lineHeight: 24 }).props).toEqual({ lineHeight: 24 })
    })

    test('resolves percent line heights against the font size', () => {
        expect(finalizeStyles({ fontSize: 20, lineHeight: '150%' }).props).toMatchObject({ lineHeight: 30 })
        expect(finalizeStyles({ lineHeight: '200%' }).props).toEqual({ lineHeight: 34 })
    })

    test('drops line heights NitroUI rejects, warning unless it is the default', () => {
        expect(finalizeStyles({ lineHeight: 'normal' }).props).toEqual({})
        expect(warn).not.toHaveBeenCalled()
        expect(finalizeStyles({ lineHeight: 0 }).props).toEqual({})
        expect(finalizeStyles({ lineHeight: Number.NaN }).props).toEqual({})
        expect(warn).toHaveBeenCalledWith(expect.stringContaining('line height "0"'))
    })

    test('drops colors NitroUI can\'t parse', () => {
        const styles = finalizeStyles({ color: 'inherit', background: 'currentcolor', borderColor: '#ff0000', tintColor: '' })

        expect(styles.props).toEqual({})
        expect(styles.style).toEqual({ borderColor: '#ff0000' })
        expect(warn).toHaveBeenCalledWith(expect.stringContaining('"inherit"'))
    })

    test('drops shadows and gradients with colors NitroUI can\'t parse', () => {
        expect(finalizeStyles({ boxShadow: '0 4 6 -4 inherit, 0 1 2 0 #0000001a' }).style).toEqual({
            boxShadow: [{ offsetX: 0, offsetY: 1, blurRadius: 2, spreadDistance: 0, color: '#0000001a', inset: false }],
        })
        expect(finalizeStyles({ background: '#000000', backgroundImage: 'to right, inherit 0%, #0000ff 100%' }).style).toEqual({
            background: '#000000',
        })
        expect(finalizeStyles({ tintColor: 'auto' }).style).toEqual({})
    })

    test('checks colors with the parser the host gives', () => {
        const isColor = nitroCapabilities.isColor

        nitroCapabilities.isColor = value => value !== 'not-a-color'

        try {
            expect(finalizeStyles({ color: 'not-a-color', borderColor: 'inherit' }).props).toEqual({})
            expect(finalizeStyles({ borderColor: 'inherit' }).style).toEqual({ borderColor: 'inherit' })
        } finally {
            nitroCapabilities.isColor = isColor
        }
    })

    test('drops lengths NitroUI can\'t parse', () => {
        expect(finalizeStyles({ width: '100%-20', height: '50%', marginLeft: 'auto', paddingLeft: 'auto', gap: 4 }).layout).toEqual({
            height: '50%',
            marginLeft: 'auto',
            gap: 4,
        })
        expect(warn).toHaveBeenCalledWith(expect.stringContaining('length "100%-20" (width)'))
    })

    test('warns about a corner radius NitroUI can\'t draw', () => {
        expect(finalizeStyles({ borderRadius: '50%' }).style).toEqual({ cornerRadius: 0 })
        expect(warn).toHaveBeenCalledWith(expect.stringContaining('corner radius "50%"'))
    })

    test('gives a border without a color CSS\'s black', () => {
        expect(finalizeStyles({ borderWidth: 2, borderStyle: 'solid' }).style).toEqual({ borderStyle: 'solid', borderColor: '#000000' })
        expect(finalizeStyles({ borderWidth: 2, borderStyle: 'solid', borderColor: '#ff0000' }).style).toMatchObject({ borderColor: '#ff0000' })
    })

    test('drops resize modes NitroUI has no case for', () => {
        expect(finalizeStyles({ resizeMode: 'repeat' }).props).toEqual({})
        expect(finalizeStyles({ resizeMode: 'contain' }).props).toEqual({ resizeMode: 'contain' })
    })

    test('maps nowrap to one line and text-clip to a clipping ellipsize mode', () => {
        expect(finalizeStyles({ whiteSpace: 'nowrap' }).props).toEqual({ numberOfLines: 1 })
        expect(finalizeStyles({ whiteSpace: 'nowrap', numberOfLines: 3 }).props).toEqual({ numberOfLines: 3 })
        expect(finalizeStyles({ whiteSpace: 'normal' }).props).toEqual({})
        expect(finalizeStyles({ textOverflow: 'clip' }).props).toEqual({ ellipsizeMode: 'clip' })
    })

    test('keeps only the line count of line-clamp', () => {
        expect(finalizeStyles({ display: 'flex', boxOrient: 'vertical', numberOfLines: 2 })).toMatchObject({ style: {}, props: { numberOfLines: 2 } })
        expect(finalizeStyles({ display: 'flow', boxOrient: 'horizontal', numberOfLines: 0 })).toMatchObject({
            style: {},
            props: { numberOfLines: 0 },
        })
        expect(finalizeStyles({ display: 'none', boxOrient: 'vertical', numberOfLines: 2 }).style).toEqual({ display: 'none' })
    })

    test('drops shadows on devices that can\'t draw them', () => {
        nitroCapabilities.shadows = false

        expect(finalizeStyles({ boxShadow: '0 4 6 -4 #0000001a', filter: 'drop-shadow(0 4 4 #00000026)', opacity: 0.5 }).style).toEqual({
            opacity: 0.5,
        })
        expect(warn).toHaveBeenCalledWith(expect.stringContaining('API 31'))
    })

    test('warns once about style keys NitroUI ignores, unless they hold the default', () => {
        reportUnsupportedStyles(finalizeStyles({ display: 'flex', zIndex: 0, opacity: 1 }), 'flex z-0')
        expect(warn).not.toHaveBeenCalled()

        const styles = finalizeStyles({ zIndex: 10 })

        reportUnsupportedStyles(styles, 'z-10')
        reportUnsupportedStyles(styles, 'z-10')
        reportUnsupportedStyles(finalizeStyles({ zIndex: 20 }), 'z-20')

        expect(warn).toHaveBeenCalledTimes(1)
        expect(warn).toHaveBeenCalledWith(expect.stringContaining('"zIndex" (from "z-10")'))
    })

    test('explains that display: none keeps the view visible', () => {
        reportUnsupportedStyles(finalizeStyles({ display: 'none' }), 'hidden')

        expect(warn).toHaveBeenCalledWith(expect.stringContaining('no `display: none` (from "hidden")'))
    })

    test('warns about drop shadows on components other than Image', () => {
        const styles = finalizeStyles({ filter: 'drop-shadow(0 4 4 #00000026)' })

        reportUnsupportedStyles(styles, 'drop-shadow-lg', 'Image')
        expect(warn).not.toHaveBeenCalled()

        reportUnsupportedStyles(styles, 'drop-shadow-lg', 'View')
        expect(warn).toHaveBeenCalledWith(expect.stringContaining('only drawn on Image, not on View'))
    })
})
