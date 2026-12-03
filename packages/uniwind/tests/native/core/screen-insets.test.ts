import { StyleDependency } from '../../../src/common/consts'
import { UniwindListener } from '../../../src/core/listener'
import { UniwindStore } from '../../../src/core/native'
import { SAFE_AREA_INSET_TOP } from '../../consts'

const context = { scopedTheme: null, rtl: null, variables: null }
const screen = (top: number) => ({ insets: { top, right: 0, bottom: 0, left: 0 } })
const resolve = (className: string, onScreen?: ReturnType<typeof screen>) => UniwindStore.getStyles(className, {}, undefined, context, onScreen)

describe('Screen insets', () => {
    test('resolves safe area utilities with the insets of the screen', () => {
        expect(resolve('pt-safe', screen(50)).styles).toEqual({ paddingTop: 50 })
        expect(resolve('pt-safe', screen(8)).styles).toEqual({ paddingTop: 8 })
    })

    test('resolves them with the runtime insets without a screen', () => {
        expect(resolve('pt-safe').styles).toEqual({ paddingTop: SAFE_AREA_INSET_TOP })
        expect(resolve('pt-safe', screen(50)).styles).toEqual({ paddingTop: 50 })
        expect(resolve('pt-safe').styles).toEqual({ paddingTop: SAFE_AREA_INSET_TOP })
    })

    test('leaves the runtime insets in place', () => {
        resolve('pt-safe', screen(50))

        expect(UniwindStore.runtime.insets.top).toBe(SAFE_AREA_INSET_TOP)
    })

    test('knows which class strings read the safe area', () => {
        resolve('pt-safe p-4')
        resolve('p-4')

        expect(UniwindStore.usesInsets('pt-safe p-4')).toBe(true)
        expect(UniwindStore.usesInsets('p-4')).toBe(false)
        expect(UniwindStore.usesInsets(undefined)).toBe(false)
    })

    test('shares a resolved style between screens with equal insets', () => {
        expect(resolve('pt-safe', screen(50))).toBe(resolve('pt-safe', screen(50)))
        expect(resolve('pt-safe', screen(50))).not.toBe(resolve('pt-safe', screen(8)))
    })

    test('shares classes that do not read the safe area between every screen', () => {
        const withoutScreen = resolve('p-4')

        expect(resolve('p-4', screen(50))).toBe(withoutScreen)
        expect(resolve('p-4', screen(8))).toBe(withoutScreen)
    })

    test('follows the insets of a screen when they change', () => {
        const rotating = { insets: { top: 50, right: 0, bottom: 0, left: 0 } }

        expect(resolve('pt-safe', rotating).styles).toEqual({ paddingTop: 50 })

        rotating.insets = { top: 0, right: 0, bottom: 0, left: 50 }
        UniwindListener.notify([StyleDependency.Insets])

        expect(resolve('pt-safe pl-safe', rotating).styles).toEqual({ paddingTop: 0, paddingLeft: 50 })
        expect(resolve('pt-safe', rotating).styles).toEqual({ paddingTop: 0 })
    })
})
