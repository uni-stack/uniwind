import fs from 'node:fs'
import { describe, expect, test } from 'vitest'
import * as uniwind from '../../../src'

describe('NitroUI app without the Uniwind plugin', () => {
    test('can import every public name of the package', () => {
        const source = fs.readFileSync('src/platforms/nitro-ui/missing-plugin.ts', 'utf-8')
        const names = [...source.matchAll(/^export const (\w+)/gm)].map(([, name]) => name)

        expect(names.sort()).toEqual(Object.keys(uniwind).sort())
    })

    test('fails at startup naming the plugin', async () => {
        await expect(import('../../../src/platforms/nitro-ui/missing-plugin')).rejects.toThrow(`add 'uniwind/nitro-ui' to bundler.plugins`)
    })
})
