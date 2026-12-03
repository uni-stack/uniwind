import type { ComponentProps } from 'react'
import type { StyleDependency } from '../common/consts'
import { isDefined } from '../common/utils'
import { useUniwindContext } from '../core/context'
import { Logger } from '../core/logger'
import { UniwindStore } from '../core/native'
import type { NitroStyles } from '../core/native/finalizeStyles.nitro'
import type { AnyObject, Component, OptionMapping, WithUniwind } from './types'
import { useDependencies } from './useDependencies'
import { classToColor, classToStyle, isClassProperty, isColorClassProperty, isStyleProperty } from './withUniwindUtils'

// On NitroUI the store keeps styles split into NitroUI's layout, style and component props. A component that takes
// NitroUI's props gets them that way: `className` fills `layout`, `style` and the props of its kind, without a
// gradient, which only NitroUI's View draws. Any other class prop fills its style prop with one flat object.

let warnedOnce = false

const getStyles = (className: string, props: AnyObject, uniwindContext: ReturnType<typeof useUniwindContext>) => {
    const { styles, dependencies } = UniwindStore.getStyles(className, props, undefined, uniwindContext)

    return { styles: styles as unknown as NitroStyles, dependencies }
}

const flatten = (styles: NitroStyles): AnyObject => ({ ...styles.layout, ...styles.sharedStyle, ...styles.props })

// `accent-*` is NitroUI's tintColor
const colorOf = (styles: NitroStyles) => (styles.style as AnyObject).tintColor

// Explicit values win over the class string
const merge = (fromClassName: AnyObject, explicit: AnyObject | undefined) =>
    explicit === undefined ? fromClassName : { ...fromClassName, ...explicit }

export const withUniwind: WithUniwind = <
    TComponent extends Component,
    TOptions extends Record<keyof ComponentProps<TComponent>, OptionMapping>,
>(
    Component: TComponent,
    options?: TOptions,
) => options
    ? withManualUniwind(Component, options)
    : withAutoUniwind(Component)

const withAutoUniwind = (Component: Component<AnyObject>) => (props: AnyObject) => {
    const uniwindContext = useUniwindContext()
    const generatedProps: AnyObject = {}
    const dependencies: Array<StyleDependency> = []

    for (const propName in props) {
        const propValue = props[propName]

        if (isColorClassProperty(propName)) {
            const colorProp = classToColor(propName)

            if (props[colorProp] !== undefined) {
                continue
            }

            const result = getStyles(propValue, props, uniwindContext)
            const color = colorOf(result.styles)

            if (__DEV__ && !warnedOnce && isDefined(propValue) && propValue.trim() !== '' && color === undefined) {
                warnedOnce = true
                Logger.warn(
                    `className '${propValue}' was provided to extract accentColor but no color was found. Make sure the className includes a color utility (e.g., 'accent-red-500', 'accent-blue-600'). See https://docs.uniwind.dev/class-names#the-accent-prefix`,
                )
            }

            dependencies.push(...result.dependencies)
            generatedProps[colorProp] = color

            continue
        }

        if (propName === 'className') {
            const result = getStyles(propValue, props, uniwindContext)

            dependencies.push(...result.dependencies)
            generatedProps.layout = merge(result.styles.layout, props.layout)
            generatedProps.style = merge(result.styles.sharedStyle, props.style)

            for (const key in result.styles.props) {
                if (props[key] === undefined) {
                    generatedProps[key] = (result.styles.props as AnyObject)[key]
                }
            }

            continue
        }

        if (isClassProperty(propName)) {
            const styleProp = classToStyle(propName)
            const result = getStyles(propValue, props, uniwindContext)

            dependencies.push(...result.dependencies)
            generatedProps[styleProp] = merge(flatten(result.styles), props[styleProp])
        }
    }

    useDependencies(dependencies)

    return (
        <Component
            {...props}
            {...generatedProps}
        />
    )
}

const withManualUniwind = (Component: Component<AnyObject>, options: Record<PropertyKey, OptionMapping>) => (props: AnyObject) => {
    const uniwindContext = useUniwindContext()
    const generatedProps: AnyObject = {}
    const dependencies: Array<StyleDependency> = []

    for (const [propName, option] of Object.entries(options)) {
        const className = props[option.fromClassName]

        if (className === undefined) {
            continue
        }

        const result = getStyles(className, props, uniwindContext)

        dependencies.push(...result.dependencies)

        if (option.styleProperty !== undefined) {
            // If the prop is already defined, we don't want to override it
            if (props[propName] !== undefined) {
                continue
            }

            const flat = flatten(result.styles)

            generatedProps[propName] = option.styleProperty === 'accentColor'
                ? colorOf(result.styles)
                : flat[option.styleProperty] ?? (option.styleProperty === 'backgroundColor' ? flat.background : undefined)

            continue
        }

        if (propName === 'layout') {
            generatedProps.layout = merge(result.styles.layout, props.layout)

            continue
        }

        generatedProps[propName] = isStyleProperty(propName)
            ? merge(propName === 'style' ? result.styles.sharedStyle : flatten(result.styles), props[propName])
            : flatten(result.styles)
    }

    useDependencies(dependencies)

    return (
        <Component
            {...props}
            {...generatedProps}
        />
    )
}
