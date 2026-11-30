import { UniwindBundlerConfig } from '../../../src/bundler/config'
import { ProcessorBuilder } from '../../../src/bundler/css-processor'
import { Platform } from '../../../src/common/consts'

const compile = (css: string) => {
    const config = UniwindBundlerConfig.fromMetroConfig({ cssEntryFile: './tests/test.css' }, Platform.iOS)
    const processor = new ProcessorBuilder(config)

    processor.transform(css)

    return processor
}

const rules = ':root { --root-width: 10px; } .after-root { width: 42px; }'

describe(':root parser state', () => {
    test.each([
        ['plain', '.sibling&', false],
        ['active', '.sibling&:active', true],
    ])('keeps nested %s class declarations out of root variables', (_name, selector, active) => {
        const processor = compile(`
            :root {
                &:root { --inner: 1px; }
                ${selector} { width: 5px !important; }
            }
        `)

        expect(processor.stylesheets.sibling[0].style.width).toBe(5)
        expect(processor.stylesheets.sibling[0].meta.active).toBe(active || null)
        expect(processor.stylesheets.sibling[0].meta.importantProperties).toContain('width')
        expect(processor.vars.width).toBeUndefined()
        expect(processor.vars['--inner']).toBeDefined()
    })

    test('preserves root declarations after nested class and root rules', () => {
        const processor = compile(`
            :root {
                .before& { height: 3px; }
                &:root { --inner: 1px; }
                --after: 2px;
            }
        `)

        expect(processor.vars['--after']).toBeDefined()
        expect(processor.stylesheets.before[0].style.height).toBe(3)
        expect(processor.vars.height).toBeUndefined()
        expect(processor.stylesheets.before.some(({ style }) => '--after' in style)).toBe(false)
    })

    test.each(['.box, :root', ':root, .box'])('preserves the outer root state in %s', selector => {
        const processor = compile(`
            ${selector} {
                &:root { --inner: 1px; }
                --after: 2px;
            }
            .after-root { width: 42px; }
        `)

        expect(processor.vars['--inner']).toBeDefined()
        expect(processor.vars['--after']).toBeDefined()
        expect(processor.vars.width).toBeUndefined()
        expect(processor.stylesheets['after-root'][0].style.width).toBe(42)
    })

    test.each([
        ['top level', rules],
        ['layer', `@layer utilities { ${rules} }`],
        ['supports', `@supports (display: grid) { ${rules} }`],
    ])('does not leak into the next class at %s', (_name, css) => {
        const processor = compile(css)

        expect(processor.vars['--root-width']).toBeDefined()
        expect(processor.vars.width).toBeUndefined()
        expect(processor.stylesheets['after-root'][0].style.width).toBe(42)
    })

    test.each([
        ['layer', `@layer utilities { ${rules} }`],
        ['supports', `@supports (display: grid) { ${rules} }`],
    ])('preserves the media condition around a %s', (_name, css) => {
        const processor = compile(`@media ios { ${css} }`)
        const style = processor.stylesheets['after-root'][0]

        expect(style.style.width).toBe(42)
        expect(style.meta.platform).toBe(Platform.iOS)
        expect(processor.vars.width).toBeUndefined()
    })
})

describe('class parser state', () => {
    const themes = ':root:where(.light, .light *) { --x: 1px; } :root:where(.dark, .dark *) { --x: 2px; }'

    test.each([
        ['layer', `@layer theme { .dark { width: 42px; } ${themes} }`],
        ['supports', `@supports (display: grid) { .dark { width: 42px; } ${themes} }`],
        ['media nested in a layer', `@layer theme { .dark { width: 42px; } @media (min-width: 1px) { ${themes} } }`],
    ])('does not leak into the next theme root rules in a %s', (_name, css) => {
        const processor = compile(css)

        expect(processor.scopedVars['__uniwind-theme-light']).toHaveProperty('--x')
        expect(processor.scopedVars['__uniwind-theme-dark']).toHaveProperty('--x')
        expect(processor.stylesheets.dark.map(({ style }) => style)).toEqual([{ width: 42 }])
    })

    test('does not leak into the next selector of a list', () => {
        const processor = compile('.dark, :root:where(.dark, .dark *) { --x: 2px; }')

        expect(processor.scopedVars['__uniwind-theme-dark']).toHaveProperty('--x')
        expect(processor.stylesheets.dark).toHaveLength(1)
    })
})
