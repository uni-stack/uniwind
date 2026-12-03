import { toNitroStyle } from '../../../src/components/nitro-ui/toNitroStyle'

describe('toNitroStyle', () => {
    test('splits a React Native style into layout, style and text props', () => {
        expect(toNitroStyle({
            flex: 1,
            paddingHorizontal: 8,
            width: '50%',
            backgroundColor: '#fb2c36',
            borderRadius: 12,
            opacity: 0.5,
            color: '#ffffff',
            fontSize: 16,
            fontWeight: 600,
            textAlign: 'right',
        })).toEqual({
            layout: { flex: 1, paddingHorizontal: 8, width: '50%' },
            style: { background: '#fb2c36', cornerRadius: 12, opacity: 0.5 },
            text: { color: '#ffffff', fontSize: 16, fontWeight: 'semibold', textAlign: 'end' },
        })
    })

    test('maps transforms to NitroUI transform props', () => {
        expect(
            toNitroStyle({
                transform: [{ translateX: 16 }, { translateY: 0 }, { scaleX: 0.5 }, { scaleY: 0.5 }, { rotateZ: '-90deg' }],
            }).style,
        ).toEqual({ translateX: 16, translateY: 0, scaleX: 0.5, scaleY: 0.5, rotate: -90 })
    })

    test('expands inset, keeping explicit sides', () => {
        expect(toNitroStyle({ inset: 0, top: 8 }).layout).toEqual({ top: 8, right: 0, bottom: 0, left: 0 })
    })

    test('keeps an auto flex basis through flex', () => {
        expect(toNitroStyle({ flexGrow: 0, flexShrink: 0, flexBasis: 'auto' }).layout).toEqual({ flexGrow: 0, flexShrink: 0, flex: 0 })
    })

    test('uses equal corner radii as the corner radius', () => {
        const corners = { borderTopLeftRadius: 4, borderTopRightRadius: 4, borderBottomRightRadius: 4 }

        expect(toNitroStyle({ ...corners, borderBottomLeftRadius: 4 }).style).toEqual({ cornerRadius: 4 })
        expect(toNitroStyle({ ...corners, borderBottomLeftRadius: 0 }).style).toEqual({})
    })
})
