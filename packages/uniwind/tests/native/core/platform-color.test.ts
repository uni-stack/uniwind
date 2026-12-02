import type { UniwindHost } from '../../../src/core/host'

const loadPlatformColor = (os: 'ios' | 'android', takesFallback: boolean) => {
    let platformColor: UniwindHost['platformColor'] | undefined

    jest.isolateModules(() => {
        const { Platform } = require('react-native')

        Platform.OS = os
        jest.doMock('../../../src/platforms/react-native/reactNativeVersion', () => ({ isReactNativeAtLeast: () => takesFallback }))
        platformColor = require('../../../src/platforms/react-native/host').reactNativeHost.platformColor
    })

    return platformColor!
}

describe('platformColor', () => {
    afterEach(() => {
        jest.dontMock('../../../src/platforms/react-native/reactNativeVersion')
    })

    test('names an Android resource with the appearance it was resolved in', () => {
        expect(loadPlatformColor('android', true)(['label'], ['?attr/colorPrimary'], '#000000')).toEqual({
            resource_paths: ['?attr/colorPrimary'],
            uniwindColorScheme: ['light'],
            fallback: '#000000',
        })
    })

    test('leaves the fallback out below React Native 0.88', () => {
        expect(loadPlatformColor('android', false)(['label'], ['?attr/colorPrimary'], '#000000')).toEqual({
            resource_paths: ['?attr/colorPrimary'],
            uniwindColorScheme: ['light'],
        })
        expect(loadPlatformColor('ios', false)(['label'], [], '#000000')).toEqual({ semantic: ['label'] })
    })

    test('takes the fallback without a name for the platform', () => {
        expect(loadPlatformColor('ios', true)([], ['?attr/colorPrimary'], '#000000')).toBe('#000000')
    })
})
