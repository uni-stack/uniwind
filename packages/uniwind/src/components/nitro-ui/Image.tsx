import { Image as NitroImage } from 'nitro-ui-renderer'
import type { ComponentProps } from 'react'
import { usePressGesture } from './usePressGesture'
import { useMergedProps, useStyle } from './useStyle'

export const Image = (props: ComponentProps<typeof NitroImage>) => {
    const { className, ...componentProps } = props
    const press = usePressGesture(className, props.gestureRecognizers)
    const { layout, sharedStyle: style, props: imageProps } = useStyle(className, props, { isPressed: press.isPressed }, 'Image')

    return (
        <NitroImage
            {...imageProps}
            {...componentProps}
            layout={useMergedProps(layout, props.layout)}
            style={useMergedProps(style, props.style)}
            gestureRecognizers={press.gestureRecognizers}
        />
    )
}
