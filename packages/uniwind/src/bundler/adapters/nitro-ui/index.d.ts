type UniwindConfig = {
    cssEntryFile: string
    extraThemes?: Array<string>
    dtsFile?: string
    polyfills?: {
        rem?: number
    }
}

type NitroUIBundlerContext = {
    root: string
    platform: 'ios' | 'android' | undefined
}

type NitroUIBundlerPlugin = {
    name: string
    resolveId: (source: string, importer: string | undefined) => string | null
    load: (id: string) => Promise<string | { code: string; moduleType: string } | null>
}

// Listed with its options under `bundler.plugins` in the app's app.json
export default function uniwind(context: NitroUIBundlerContext, config: UniwindConfig): NitroUIBundlerPlugin
