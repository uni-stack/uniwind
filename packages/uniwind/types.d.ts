import {
    ImageStyle,
    ScrollViewProps as ScrollViewPropsBase,
    TextStyle,
    ViewStyle,
    VirtualizedListProps,
} from 'react-native'

type ReactNativeStyle = ViewStyle & TextStyle & ImageStyle

declare module 'uniwind' {
    interface UniwindStyle extends ReactNativeStyle {
        accentColor?: string
        fill?: string
        fontVariationSettings?: string
    }
}

declare module '@react-native/virtualized-lists' {
    export interface VirtualizedListWithoutRenderItemProps<ItemT> extends ScrollViewPropsBase {
        ListFooterComponentClassName?: string
        ListHeaderComponentClassName?: string
    }
}

declare module 'react-native' {
    interface FlatListProps<ItemT> extends VirtualizedListProps<ItemT> {
        columnWrapperClassName?: string
        contentContainerClassName?: string
        ListFooterComponentClassName?: string
        ListHeaderComponentClassName?: string
    }

    interface ImageBackgroundProps extends ImagePropsBase {
        imageClassName?: string
        tintColorClassName?: string
    }

    interface ImagePropsBase {
        className?: string
        tintColorClassName?: string
    }

    interface InputAccessoryViewProps {
        className?: string
    }

    interface KeyboardAvoidingViewProps extends ViewProps {
        contentContainerClassName?: string
    }

    interface ScrollViewProps extends ViewProps, ScrollViewPropsBase {
        contentContainerClassName?: string
        endFillColorClassName?: string
        /** Only applies to VirtualizedList; declared here for React Native's generated VirtualizedListProps. */
        ListFooterComponentClassName?: string
        /** Only applies to VirtualizedList; declared here for React Native's generated VirtualizedListProps. */
        ListHeaderComponentClassName?: string
    }

    interface SectionListProps<ItemT> extends VirtualizedListProps<ItemT> {
        contentContainerClassName?: string
        ListFooterComponentClassName?: string
        ListHeaderComponentClassName?: string
    }

    interface SwitchProps {
        className?: never
        ios_backgroundColorClassName?: string
        thumbColorClassName?: string
        trackColorOnClassName?: string
        trackColorOffClassName?: string
    }

    interface TextProps {
        className?: string
        selectionColorClassName?: string
    }

    interface TouchableWithoutFeedbackProps {
        className?: string
    }

    interface ViewProps {
        className?: string
    }

    interface PressableProps {
        className?: string
    }

    interface TextInputProps {
        className?: string
        cursorColorClassName?: string
        underlineColorAndroidClassName?: string
        placeholderTextColorClassName?: string
        selectionColorClassName?: string
        selectionHandleColorClassName?: string
    }

    interface RefreshControlProps {
        colorsClassName?: string
        progressBackgroundColorClassName?: string
        tintColorClassName?: string
        titleColorClassName?: string
    }

    interface TouchableHighlightProps {
        underlayColorClassName?: string
    }

    interface ActivityIndicatorProps {
        colorClassName?: string
    }

    interface ModalBaseProps {
        backdropColorClassName?: string
    }

    interface ButtonProps {
        colorClassName?: string
    }

    interface InputAccessoryViewProps {
        backgroundColorClassName?: string
    }
}
