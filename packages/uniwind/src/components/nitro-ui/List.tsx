import { List as NitroList, type ListProps } from 'nitro-ui-renderer'
import { usePressGesture } from './usePressGesture'
import { mergeProps, useStyle } from './useStyle'

export const List = <Types,>(props: ListProps<Types>) => {
    const { className, ...componentProps } = props
    const press = usePressGesture(className, props.gestureRecognizers)
    const { layout, style } = useStyle(className, props, { isPressed: press.isPressed })

    return (
        <NitroList
            {...componentProps}
            layout={mergeProps(layout, props.layout)}
            style={mergeProps(style, props.style)}
            gestureRecognizers={press.gestureRecognizers}
        />
    )
}
