import type { Graph, Result as GraphResult } from '@expo/metro/metro/DeltaBundler/Graph'
import type { CacheStore } from 'metro-cache'
import FileStore from 'metro-cache/private/stores/FileStore'
import type { MetroConfig } from 'metro-config'
import type * as MetroGraphModule from 'metro/private/DeltaBundler/Graph'
import type { Options as GraphOptions } from 'metro/private/DeltaBundler/types'
import os from 'os'
import path from 'path'

type CacheStores = NonNullable<MetroConfig['cacheStores']>

// The proxy target is an empty object with the store's prototype, so instanceof still works and frozen stores
// don't break the proxy invariants. Every property is read from the store itself.
const skipUncachedModules = <T>(store: CacheStore<T>) =>
    new Proxy(Object.create(Object.getPrototypeOf(store)) as CacheStore<T>, {
        get: (_, property) => {
            if (property === 'set') {
                return async (key: Buffer, value: any) => {
                    if (value?.output?.[0]?.data?.css?.skipCache) {
                        return
                    }

                    return store.set(key, value)
                }
            }

            const value = Reflect.get(store, property)

            // Stores may read private fields, so their methods must run on the store itself, not on the proxy
            return typeof value === 'function' && property !== 'constructor' ? value.bind(store) : value
        },
        has: (_, property) => Reflect.has(store, property),
    })

export const skipUncachedModulesInCacheStores = (cacheStores: CacheStores | undefined): CacheStores => {
    if (!cacheStores) {
        return [skipUncachedModules(new FileStore({ root: path.join(os.tmpdir(), 'metro-cache') }))]
    }

    if (typeof cacheStores === 'function') {
        return metroCache => cacheStores(metroCache).map(skipUncachedModules)
    }

    return cacheStores.map(skipUncachedModules)
}

interface TraverseDependencies {
    (paths: readonly string[], options: GraphOptions<any>): Promise<GraphResult<any>>
    __patched?: boolean
}

interface InitialTraverseDependencies {
    (options: GraphOptions<any>): Promise<GraphResult<any>>
    __uniwindLazyCssEntryPatched?: boolean
}

export const patchMetroGraphToIncludeCssInLazyGraphs = (cssEntryPath: string) => {
    const { Graph } = require('metro/private/DeltaBundler/Graph') as typeof MetroGraphModule

    // oxlint-disable-next-line @typescript-eslint/unbound-method
    const original_initialTraverseDependencies = Graph.prototype.initialTraverseDependencies as unknown as InitialTraverseDependencies

    if (original_initialTraverseDependencies.__uniwindLazyCssEntryPatched) {
        return
    }

    async function initialTraverseDependencies(this: Graph, options: GraphOptions<any>) {
        if (options.lazy && options.transformOptions.dev) {
            const entryPoints = this.entryPoints as Set<string>
            entryPoints.add(cssEntryPath)
        }

        return original_initialTraverseDependencies.call(this, options)
    }

    Graph.prototype.initialTraverseDependencies = initialTraverseDependencies
    initialTraverseDependencies.__uniwindLazyCssEntryPatched = true
}

export const patchMetroGraphToSupportUncachedModules = () => {
    const { Graph } = require('metro/private/DeltaBundler/Graph') as typeof MetroGraphModule

    // oxlint-disable-next-line @typescript-eslint/unbound-method
    const original_traverseDependencies = Graph.prototype.traverseDependencies as unknown as TraverseDependencies

    if (original_traverseDependencies.__patched) {
        return
    }

    original_traverseDependencies.__patched = true

    function traverseDependencies(this: Graph, paths: Array<string>, options: GraphOptions<any>) {
        this.dependencies.forEach(dependency => {
            if (
                dependency.output.find(file => (file.data as any)?.css?.skipCache === true)
                && !paths.includes(dependency.path)
            ) {
                // @ts-expect-error Hidden property
                dependency.unstable_transformResultKey = `${dependency.unstable_transformResultKey}.`
                paths.push(dependency.path)
            }
        })

        return original_traverseDependencies.call(this, paths, options)
    }

    Graph.prototype.traverseDependencies = traverseDependencies
    traverseDependencies.__patched = true
}
