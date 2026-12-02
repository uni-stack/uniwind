type NitroUIBundlerPlugin = {
    name: string
    resolveId: (source: string, importer: string | undefined) => string | null
    load: (id: string) => string | null
}

// Listed under `bundler.plugins` in the app's app.json
export default function uniwind(): NitroUIBundlerPlugin
