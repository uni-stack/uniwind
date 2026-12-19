describe('Uniwind config', () => {
    test('importing the native config registers one Appearance listener', () => {
        jest.isolateModules(() => {
            const { Appearance } = require('react-native')
            const addChangeListener = jest.spyOn(Appearance, 'addChangeListener')

            require('../../../src/core/config/config.native')

            expect(addChangeListener).toHaveBeenCalledTimes(1)
        })
    })
})
