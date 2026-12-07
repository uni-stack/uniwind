import { Text as NitroText } from 'nitro-ui-renderer'
import type { ComponentProps } from 'react'
import { usePressGesture } from './usePressGesture'
import { useMergedProps, useStyle } from './useStyle'

export const Text = (props: ComponentProps<typeof NitroText>) => {
    const { className, ...componentProps } = props
    const press = usePressGesture(className, props.gestureRecognizers)
    const { layout, sharedStyle: style, props: textProps } = useStyle(className, props, { isPressed: press.isPressed }, 'Text')

    return (
        <NitroText
            {...textProps}
            {...componentProps}
            layout={useMergedProps(layout, props.layout)}
            style={useMergedProps(style, props.style)}
            gestureRecognizers={press.gestureRecognizers}
        />
    )
}
