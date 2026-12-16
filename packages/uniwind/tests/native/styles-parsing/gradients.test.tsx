import * as React from 'react'
import View from '../../../src/components/native/View'
import { TW_BLUE_500, TW_GREEN_500, TW_RED_500 } from '../../consts'
import { renderUniwind } from '../utils'

describe('Gradients', () => {
    test('Linear to bottom', () => {
        const { getStylesFromId } = renderUniwind(
            <React.Fragment>
                <View
                    className="bg-linear-to-b from-red-500 to-green-500"
                    testID="linear-to-b"
                />
            </React.Fragment>,
        )

        const linearStyles = getStylesFromId('linear-to-b')
        expect(linearStyles.experimental_backgroundImage).toEqual([
            {
                colorStops: [
                    {
                        color: TW_RED_500,
                        positions: [
                            '0%',
                        ],
                    },
                    {
                        color: TW_GREEN_500,
                        positions: [
                            '100%',
                        ],
                    },
                ],
                type: 'linear-gradient',
                direction: 'to bottom',
            },
        ])
    })

    test('Linear to right 3 colors', () => {
        const { getStylesFromId } = renderUniwind(
            <React.Fragment>
                <View
                    className="bg-linear-to-r from-red-500 via-green-500 to-blue-500"
                    testID="linear-to-r"
                />
            </React.Fragment>,
        )

        const linearStyles = getStylesFromId('linear-to-r')
        expect(linearStyles.experimental_backgroundImage).toEqual([
            {
                colorStops: [
                    {
                        color: TW_RED_500,
                        positions: [
                            '0%',
                        ],
                    },
                    {
                        color: TW_GREEN_500,
                        positions: [
                            '50%',
                        ],
                    },
                    {
                        color: TW_BLUE_500,
                        positions: [
                            '100%',
                        ],
                    },
                    {
                        color: TW_RED_500,
                        positions: [
                            '0%',
                        ],
                    },
                    {
                        color: TW_BLUE_500,
                        positions: [
                            '100%',
                        ],
                    },
                ],
                type: 'linear-gradient',
                direction: 'to right',
            },
        ])
    })

    test('Linear 150 deg', () => {
        const { getStylesFromId } = renderUniwind(
            <React.Fragment>
                <View
                    className="bg-linear-150 from-red-500 to-green-500"
                    testID="linear-150"
                />
            </React.Fragment>,
        )

        const linearStyles = getStylesFromId('linear-150')
        expect(linearStyles.experimental_backgroundImage).toEqual([
            {
                colorStops: [
                    {
                        color: TW_RED_500,
                        positions: [
                            '0%',
                        ],
                    },
                    {
                        color: TW_GREEN_500,
                        positions: [
                            '100%',
                        ],
                    },
                ],
                type: 'linear-gradient',
                direction: '150deg',
            },
        ])
    })

    test('Linear negative angle', () => {
        const { getStylesFromId } = renderUniwind(
            <React.Fragment>
                <View
                    className="-bg-linear-45 from-red-500 to-green-500"
                    testID="linear-negative-45"
                />
            </React.Fragment>,
        )

        const linearStyles = getStylesFromId('linear-negative-45')
        expect(linearStyles.experimental_backgroundImage).toEqual([
            {
                colorStops: [
                    {
                        color: TW_RED_500,
                        positions: [
                            '0%',
                        ],
                    },
                    {
                        color: TW_GREEN_500,
                        positions: [
                            '100%',
                        ],
                    },
                ],
                type: 'linear-gradient',
                direction: '-45deg',
            },
        ])
    })

    test.each([
        ['bg-linear-[0.25turn]', '0.25turn'],
        ['-bg-linear-[0.25turn]', '-0.25turn'],
        ['bg-linear-[100grad]', '100grad'],
        ['bg-linear-[1.5rad]', '1.5rad'],
    ])('Linear angle unit %s', (className, direction) => {
        const { getStylesFromId } = renderUniwind(
            <View
                className={`${className} from-red-500 to-green-500`}
                testID="linear-angle-unit"
            />,
        )

        expect(getStylesFromId('linear-angle-unit').experimental_backgroundImage).toEqual([
            {
                colorStops: [
                    { color: TW_RED_500, positions: ['0%'] },
                    { color: TW_GREEN_500, positions: ['100%'] },
                ],
                type: 'linear-gradient',
                direction,
            },
        ])
    })

    test.each([
        ['bg-[linear-gradient(0.25turn,#ff0000,#0000ff)]', '0.25turn'],
        ['bg-[linear-gradient(100grad,#ff0000,#0000ff)]', '100grad'],
        ['bg-[linear-gradient(1.5rad,#ff0000,#0000ff)]', '1.5rad'],
        ['bg-[linear-gradient(90deg,#ff0000,#0000ff)]', '90deg'],
        ['bg-[linear-gradient(to_right,#ff0000,#0000ff)]', 'to right'],
        ['bg-[linear-gradient(to_top_right,#ff0000,#0000ff)]', 'to top right'],
        ['bg-[linear-gradient(to_bottom_left,#ff0000,#0000ff)]', 'to bottom left'],
    ])('Arbitrary direction %s', (className, direction) => {
        const { getStylesFromId } = renderUniwind(<View className={className} testID="arbitrary-direction" />)

        expect(getStylesFromId('arbitrary-direction').experimental_backgroundImage).toEqual([
            {
                colorStops: [
                    { color: '#ff0000' },
                    { color: '#0000ff' },
                ],
                type: 'linear-gradient',
                direction,
            },
        ])
    })

    // RN expects lengths as numbers, a string that isn't a percentage drops the gradient
    test('Color stops with a length', () => {
        const { getStylesFromId } = renderUniwind(
            <React.Fragment>
                <View
                    className="bg-linear-to-r from-red-500 from-[20px] to-green-500 to-[4rem]"
                    testID="theme-stops"
                />
                <View
                    className="bg-[linear-gradient(90deg,#ff0000_20px,#0000ff_80%)]"
                    testID="arbitrary-stops"
                />
            </React.Fragment>,
        )

        expect(getStylesFromId('theme-stops').experimental_backgroundImage).toEqual([
            {
                colorStops: [
                    { color: TW_RED_500, positions: [20] },
                    { color: TW_GREEN_500, positions: [64] },
                ],
                type: 'linear-gradient',
                direction: 'to right',
            },
        ])
        expect(getStylesFromId('arbitrary-stops').experimental_backgroundImage).toEqual([
            {
                colorStops: [
                    { color: '#ff0000', positions: [20] },
                    { color: '#0000ff', positions: ['80%'] },
                ],
                type: 'linear-gradient',
                direction: '90deg',
            },
        ])
    })

    test('Color stop with two positions', () => {
        const { getStylesFromId } = renderUniwind(
            <View
                className="bg-[linear-gradient(90deg,var(--color-red-500)_10%_30%,var(--color-green-500))]"
                testID="two-positions"
            />,
        )

        expect(getStylesFromId('two-positions').experimental_backgroundImage).toEqual([
            {
                colorStops: [
                    { color: TW_RED_500, positions: ['10%', '30%'] },
                    { color: TW_GREEN_500 },
                ],
                type: 'linear-gradient',
                direction: '90deg',
            },
        ])
    })
})
