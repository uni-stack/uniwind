import { UniwindBundlerConfig } from '../../../src/bundler/config'
import { compileNativeCSS } from '../../../src/bundler/css-compiler/compileNativeCSS'
import { Logger } from '../../../src/bundler/logger'
import { Platform } from '../../../src/common/consts'

test.each(
    [
        [':root, :host { --color-surface: white; }', false],
        [':root { --color-surface: unset; }', true],
        ['@media ios { :root { --color-surface: white; } }', false],
        ['@media native { :root { --color-surface: white; } }', false],
        ['@media android { :root { --color-surface: white; } }', true],
        ['@media native { :root { --color-surface: white; } } @media ios { :root { --color-surface: unset; } }', true],
        ['', true],
    ] as const,
)('checks the global fallback for a dark-only variable with %s', (globalCSS, missing) => {
    const config = UniwindBundlerConfig.fromMetroConfig({ cssEntryFile: './tests/test.css' }, Platform.iOS)
    const error = jest.spyOn(Logger, 'error').mockImplementation(() => {})

    try {
        compileNativeCSS(config, `${globalCSS} :root:where(.dark, .dark *) { --color-surface: black; }`)

        expect(error.mock.calls).toEqual(missing ? [['Theme light is missing variable --color-surface']] : [])
    } finally {
        error.mockRestore()
    }
})
