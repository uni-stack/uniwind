import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import type { RolldownMagicString } from 'rolldown'
import { parseAst } from 'rolldown/parseAst'
import { describe, expect, test, vi } from 'vitest'
import { UniwindBundlerConfig } from '../../../src/bundler/config'

// The plugin finds Uniwind's source next to its built output, which doesn't exist when it runs from source
vi.mock('node:fs', async importOriginal => {
    const actual = await importOriginal<typeof fs>()
    const realpathSync = (file: string) => {
        try {
            return actual.realpathSync(file)
        } catch {
            return file
        }
    }

    return { ...actual, realpathSync, default: { ...actual, realpathSync } }
})

type TransformHook = (this: { parse: typeof parseAst }, code: string, id: string) => Promise<{ code: RolldownMagicString } | null>
type LoadHook = (this: { addWatchFile: (file: string) => void }, id: string) => Promise<{ code: string } | null>

const loadStyles = async (platform: 'ios' | 'android' | undefined) => {
    const { default: uniwind } = await import('../../../src/bundler/adapters/nitro-ui/nitro-ui')
    const plugin = uniwind({ root: process.cwd(), platform }, { cssEntryFile: './tests/test.css' })
    const load = plugin.load as unknown as LoadHook
    const result = await load.call({ addWatchFile: () => {} }, path.resolve('tests/test.css'))

    return result?.code ?? ''
}

describe('NitroUI plugin', () => {
    vi.spyOn(UniwindBundlerConfig.prototype, 'generateArtifacts').mockResolvedValue(undefined)

    test('compiles the styles of the platform it builds for', async () => {
        const code = await loadStyles('ios')

        expect(code).toMatch(/^import \{ Uniwind \} from 'uniwind'\nUniwind\.__reinit\(rt => /)
        expect(code).not.toContain('nitro-ui-core')
    })

    test('compiles the styles for both platforms when it builds without one', async () => {
        const [code, ios, android] = await Promise.all([loadStyles(undefined), loadStyles('ios'), loadStyles('android')])
        const stylesheet = (platformCode: string) => platformCode.slice(platformCode.indexOf('rt => '), platformCode.lastIndexOf(', ['))

        expect(code).toContain(`import { Platform } from 'nitro-ui-core'`)
        expect(code).toContain(`Uniwind.__reinit(Platform.OS === 'android' ? ${stylesheet(android)} : ${stylesheet(ios)}, [`)
        expect(stylesheet(android)).not.toBe(stylesheet(ios))
    }, 60_000)

    test('writes the types next to the CSS entry unless the app names a file', async () => {
        const { default: uniwind } = await import('../../../src/bundler/adapters/nitro-ui/nitro-ui')
        const fromNitroUIConfig = vi.spyOn(UniwindBundlerConfig, 'fromNitroUIConfig')
        const root = path.resolve('apps/app')

        uniwind({ root, platform: 'ios' }, { cssEntryFile: './src/global.css' })
        uniwind({ root, platform: 'ios' }, { cssEntryFile: './src/global.css', dtsFile: './types/uniwind.d.ts' })

        expect(fromNitroUIConfig.mock.calls.map(([config]) => config?.dtsFile)).toEqual([
            path.join('apps', 'app', 'src', 'uniwind-types.d.ts'),
            path.join('apps', 'app', 'types', 'uniwind.d.ts'),
        ])
        fromNitroUIConfig.mockRestore()
    })

    test('compiles components with the MagicString of the Rolldown NitroUI bundles with', async () => {
        const { default: uniwind } = await import('../../../src/bundler/adapters/nitro-ui/nitro-ui')
        const appRoot = path.resolve('../../apps/nitro-ui')
        const plugin = uniwind({ root: appRoot, platform: 'ios' }, { cssEntryFile: './src/global.css' })
        const transform = plugin.transform as unknown as TransformHook
        const code = `import { View } from 'nitro-ui-renderer'\nexport const Box = () => <View className="p-4" />`
        const result = await transform.call({ parse: parseAst }, code, path.join(appRoot, 'src/Box.tsx'))

        expect(result?.code.isRolldownMagicString).toBe(true)
        expect(result?.code.toString()).toContain('__uniwindFrame("View", "p-4", __uniwindScope)')
    })

    test('names the NitroUI CLI when it cannot find Rolldown', async () => {
        const { default: uniwind } = await import('../../../src/bundler/adapters/nitro-ui/nitro-ui')
        const root = fs.mkdtempSync(path.join(os.tmpdir(), 'uniwind-'))
        const plugin = uniwind({ root, platform: 'ios' }, { cssEntryFile: './tests/test.css' })
        const transform = plugin.transform as unknown as TransformHook
        const code = `import { View } from 'nitro-ui-renderer'\nexport const Box = () => <View className="p-4" />`

        await expect(transform.call({ parse: parseAst }, code, path.join(root, 'Box.tsx'))).rejects.toThrow('through nitro-ui-cli')
    })
})
