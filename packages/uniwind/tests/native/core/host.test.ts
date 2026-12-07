import { ColorScheme, StyleDependency } from '../../../src/common/consts'
import { Uniwind } from '../../../src/core/config/config.native'
import * as host from '../../../src/core/host'
import { UniwindListener } from '../../../src/core/listener'
import { UniwindStore } from '../../../src/core/native'

describe('placeholder host', () => {
    test('answers until a platform installs its host, then hands over the color scheme it was asked for', () => {
        jest.isolateModules(() => {
            const { getHost, isHostInstalled, setHost } = require('../../../src/core/host') as typeof host

            expect(isHostInstalled()).toBe(false)
            expect(getHost().platform).toBe('unknown')
            expect(getHost().getColorScheme()).toBe(ColorScheme.Light)
            expect(() => getHost().setColorScheme(ColorScheme.Dark)).not.toThrow()

            const platformHost = { ...getHost(), platform: 'ios', setColorScheme: jest.fn() }

            setHost(platformHost)

            expect(isHostInstalled()).toBe(true)
            expect(getHost()).toBe(platformHost)
            expect(platformHost.setColorScheme).toHaveBeenCalledWith(ColorScheme.Dark)
        })
    })

    test('hands over following the system too', () => {
        jest.isolateModules(() => {
            const { getHost, setHost } = require('../../../src/core/host') as typeof host
            const platformHost = { ...getHost(), setColorScheme: jest.fn() }

            getHost().setColorScheme(undefined)
            setHost(platformHost)

            expect(platformHost.setColorScheme).toHaveBeenCalledWith(undefined)
        })
    })
})

describe('color scheme sync', () => {
    const config = Uniwind as unknown as { syncColorScheme: () => void }

    afterEach(() => {
        jest.restoreAllMocks()
        config.syncColorScheme()
    })

    test('reads the color scheme again and follows it with the adaptive theme', () => {
        const notify = jest.spyOn(UniwindListener, 'notify')

        jest.spyOn(host.getHost(), 'getColorScheme').mockReturnValue(ColorScheme.Dark)
        config.syncColorScheme()

        expect(Uniwind.currentTheme).toBe('dark')
        expect(UniwindStore.runtime.colorScheme).toBe(ColorScheme.Dark)
        expect(notify).toHaveBeenCalledWith([StyleDependency.ColorScheme])

        notify.mockClear()
        config.syncColorScheme()

        expect(notify).not.toHaveBeenCalled()
    })
})
