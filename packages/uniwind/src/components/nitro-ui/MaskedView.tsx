import { MaskedView as NitroMaskedView } from 'nitro-ui-renderer'
import type { ComponentProps } from 'react'
import { usePressGesture } from './usePressGesture'
import { useMergedProps, useStyle } from './useStyle'

export const MaskedView = (props: ComponentProps<typeof NitroMaskedView>) => {
    const { className, ...componentProps } = props
    const press = usePressGesture(className, props.gestureRecognizers)
    const { layout, sharedStyle: style } = useStyle(className, props, { isPressed: press.isPressed }, 'MaskedView')

    return (
        <NitroMaskedView
            {...componentProps}
            layout={useMergedProps(layout, props.layout)}
            style={useMergedProps(style, props.style)}
            gestureRecognizers={press.gestureRecognizers}
        />
    )
}
