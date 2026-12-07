import fs from 'node:fs'
import type nodeModule from 'node:module'
import path from 'node:path'
import { parseAst } from 'rolldown/parseAst'
import { describe, expect, test, vi } from 'vitest'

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

// magic-string 1.x is an ES module, so require() returns its namespace instead of the class
vi.mock('node:module', async importOriginal => {
    const actual = await importOriginal<typeof nodeModule>()
    const createRequire = (from: string) => {
        const require = actual.createRequire(from)

        return (id: string) => id === 'magic-string' ? { default: require(id) } : require(id)
    }

    return { ...actual, createRequire, default: { ...actual, createRequire } }
})

type TransformHook = (this: { parse: typeof parseAst }, code: string, id: string) => { code: string } | null

describe('NitroUI plugin with magic-string 1.x', () => {
    test('compiles components with the class from the module namespace', async () => {
        const { default: uniwind } = await import('../../../src/bundler/adapters/nitro-ui/nitro-ui')
        const plugin = uniwind({ root: process.cwd(), platform: 'ios' }, { cssEntryFile: './tests/test.css' })
        const transform = plugin.transform as unknown as TransformHook
        const code = `import { View } from 'nitro-ui-renderer'\nexport const Box = () => <View className="p-4" />`
        const result = transform.call({ parse: parseAst }, code, path.resolve('App.tsx'))

        expect(result?.code).toContain('__uniwindFrame("View", "p-4", __uniwindScope)')
    })
})
