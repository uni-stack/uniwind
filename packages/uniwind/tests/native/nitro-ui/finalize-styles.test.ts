import { finalizeStyles } from '../../../src/core/native/finalizeStyles.nitro'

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
