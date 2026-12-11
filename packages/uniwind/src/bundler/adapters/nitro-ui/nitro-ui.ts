import { UniwindBundlerConfig } from '@/bundler/config'
import { compileCSS } from '@/bundler/css-compiler'
import type { UniwindMetroConfig } from '@/bundler/types'
import { Platform } from '@/common/consts'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import type { RolldownMagicString } from 'rolldown'
import { compileModule } from './compile'

type NitroUIBundlerContext = {
    root: string
    platform: 'ios' | 'android' | undefined
}

type PluginContext = {
    addWatchFile: (id: string) => void
    parse: (code: string, options: { lang: 'js' | 'jsx' | 'ts' | 'tsx'; preserveParens?: boolean }) => any
    resolve: (source: string, importer: string, options: { skipSelf: boolean }) => Promise<unknown>
}

const dirname = typeof __dirname !== 'undefined' ? __dirname : import.meta.dirname
// Built to dist/nitro-ui, while NitroUI apps bundle Uniwind from its published source.
// Bundlers report real paths, so a linked package is matched by its real location.
const sourceDirectory = fs.realpathSync(path.resolve(dirname, '../../src'))
const cssArtifactPath = path.resolve(dirname, '../../uniwind.css')
const entryModuleId = '\0uniwind-nitro-ui-entry'
const compiledRuntime = () => path.join(sourceDirectory, 'components/nitro-ui/compiled.ts')
const jsxModule = /\.[jt]sx$/
const platformExtensions = ['.nitro.ts', '.nitro.tsx', '.native.ts', '.native.tsx']

// NitroUI runs on iOS and Android, so Uniwind's own imports prefer .nitro files, then .native files as on Metro.
const resolvePlatformFile = (source: string, importer: string) => {
    const base = path.resolve(path.dirname(importer), source)

    return platformExtensions.map(extension => `${base}${extension}`).find(file => fs.existsSync(file)) ?? null
}

// Components are compiled with Rolldown's native MagicString, and Rolldown builds their source maps from it.
// Uniwind doesn't depend on Rolldown: it takes the copy NitroUI bundles with, through the app's NitroUI CLI,
// because Rolldown only accepts MagicStrings of its own.
const loadMagicString = async (root: string) => {
    const resolve = (directory: string, specifier: string) => createRequire(path.join(directory, 'package.json')).resolve(specifier)

    try {
        const cli = path.dirname(resolve(root, 'nitro-ui-cli/package.json'))
        const bundler = path.dirname(resolve(cli, 'nitro-ui-bundler/package.json'))
        const rolldown = await import(pathToFileURL(resolve(bundler, 'rolldown')).href) as { RolldownMagicString: typeof RolldownMagicString }

        return rolldown.RolldownMagicString
    } catch (error) {
        throw new Error(`Uniwind: couldn't find the Rolldown NitroUI bundles with, through nitro-ui-cli in ${root}`, { cause: error })
    }
}

// The bundler config resolves files against the working directory, while app.json paths are relative to the app root.
const fromAppRoot = (root: string, file: string) => path.relative(process.cwd(), path.resolve(root, file))

// Default export of a NitroUI bundler plugin module, listed with its options under `bundler.plugins` in the app's app.json.
export default function uniwind(context: NitroUIBundlerContext, config: UniwindMetroConfig | undefined) {
    let magicString: ReturnType<typeof loadMagicString> | undefined
    const appConfig = config === undefined ? undefined : {
        ...config,
        cssEntryFile: fromAppRoot(context.root, config.cssEntryFile),
        // NitroUI's starter type-checks only src, so the types go next to the CSS entry unless the app says otherwise
        dtsFile: fromAppRoot(context.root, config.dtsFile ?? path.join(path.dirname(config.cssEntryFile), 'uniwind-types.d.ts')),
    }
    // ios: and android: variants are resolved when the styles are compiled. A build without a platform runs on both,
    // so it compiles the styles for each and picks them at runtime.
    const platformConfigs = context.platform === undefined
        ? [Platform.iOS, Platform.Android].map(platform => UniwindBundlerConfig.fromNitroUIConfig(appConfig, platform))
        : [UniwindBundlerConfig.fromNitroUIConfig(appConfig, context.platform === 'ios' ? Platform.iOS : Platform.Android)]
    const bundlerConfig = platformConfigs[0]!

    return {
        name: 'uniwind',
        resolveId(this: PluginContext, source: string, importer: string | undefined) {
            if (source === 'uniwind') {
                return entryModuleId
            }

            // culori/fn registers no color spaces, so only the CSS ones Uniwind registers are bundled (core/colorModes.ts)
            if (source === 'culori' && importer?.startsWith(sourceDirectory)) {
                return this.resolve('culori/fn', importer, { skipSelf: true })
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
        // `<View className>` and `<Text className>` in the app's components become NitroUI views (see compile.ts)
        async transform(this: PluginContext, code: string, id: string) {
            if (
                !jsxModule.test(id) || id.includes(`${path.sep}node_modules${path.sep}`) || id.startsWith(sourceDirectory)
                || !code.includes('nitro-ui-renderer')
            ) {
                return null
            }

            // with parentheses, so `() => (<View />)` gets its block around them
            const program = this.parse(code, { lang: id.endsWith('.tsx') ? 'tsx' : 'jsx', preserveParens: true })

            const MagicStringClass = await (magicString ??= loadMagicString(context.root))
            const output = compileModule(code, program, compiledRuntime(), source => new MagicStringClass(source))

            return output === undefined ? null : { code: output }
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
            const virtualCodes = await Promise.all(platformConfigs.map(platformConfig => compileCSS(platformConfig, watch, watch)))
            const fingerprint = createHash('sha256')

            virtualCodes.forEach(virtualCode => fingerprint.update(virtualCode).update('\0'))

            const stylesFingerprint = fingerprint.update(bundlerConfig.stringifiedThemes).digest('hex')
            const [iosCode, androidCode] = virtualCodes
            const stylesheet = androidCode === undefined
                ? `rt => ${iosCode}`
                : `Platform.OS === 'android' ? rt => ${androidCode} : rt => ${iosCode}`

            return {
                code: [
                    `import { Uniwind } from 'uniwind'`,
                    ...androidCode === undefined ? [] : [`import { Platform } from 'nitro-ui-core'`],
                    `Uniwind.__reinit(${stylesheet}, ${bundlerConfig.stringifiedThemes}, '${stylesFingerprint}')`,
                ].join('\n'),
                moduleType: 'js',
            }
        },
    }
}
