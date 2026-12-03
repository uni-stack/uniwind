import { Image as NitroImage } from 'nitro-ui-renderer'
import type { ComponentProps } from 'react'
import { usePressGesture } from './usePressGesture'
import { mergeProps, useStyle } from './useStyle'

export const Image = (props: ComponentProps<typeof NitroImage>) => {
    const { className, ...componentProps } = props
    const press = usePressGesture(className, props.gestureRecognizers)
    const { layout, style, image: { tintColor, ...imageProps } } = useStyle(className, props, { isPressed: press.isPressed })

    return (
        <NitroImage
            {...imageProps}
            {...componentProps}
            layout={mergeProps(layout, props.layout)}
            style={mergeProps(tintColor === undefined ? style : { ...style, tintColor }, props.style)}
            gestureRecognizers={press.gestureRecognizers}
        />
    )
}
