import { View as NitroView } from 'nitro-ui-renderer'
import type { ComponentProps } from 'react'
import { usePressGesture } from './usePressGesture'
import { mergeProps, useStyle } from './useStyle'

export const View = (props: ComponentProps<typeof NitroView>) => {
    const { className, ...componentProps } = props
    const press = usePressGesture(className, props.gestureRecognizers)
    const { layout, style, container } = useStyle(className, props, { isPressed: press.isPressed })

    return (
        <NitroView
            {...componentProps}
            layout={mergeProps(layout, props.layout)}
            style={mergeProps({ ...style, ...container }, props.style)}
            gestureRecognizers={press.gestureRecognizers}
        />
    )
}
