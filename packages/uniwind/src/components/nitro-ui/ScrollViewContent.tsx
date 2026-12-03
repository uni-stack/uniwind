import { ScrollViewContent as NitroScrollViewContent } from 'nitro-ui-renderer'
import type { ComponentProps } from 'react'
import { usePressGesture } from './usePressGesture'
import { mergeProps, useStyle } from './useStyle'

export const ScrollViewContent = (props: ComponentProps<typeof NitroScrollViewContent>) => {
    const { className, ...componentProps } = props
    const press = usePressGesture(className, props.gestureRecognizers)
    const { layout, style } = useStyle(className, props, { isPressed: press.isPressed })

    return (
        <NitroScrollViewContent
            {...componentProps}
            layout={mergeProps(layout, props.layout)}
            style={mergeProps(style, props.style)}
            gestureRecognizers={press.gestureRecognizers}
        />
    )
}
