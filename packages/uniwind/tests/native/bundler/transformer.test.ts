import fs, { mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, relative } from 'node:path'
import { runInNewContext } from 'node:vm'
import { isImportedStylesheet, transform } from '../../../src/bundler/adapters/metro/transformer'
import { UniwindBundlerConfig } from '../../../src/bundler/config'
import { compileTailwind } from '../../../src/bundler/css-compiler/compileTailwind'

jest.mock('metro-transform-worker', () => ({
    transform: jest.fn(async (_config: unknown, _projectRoot: string, _filePath: string, data: Buffer) => data.toString()),
}))

let root = ''

beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'uniwind-transformer-'))
})

afterEach(() => {
    rmSync(root, { recursive: true, force: true })
})

const writeFiles = (files: Record<string, string>) => {
    Object.entries(files).forEach(([file, content]) => {
        mkdirSync(dirname(join(root, file)), { recursive: true })
        writeFileSync(join(root, file), content)
    })
}

// The stylesheets Tailwind reports while compiling the entry, as the transformer receives them.
const compileDependencies = async (cssEntryFile: string) => {
    const dependencies: Array<string> = []
    const bundlerConfig = UniwindBundlerConfig.fromMetroConfig({ cssEntryFile: relative(process.cwd(), join(root, cssEntryFile)) }, 'ios')

    await compileTailwind(bundlerConfig, dependency => dependencies.push(dependency))

    return dependencies
}

test.each([
    ['its real path', () => join(realpathSync(root), 'packages', 'uniwind', 'uniwind.css')],
    ['the linked path', () => join(root, 'app', 'node_modules', 'uniwind', 'uniwind.css')],
])('skips the generated artifact of a linked uniwind, given %s', async (_, artifactPath) => {
    // A workspace package or `npm link`: node_modules/uniwind links to a directory outside node_modules.
    writeFiles({
        'packages/uniwind/package.json': JSON.stringify({ name: 'uniwind', style: './uniwind.css' }),
        'packages/uniwind/uniwind.css': '@theme { --color-artifact: #000000; }',
        'packages/brand/package.json': JSON.stringify({ name: 'brand', style: './brand.css' }),
        'packages/brand/brand.css': '@theme { --color-brand: #111111; }',
        'app/node_modules/theme/package.json': JSON.stringify({ name: 'theme', style: './theme.css' }),
        'app/node_modules/theme/theme.css': '@theme { --color-theme: #222222; }',
        'app/global.css': ['@import "uniwind";', '@import "brand";', '@import "theme";', '@import "./tokens.css";'].join('\n'),
        'app/tokens.css': '@theme { --color-token: #333333; }',
    })
    symlinkSync(join(root, 'packages', 'uniwind'), join(root, 'app', 'node_modules', 'uniwind'), 'dir')
    symlinkSync(join(root, 'packages', 'brand'), join(root, 'app', 'node_modules', 'brand'), 'dir')

    const realRoot = realpathSync(root)
    const dependencies = await compileDependencies('app/global.css')

    // Tailwind reports linked stylesheets by their real paths, outside node_modules.
    expect(dependencies).toContain(join(realRoot, 'packages', 'uniwind', 'uniwind.css'))
    expect(dependencies.filter(dependency => isImportedStylesheet(dependency, artifactPath())).sort()).toEqual([
        join(realRoot, 'app', 'tokens.css'),
        join(realRoot, 'packages', 'brand', 'brand.css'),
    ])
})

test.each([
    ['POSIX', '/', 'node_modules/uniwind/dist/module/components/web/metro-injected.js'],
    ['Windows', '\\', 'node_modules\\uniwind\\dist\\module\\components\\web\\metro-injected.js'],
])('injects extra themes into metro-injected.js on %s', async (_, sep, filePath) => {
    let transform: typeof import('../../../src/bundler/adapters/metro/transformer').transform

    jest.isolateModules(() => {
        jest.doMock('path', () => ({ ...jest.requireActual('path'), sep }))
        transform = require('../../../src/bundler/adapters/metro/transformer').transform
    })

    const config = { uniwind: { cssEntryFile: './global.css', extraThemes: ['warm'] } } as unknown as Parameters<typeof transform>[0]
    const options = { type: 'module', platform: 'web' } as Parameters<typeof transform>[4]

    const output = await transform!(config, process.cwd(), filePath, Buffer.from(''), options)

    expect(output).toContain('Uniwind.__reinit(() => ({}), ')
    expect(output).toContain('warm')
})

test.each(['ios', 'android', 'web'])('the %s CSS entry self-accepts only for native development', async platform => {
    writeFiles({
        'global.css': '@import "./tokens.css";\n.example { color: red; }',
        'tokens.css': '@theme { --color-token: #333333; }',
    })
    const realpath = fs.realpathSync
    const artifact = join(process.cwd(), 'src/bundler/uniwind.css')
    const realpathSpy = jest.spyOn(fs, 'realpathSync').mockImplementation(
        ((path: Parameters<typeof realpath>[0]) => String(path) === artifact ? artifact : realpath(path)) as typeof realpath,
    )
    const generateArtifacts = jest.spyOn(UniwindBundlerConfig.prototype, 'generateArtifacts').mockResolvedValue(undefined)
    const worker = require('metro-transform-worker') as { transform: jest.Mock }
    worker.transform.mockImplementation(async (_config: unknown, _projectRoot: string, _filePath: string, data: Buffer) => ({
        source: data.toString(),
        output: [{ data: {} }],
    }))
    const config = { uniwind: { cssEntryFile: relative(process.cwd(), join(root, 'global.css')) } } as Parameters<typeof transform>[0]
    const run = async (dev: boolean) => {
        const options = { type: 'module', platform, dev } as Parameters<typeof transform>[4]
        return transform(config, root, 'global.css', Buffer.from(''), options) as Promise<{ source: string }>
    }

    try {
        const dev = await run(true)
        const production = await run(false)
        if (platform === 'web') {
            expect(dev.source).toBe(production.source)
            expect(dev.source).not.toContain('module.hot.accept()')
        } else {
            expect(dev.source).toContain('require("./tokens.css");')
            expect(dev.source).toContain('Uniwind.__reinit(')
            expect(dev.source).toContain('if (typeof module !== \'undefined\' && module.hot) { module.hot.accept(); }')
            const accept = jest.fn()
            const reinit = jest.fn()
            const context = { module: { hot: { accept } }, require: (id: string) => id === 'uniwind' ? { Uniwind: { __reinit: reinit } } : {} }
            runInNewContext(`(function () { ${dev.source} })()`, context)
            runInNewContext(`(function () { ${dev.source} })()`, context)
            expect(accept).toHaveBeenCalledTimes(2)
            expect(reinit).toHaveBeenCalledTimes(2)
            expect(production.source).toContain('Uniwind.__reinit(')
            expect(production.source).not.toContain('module.hot.accept()')
            expect(production.source).not.toContain('require("./tokens.css");')
        }
    } finally {
        generateArtifacts.mockRestore()
        realpathSpy.mockRestore()
        worker.transform.mockImplementation(async (_config: unknown, _projectRoot: string, _filePath: string, data: Buffer) => data.toString())
    }
})
