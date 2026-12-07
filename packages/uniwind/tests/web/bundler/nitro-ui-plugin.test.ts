import fs from 'node:fs'
import path from 'node:path'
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
})
