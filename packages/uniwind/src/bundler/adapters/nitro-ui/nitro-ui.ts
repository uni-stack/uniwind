import { UniwindBundlerConfig } from '@/bundler/config'
import { compileCSS } from '@/bundler/css-compiler'
import type { UniwindMetroConfig } from '@/bundler/types'
import { Platform } from '@/common/consts'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

type NitroUIBundlerContext = {
    root: string
    platform: 'ios' | 'android' | undefined
}

type PluginContext = {
    addWatchFile: (id: string) => void
}

const dirname = typeof __dirname !== 'undefined' ? __dirname : import.meta.dirname
// Built to dist/nitro-ui, while NitroUI apps bundle Uniwind from its published source.
// Bundlers report real paths, so a linked package is matched by its real location.
const sourceDirectory = fs.realpathSync(path.resolve(dirname, '../../src'))
const cssArtifactPath = path.resolve(dirname, '../../uniwind.css')
const entryModuleId = '\0uniwind-nitro-ui-entry'
const platformExtensions = ['.nitro.ts', '.nitro.tsx', '.native.ts', '.native.tsx']

// NitroUI runs on iOS and Android, so Uniwind's own imports prefer .nitro files, then .native files as on Metro.
const resolvePlatformFile = (source: string, importer: string) => {
    const base = path.resolve(path.dirname(importer), source)

    return platformExtensions.map(extension => `${base}${extension}`).find(file => fs.existsSync(file)) ?? null
}

const toPlatform = (platform: NitroUIBundlerContext['platform']) => {
    switch (platform) {
        case 'ios':
            return Platform.iOS
        case 'android':
            return Platform.Android
        default:
            return Platform.Native
    }
}

// The bundler config resolves files against the working directory, while app.json paths are relative to the app root.
const fromAppRoot = (root: string, file: string) => path.relative(process.cwd(), path.resolve(root, file))

// Default export of a NitroUI bundler plugin module, listed with its options under `bundler.plugins` in the app's app.json.
export default function uniwind(context: NitroUIBundlerContext, config: UniwindMetroConfig | undefined) {
    const bundlerConfig = UniwindBundlerConfig.fromNitroUIConfig(
        config === undefined ? undefined : {
            ...config,
            cssEntryFile: fromAppRoot(context.root, config.cssEntryFile),
            dtsFile: fromAppRoot(context.root, config.dtsFile ?? 'uniwind-types.d.ts'),
        },
        toPlatform(context.platform),
    )

    return {
        name: 'uniwind',
        resolveId: (source: string, importer: string | undefined) => {
            if (source === 'uniwind') {
                return entryModuleId
            }

            // Code outside Uniwind gets components that accept className, as Metro does for react-native
            if (source === 'nitro-ui-renderer' && importer !== undefined && !importer.startsWith(sourceDirectory)) {
                return path.join(sourceDirectory, 'components/nitro-ui/index.ts')
            }

            if (importer === undefined || !source.startsWith('.') || !importer.startsWith(sourceDirectory)) {
                return null
            }

            return resolvePlatformFile(source, importer)
        },
        async load(this: PluginContext, id: string) {
            // The package entry, after installing the NitroUI host
            if (id === entryModuleId) {
                const platform = JSON.stringify(path.join(sourceDirectory, 'platforms/nitro-ui/index.ts'))
                const entry = JSON.stringify(path.join(sourceDirectory, 'index.ts'))

                return `import ${platform}\nexport * from ${entry}\n`
            }

            if (!id.endsWith('.css') || fs.realpathSync(id) !== fs.realpathSync(bundlerConfig.cssPath)) {
                return null
            }

            // The CSS entry becomes a module that initializes the native styles, as on Metro.
            // It is rebuilt when an imported stylesheet or a file scanned for class names changes.
            await bundlerConfig.generateArtifacts(cssArtifactPath, 'uniwind/nitro-ui/types')
            const watch = (file: string) => this.addWatchFile(file)
            const virtualCode = await compileCSS(bundlerConfig, watch, watch)
            const stylesFingerprint = createHash('sha256')
                .update(virtualCode)
                .update('\0')
                .update(bundlerConfig.stringifiedThemes)
                .digest('hex')

            return {
                code: [
                    `import { Uniwind } from 'uniwind'`,
                    `Uniwind.__reinit(rt => ${virtualCode}, ${bundlerConfig.stringifiedThemes}, '${stylesFingerprint}')`,
                ].join('\n'),
                moduleType: 'js',
            }
        },
    }
}
