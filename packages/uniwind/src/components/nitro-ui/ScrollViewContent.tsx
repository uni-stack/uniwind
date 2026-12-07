import { ScrollViewContent as NitroScrollViewContent } from 'nitro-ui-renderer'
import type { ComponentProps } from 'react'
import { usePressGesture } from './usePressGesture'
import { useMergedProps, useStyle } from './useStyle'

export const ScrollViewContent = (props: ComponentProps<typeof NitroScrollViewContent>) => {
    const { className, ...componentProps } = props
    const press = usePressGesture(className, props.gestureRecognizers)
    const { layout, sharedStyle: style } = useStyle(className, props, { isPressed: press.isPressed }, 'ScrollViewContent')

    return (
        <NitroScrollViewContent
            {...componentProps}
            layout={useMergedProps(layout, props.layout)}
            style={useMergedProps(style, props.style)}
            gestureRecognizers={press.gestureRecognizers}
        />
    )
}
