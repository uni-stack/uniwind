import { TextInput as NitroTextInput } from 'nitro-ui-renderer'
import type { ComponentProps } from 'react'
import { usePressGesture } from './usePressGesture'
import { mergeProps, useStyle } from './useStyle'

export const TextInput = (props: ComponentProps<typeof NitroTextInput>) => {
    const { className, ...componentProps } = props
    const press = usePressGesture(className, props.gestureRecognizers)
    const { layout, style } = useStyle(className, props, { isPressed: press.isPressed })

    return (
        <NitroTextInput
            {...componentProps}
            layout={mergeProps(layout, props.layout)}
            style={mergeProps(style, props.style)}
            gestureRecognizers={press.gestureRecognizers}
        />
    )
}
