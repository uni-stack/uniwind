import fs from 'node:fs'
import path from 'node:path'

const dirname = typeof __dirname !== 'undefined' ? __dirname : import.meta.dirname
// Built to dist/nitro-ui, while NitroUI apps bundle Uniwind from its published source.
// Bundlers report real paths, so a linked package is matched by its real location.
const sourceDirectory = fs.realpathSync(path.resolve(dirname, '../../src'))
const entryModuleId = '\0uniwind-nitro-ui-entry'
const platformExtensions = ['.nitro.ts', '.nitro.tsx', '.native.ts', '.native.tsx']

// NitroUI runs on iOS and Android, so Uniwind's own imports prefer .nitro files, then .native files as on Metro.
const resolvePlatformFile = (source: string, importer: string) => {
    const base = path.resolve(path.dirname(importer), source)

    return platformExtensions.map(extension => `${base}${extension}`).find(file => fs.existsSync(file)) ?? null
}

// Default export of a NitroUI bundler plugin module, listed under `bundler.plugins` in the app's app.json.
export default function uniwind() {
    return {
        name: 'uniwind',
        resolveId: (source: string, importer: string | undefined) => {
            if (source === 'uniwind') {
                return entryModuleId
            }

            if (importer === undefined || !source.startsWith('.') || !importer.startsWith(sourceDirectory)) {
                return null
            }

            return resolvePlatformFile(source, importer)
        },
        // The package entry, after installing the NitroUI host
        load: (id: string) => {
            if (id !== entryModuleId) {
                return null
            }

            const platform = JSON.stringify(path.join(sourceDirectory, 'platforms/nitro-ui/index.ts'))
            const entry = JSON.stringify(path.join(sourceDirectory, 'index.ts'))

            return `import ${platform}\nexport * from ${entry}\n`
        },
    }
}
