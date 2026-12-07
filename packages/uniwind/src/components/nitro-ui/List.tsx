import { List as NitroList, type ListProps } from 'nitro-ui-renderer'
import { usePressGesture } from './usePressGesture'
import { useMergedProps, useStyle } from './useStyle'

export const List = <Types,>(props: ListProps<Types>) => {
    const { className, ...componentProps } = props
    const press = usePressGesture(className, props.gestureRecognizers)
    const { layout, sharedStyle: style } = useStyle(className, props, { isPressed: press.isPressed }, 'List')

    return (
        <NitroList
            {...componentProps}
            layout={useMergedProps(layout, props.layout)}
            style={useMergedProps(style, props.style)}
            gestureRecognizers={press.gestureRecognizers}
        />
    )
}
