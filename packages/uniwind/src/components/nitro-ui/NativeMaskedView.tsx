import { NativeMaskedView as NitroNativeMaskedView } from 'nitro-ui-renderer'
import type { ComponentProps } from 'react'
import { usePressGesture } from './usePressGesture'
import { useMergedProps, useStyle } from './useStyle'

export const NativeMaskedView = (props: ComponentProps<typeof NitroNativeMaskedView>) => {
    const { className, ...componentProps } = props
    const press = usePressGesture(className, props.gestureRecognizers)
    const { layout, sharedStyle: style } = useStyle(className, props, { isPressed: press.isPressed }, 'NativeMaskedView')

    return (
        <NitroNativeMaskedView
            {...componentProps}
            layout={useMergedProps(layout, props.layout)}
            style={useMergedProps(style, props.style)}
            gestureRecognizers={press.gestureRecognizers}
        />
    )
}
