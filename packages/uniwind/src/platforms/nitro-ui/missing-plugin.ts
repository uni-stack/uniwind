// NitroUI resolves the `nitro-ui` export condition. With the Uniwind plugin installed, `uniwind` never reaches this
// module, so getting here means the plugin is missing from the app's bundler config. The public names are exported so
// that imports of them still build and the app starts with this error instead of a missing export.
const missingPlugin = (): never => {
    throw new Error(
        'Uniwind: add \'uniwind/nitro-ui\' to bundler.plugins in your app.json, NitroUI apps need the Uniwind bundler plugin',
    )
}

export const Uniwind: never = missingPlugin()
export const LayoutDirection: never = Uniwind
export const ScopedTheme: never = Uniwind
export const ScopedVariables: never = Uniwind
export const withUniwind: never = Uniwind
export const useCSSVariable: never = Uniwind
export const useResolveClassNames: never = Uniwind
export const useUniwind: never = Uniwind
