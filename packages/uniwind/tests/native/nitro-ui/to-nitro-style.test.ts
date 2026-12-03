import type { LinearGradientBackground } from 'nitro-ui-renderer'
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
            container: {},
            image: {},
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

    test('drops values NitroUI throws on', () => {
        expect(
            toNitroStyle({
                width: 'auto',
                height: '100%',
                maxWidth: 'none',
                minWidth: '100%-32',
                marginLeft: 'auto',
                top: 'auto',
                aspectRatio: 'auto',
                position: 'fixed',
                overflow: 'clip',
            }).layout,
        ).toEqual({ height: '100%', marginLeft: 'auto' })
        expect(toNitroStyle({ transform: [{ translateX: '-50%' }, { translateY: 8 }] }).style).toEqual({ translateY: 8 })
    })

    test('resolves logical sides as left-to-right', () => {
        expect(toNitroStyle({ marginStart: 16, paddingEnd: 8, start: 4, insetBlock: 2, insetInline: 1, left: 0 }).layout).toEqual({
            marginLeft: 16,
            paddingRight: 8,
            left: 4,
            right: 1,
            top: 2,
            bottom: 2,
        })
    })

    test('rounds the corners that have a radius', () => {
        expect(toNitroStyle({ borderTopLeftRadius: 8, borderTopRightRadius: 8 }).style).toEqual({
            cornerRadius: 8,
            maskedCorners: ['topLeft', 'topRight'],
        })
        expect(toNitroStyle({ borderRadius: 8, borderStartStartRadius: 0 }).style).toEqual({
            cornerRadius: 8,
            maskedCorners: ['topRight', 'bottomRight', 'bottomLeft'],
        })
        expect(toNitroStyle({ borderRadius: 0 }).style).toEqual({ cornerRadius: 0 })
    })

    test('maps object fit to the resize mode', () => {
        expect(toNitroStyle({ objectFit: 'cover' }).image).toEqual({ resizeMode: 'cover' })
        expect(toNitroStyle({ objectFit: 'fill' }).image).toEqual({ resizeMode: 'stretch' })
        expect(toNitroStyle({ objectFit: 'none' }).image).toEqual({ resizeMode: 'center' })
        expect(toNitroStyle({ objectFit: 'scale-down' }).image).toEqual({})
    })

    test('tints an image with the accent color', () => {
        expect(toNitroStyle({ accentColor: '#ff5a0b' }).image).toEqual({ tintColor: '#ff5a0b' })
    })

    test('maps line clamp to the number of lines', () => {
        expect(toNitroStyle({ WebkitLineClamp: 2 }).text).toEqual({ numberOfLines: 2 })
        expect(toNitroStyle({ WebkitLineClamp: 'unset' }).text).toEqual({ numberOfLines: 0 })
    })

    test('parses box shadows, skipping empty layers', () => {
        expect(toNitroStyle({ boxShadow: '0px 0px #00000000, inset 0px 2px 4px #0000000d, 0px 4px 6px -1px rgba(0, 0, 0, 0.1)' }).container).toEqual({
            boxShadow: [
                { offsetX: 0, offsetY: 2, blurRadius: 4, spreadDistance: 0, color: '#0000000d', inset: true },
                { offsetX: 0, offsetY: 4, blurRadius: 6, spreadDistance: -1, color: 'rgba(0, 0, 0, 0.1)', inset: false },
            ],
        })
    })

    test('converts a linear gradient', () => {
        const stop = (color: string, position: string) => ({ color, positions: [position] })
        const gradientOf = (direction: string, colorStops = [stop('red', '0%'), stop('blue', '100%')]) =>
            toNitroStyle({ experimental_backgroundImage: [{ type: 'linear-gradient', direction, colorStops }] }).container
                .background as LinearGradientBackground
        const endpointsOf = (direction: string) => {
            const { start, end } = gradientOf(direction)

            return [start?.x, start?.y, end?.x, end?.y].map(value => Math.round(value! * 100) / 100 + 0)
        }

        // Tailwind repeats the from and to stops after via
        expect(gradientOf('to right', [stop('red', '0%'), stop('green', '50%'), stop('blue', '100%'), stop('red', '0%'), stop('blue', '100%')]))
            .toMatchObject({ type: 'linear-gradient', colors: ['red', 'green', 'blue', 'red', 'blue'], locations: [0, 0.5, 1, 1, 1] })
        expect(endpointsOf('to right')).toEqual([0, 0.5, 1, 0.5])
        expect(endpointsOf('to bottom')).toEqual([0.5, 0, 0.5, 1])
        expect(endpointsOf('45deg')).toEqual([0, 1, 1, 0])
    })
})
