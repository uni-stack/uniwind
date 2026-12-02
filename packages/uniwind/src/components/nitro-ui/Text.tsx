import { Text as NitroText } from 'nitro-ui-renderer'
import type { ComponentProps } from 'react'
import { usePressGesture } from './usePressGesture'
import { mergeProps, useStyle } from './useStyle'

export const Text = (props: ComponentProps<typeof NitroText>) => {
    const { className, ...componentProps } = props
    const press = usePressGesture(className, props.gestureRecognizers)
    const { layout, style, text } = useStyle(className, props, { isPressed: press.isPressed })

    return (
        <NitroText
            {...text}
            {...componentProps}
            layout={mergeProps(layout, props.layout)}
            style={mergeProps(style, props.style)}
            gestureRecognizers={press.gestureRecognizers}
        />
    )
}
