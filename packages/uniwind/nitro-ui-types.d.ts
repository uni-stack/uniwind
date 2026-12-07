/// <reference path="./nitro-ui-css.d.ts" />
import 'nitro-ui-renderer'

declare module 'uniwind' {
    // useResolveClassNames returns NitroUI prop names, untyped while NitroUI support is alpha
    interface UniwindStyle {
        [property: string]: unknown
    }
}

declare module 'nitro-ui-renderer' {
    interface ViewPropsExtension {
        className?: string
    }
}
