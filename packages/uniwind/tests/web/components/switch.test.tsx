import { render } from '@testing-library/react'
import * as React from 'react'
import { Switch as RNWSwitch } from 'react-native'
import { describe, expect, test } from 'vitest'
import Switch from '../../../src/components/web/Switch'

const trackBackground = (element: HTMLElement) => getComputedStyle(element.querySelector('div')!).backgroundColor

describe('Switch', () => {
    test.each([false, true])('Keeps the default track color without track color props (value: %s)', value => {
        const { getByTestId } = render(
            <>
                <RNWSwitch testID="rnw" value={value} />
                <Switch testID="uniwind" value={value} />
            </>,
        )

        expect(trackBackground(getByTestId('uniwind'))).toBe(trackBackground(getByTestId('rnw')))
    })

    test('Passes trackColor through', () => {
        const { getByTestId } = render(
            <Switch testID="uniwind" value trackColor={{ true: 'rgb(1, 2, 3)', false: 'rgb(4, 5, 6)' }} />,
        )

        expect(trackBackground(getByTestId('uniwind'))).toBe('rgb(1, 2, 3)')
    })
})
