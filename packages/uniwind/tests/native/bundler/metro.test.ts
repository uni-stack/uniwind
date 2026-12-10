import type { CacheStore, MetroCache } from 'metro-cache'
import FileStore from 'metro-cache/private/stores/FileStore'
import type { MetroConfig } from 'metro-config'
import type { CustomResolutionContext, CustomResolver, Resolution } from 'metro-resolver'
import { existsSync, mkdtempSync, realpathSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { withUniwindConfig } from '../../../src/bundler/adapters/metro/metro'

const mockMetroResolve = jest.fn<Resolution, Parameters<CustomResolver>>()

jest.mock('node:module', () => ({
    ...jest.requireActual('node:module'),
    createRequire: () => () => ({ resolve: mockMetroResolve }),
}))

jest.mock('../../../src/bundler/adapters/metro/patches', () => ({
    ...jest.requireActual('../../../src/bundler/adapters/metro/patches'),
    patchMetroGraphToIncludeCssInLazyGraphs: () => {},
    patchMetroGraphToSupportUncachedModules: () => {},
}))

const projectRoot = join('/', 'workspace', 'apps', 'pro-app')
const internalRoot = dirname(realpathSync(require.resolve('uniwind/package.json')))
const internalEntry = join(internalRoot, 'src', 'index.ts')
const hoistedEntry = join('/', 'workspace', 'node_modules', 'uniwind', 'src', 'index.ts')

const resolveUniwind = (configuredResolver: CustomResolver) => {
    const config = withUniwindConfig({
        projectRoot,
        resolver: { resolveRequest: configuredResolver },
    } as MetroConfig, { cssEntryFile: './global.css' })
    const context = {
        originModulePath: join(projectRoot, 'src', 'App.tsx'),
        resolveRequest: configuredResolver,
    } as CustomResolutionContext

    return config.resolver!.resolveRequest!(context, 'uniwind', 'ios')
}

beforeEach(() => {
    mockMetroResolve.mockReset()
})

test('resolves uniwind again with metro-resolver when the configured resolver picks another copy', () => {
    mockMetroResolve.mockReturnValue({ type: 'sourceFile', filePath: internalEntry })
    const configuredResolver = jest.fn<Resolution, Parameters<CustomResolver>>(() => ({ type: 'sourceFile', filePath: hoistedEntry }))

    const resolution = resolveUniwind(configuredResolver)

    expect(configuredResolver).toHaveBeenCalledTimes(1)
    expect(mockMetroResolve).toHaveBeenCalledTimes(1)

    const [context, moduleName, platform] = mockMetroResolve.mock.calls[0]!

    expect(context.originModulePath).toBe(join(projectRoot, 'package.json'))
    expect(context.resolveRequest).toBe(mockMetroResolve)
    expect(moduleName).toBe('uniwind')
    expect(platform).toBe('ios')
    expect(resolution).toEqual({ type: 'sourceFile', filePath: internalEntry })
})

test('keeps the configured resolution when it points to this uniwind copy', () => {
    const configuredResolver = jest.fn<Resolution, Parameters<CustomResolver>>(() => ({ type: 'sourceFile', filePath: internalEntry }))

    const resolution = resolveUniwind(configuredResolver)

    expect(mockMetroResolve).not.toHaveBeenCalled()
    expect(configuredResolver.mock.calls[0]![0].originModulePath).toBe(join(projectRoot, 'package.json'))
    expect(resolution).toEqual({ type: 'sourceFile', filePath: internalEntry })
})

describe('culori', () => {
    const appCulori: Resolution = { type: 'sourceFile', filePath: join(projectRoot, 'node_modules', 'culori', 'src', 'index.js') }
    const resolveCulori = (originModulePath: string, platform: string) => {
        const configuredResolver = jest.fn<Resolution, Parameters<CustomResolver>>(() => appCulori)
        const config = withUniwindConfig({
            projectRoot,
            resolver: { resolveRequest: configuredResolver },
        } as MetroConfig, { cssEntryFile: './global.css' })
        const context = { originModulePath, resolveRequest: configuredResolver } as CustomResolutionContext

        return config.resolver!.resolveRequest!(context, 'culori', platform)
    }

    test.each(['ios', 'web'])('resolves the uniwind runtime import to the entry without color spaces on %s', platform => {
        const culoriEntry = join(dirname(realpathSync(require.resolve('culori/package.json'))), 'src', 'index-fn.js')

        expect(resolveCulori(join(internalRoot, 'src', 'core', 'colorModes.ts'), platform)).toEqual({
            type: 'sourceFile',
            filePath: culoriEntry,
        })
    })

    test('leaves app culori imports to the configured resolver', () => {
        expect(resolveCulori(join(projectRoot, 'src', 'App.tsx'), 'ios')).toEqual(appCulori)
    })
})

describe('cache stores', () => {
    const cssEntryValue = { output: [{ data: { css: { skipCache: true } } }] }
    const moduleValue = { output: [{ data: { code: 'module' } }] }
    let root: string

    beforeEach(() => {
        root = mkdtempSync(join(tmpdir(), 'uniwind-cache-stores-'))
    })

    afterEach(() => {
        rmSync(root, { recursive: true, force: true })
    })

    const withCacheStores = (cacheStores: MetroConfig['cacheStores']) =>
        withUniwindConfig({ projectRoot, cacheStores } as MetroConfig, { cssEntryFile: './global.css' }).cacheStores

    test('keeps configured stores and skips uncached modules on set', async () => {
        const store = new FileStore<any>({ root })
        const [cacheStore] = withCacheStores([store]) as Array<FileStore<any>>
        const moduleKey = Buffer.from('module')
        const cssEntryKey = Buffer.from('css-entry')

        await cacheStore!.set(moduleKey, moduleValue)
        await cacheStore!.set(cssEntryKey, cssEntryValue)

        expect(cacheStore).toBeInstanceOf(FileStore)
        expect(cacheStore!.constructor).toBe(FileStore)
        await expect(cacheStore!.get(moduleKey)).resolves.toEqual(moduleValue)
        await expect(store.get(cssEntryKey)).resolves.toBeNull()

        cacheStore!.clear()

        await expect(store.get(moduleKey)).resolves.toBeNull()
    })

    test('keeps function cache stores', async () => {
        const store = { get: jest.fn(), set: jest.fn(), clear: jest.fn() }
        const metroCache = {} as MetroCache
        const cacheStores = jest.fn(() => [store])
        const resolved = withCacheStores(cacheStores)

        expect(typeof resolved).toBe('function')

        const [cacheStore] = (resolved as (metroCache: MetroCache) => Array<typeof store>)(metroCache)

        await cacheStore!.set(Buffer.from('css-entry'), cssEntryValue)
        await cacheStore!.set(Buffer.from('module'), moduleValue)

        expect(cacheStores).toHaveBeenCalledWith(metroCache)
        expect(store.set).toHaveBeenCalledTimes(1)
        expect(store.set).toHaveBeenCalledWith(Buffer.from('module'), moduleValue)
    })

    test('keeps frozen cache stores', async () => {
        const store = Object.freeze({ get: jest.fn<Promise<any>, [Buffer]>(async () => moduleValue), set: jest.fn(), clear: jest.fn() })
        const [cacheStore] = withCacheStores([store]) as Array<CacheStore<any>>

        await expect(cacheStore!.get(Buffer.from('module'))).resolves.toEqual(moduleValue)
        await cacheStore!.set(Buffer.from('css-entry'), cssEntryValue)
        await cacheStore!.set(Buffer.from('module'), moduleValue)
        cacheStore!.clear()

        expect(store.set).toHaveBeenCalledTimes(1)
        expect(store.set).toHaveBeenCalledWith(Buffer.from('module'), moduleValue)
        expect(store.clear).toHaveBeenCalledTimes(1)
    })

    test('keeps an empty store list', () => {
        expect(withCacheStores([])).toEqual([])
    })

    test('falls back to a tmpdir store that skips uncached modules', async () => {
        const [cacheStore] = withCacheStores(undefined) as Array<FileStore<any>>
        const cssEntryKey = Buffer.from(`uniwind-css-entry-${process.pid}`)
        const cssEntryPath = join(tmpdir(), 'metro-cache', cssEntryKey.subarray(0, 1).toString('hex'), cssEntryKey.subarray(1).toString('hex'))

        await cacheStore!.set(cssEntryKey, cssEntryValue)

        expect(cacheStore).toBeInstanceOf(FileStore)
        expect(existsSync(cssEntryPath)).toBe(false)
    })
})
