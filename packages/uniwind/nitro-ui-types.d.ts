import 'nitro-ui-renderer'

declare module 'uniwind' {
    // Styles are resolved with React Native property names, which NitroUI has no types for
    interface UniwindStyle {
        [property: string]: unknown
    }
}

declare module 'nitro-ui-renderer' {
    interface ViewPropsExtension {
        className?: string
    }
}
