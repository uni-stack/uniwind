import { RolldownMagicString } from 'rolldown'
import { parseAst } from 'rolldown/parseAst'
import { describe, expect, test } from 'vitest'
import { compileModule } from '../../../src/bundler/adapters/nitro-ui/compile'

const compile = (body: string, imports = `import { Image, Text, View } from 'nitro-ui-renderer'`) => {
    const code = `${imports}\n${body}`

    return compileModule(
        code,
        parseAst(code, { lang: 'tsx', preserveParens: true }) as never,
        '/uniwind/compiled.ts',
        source => new RolldownMagicString(source),
    )
        ?.toString()
}

// The compiled module without its import line
const body = (code: string | undefined) => code?.split('\n').slice(2).join('\n')

describe('Compiling className for NitroUI', () => {
    test('turns View, Text and Image of a component into Uniwind views', () => {
        const code = compile(`function Row({ index, source }) {
    return (
        <View className="p-4 bg-card">
            <Text className="text-lg">{\`Row \${index}\`}</Text>
            <Image className="w-10 h-10" image={source} />
        </View>
    )
}`)

        expect(code?.split('\n')[0]).toBe(
            'import { ViewType as __UniwindView, TextType as __UniwindText, ImageType as __UniwindImage, useScope as __useUniwindScope, frame as __uniwindFrame, hostRef as __uniwindHostRef } from "/uniwind/compiled.ts";',
        )
        expect(body(code)).toBe(`function Row({ index, source }) { const __uniwindScope = __useUniwindScope();
    return (
        <__UniwindView uw={__uniwindFrame("View", "p-4 bg-card", __uniwindScope)} ref={__uniwindHostRef}>
            <__UniwindText uw={__uniwindFrame("Text", "text-lg", __uniwindScope)} ref={__uniwindHostRef} text={(\`Row \${index}\`)} />
            <__UniwindImage uw={__uniwindFrame("Image", "w-10 h-10", __uniwindScope)} ref={__uniwindHostRef} image={source} />
        </__UniwindView>
    )
}`)
    })

    test('reads the scope after directives', () => {
        const code = compile(`function Row() {
    'use no memo'
    return <View className="p-4" />
}`)

        expect(code).toContain(`'use no memo'; const __uniwindScope = __useUniwindScope();`)
    })

    test('gives an arrow component with an expression body a block', () => {
        expect(body(compile(`const Row = () => <View className="p-4" />`))).toBe(
            `const Row = () => { const __uniwindScope = __useUniwindScope(); return (<__UniwindView uw={__uniwindFrame("View", "p-4", __uniwindScope)} ref={__uniwindHostRef} />) }`,
        )
    })

    test('puts the block of a parenthesized arrow body around the parentheses', () => {
        const code = compile(`export const Row = () => (
    <View className="p-4" />
)`)

        expect(body(code)).toBe(`export const Row = () => { const __uniwindScope = __useUniwindScope(); return ((
    <__UniwindView uw={__uniwindFrame("View", "p-4", __uniwindScope)} ref={__uniwindHostRef} />
)) }`)
        expect(() => parseAst(code!, { lang: 'tsx' })).not.toThrow()
    })

    test('still compiles a component whose type is written next to it', () => {
        expect(compile(`const Row: React.FC = () => <View className="p-4" />`)).toContain('__UniwindView')
    })

    test('compiles exported components', () => {
        expect(compile(`function App() { return <View className="p-4" /> }\nexport default App`)).toContain('__UniwindView')
        expect(compile(`const App = () => <View className="p-4" />\nexport { App }`)).toContain('__UniwindView')
    })

    test('decodes character references with digits', () => {
        expect(compile(`function Row() { return <Text className="a">&frac12; cup</Text> }`)).toBeUndefined()
        expect(compile(`function Row() { return <Text className="a">&#189; cup</Text> }`)).toContain('text={"½ cup"}')
    })

    test('joins text and expressions as React renders them', () => {
        const code = compile(`function Label({ name, flag }) {
    return (
        <Text className="text-sm">
            Hello {name}
            {flag && '!'} &amp; bye
        </Text>
    )
}`)

        expect(code).toContain(`text={["Hello ", (name), (flag && '!'), " & bye"]} />`)
    })

    test('follows the local names of the imports', () => {
        const code = compile(`function Row() { return <Box className="p-4" /> }`, `import { View as Box } from 'nitro-ui-renderer'`)

        expect(code).toContain('<__UniwindView uw={__uniwindFrame("View", "p-4", __uniwindScope)}')
    })

    test.each([
        ['a class string that is not a literal', `function Row({ cls }) { return <View className={cls} /> }`],
        ['a state variant', `function Row() { return <View className="active:opacity-50" /> }`],
        ['a data variant', `function Row() { return <View className="data-[on=true]:bg-red-500" /> }`],
        ['spread props', `function Row(props) { return <View {...props} className="p-4" /> }`],
        ['a ref', `function Row({ ref }) { return <View ref={ref} className="p-4" /> }`],
        ['explicit layout', `function Row() { return <View className="p-4" layout={{ flex: 1 }} /> }`],
        ['explicit style', `function Row() { return <View className="p-4" style={{ opacity: 1 }} /> }`],
        ['a data prop', `function Row() { return <View className="p-4" data-on /> }`],
        ['typography props on Text', `function Row() { return <Text className="text-sm" color="red">a</Text> }`],
        ['elements inside Text', `function Row() { return <Text className="text-sm"><View className="p-4" /></Text> }`],
        ['an explicit resizeMode on Image', `function Row({ source }) { return <Image className="w-10" image={source} resizeMode="cover" /> }`],
        ['an element in a callback', `function List({ items }) { return <>{items.map(item => <View key={item} className="p-4" />)}</> }`],
        ['an element under another component', `function Row() { return <Card><View className="p-4" /></Card> }`],
        ['an element passed as a prop', `function Row() { return <Card header={<View className="p-4" />} /> }`],
        ['a function that is not a component', `const render = () => <View className="p-4" />`],
        [
            'a component passed as a value, which may be called as a function',
            `const Row = () => <View className="p-4" />\nconst renderers = { row: Row }`,
        ],
        ['a component passed as a value through a type cast', `const Row = () => <View className="p-4" />\nconst renderers = { row: Row as any }`],
        ['a component passed as a value with a non-null assertion', `const Row = () => <View className="p-4" />\nconst renderers = { row: Row! }`],
        [
            'a component passed as a value through satisfies',
            `const Row = () => <View className="p-4" />\nconst renderers = { row: Row satisfies object }`,
        ],
        ['an out-of-range character reference', `function Row() { return <Text className="a">&#x110000;</Text> }`],
        ['a name that shadows the import', `function Card({ View }) { return <View className="p-4" /> }`],
        ['a module that opts out', `// @uniwind-no-compile\nfunction Row() { return <View className="p-4" /> }`],
    ])('keeps the wrapper for %s', (_, code) => {
        expect(compile(code)).toBeUndefined()
    })

    test('keeps the wrappers of other packages and of type imports', () => {
        expect(compile(`function Row() { return <View className="p-4" /> }`, `import { View } from 'react-native'`)).toBeUndefined()
        expect(compile(`function Row() { return <View className="p-4" /> }`, `import type { View } from 'nitro-ui-renderer'`)).toBeUndefined()
    })

    test('compiles the elements around a kept one', () => {
        const code = compile(`function Row({ cls }) {
    return (
        <View className="p-4">
            <View className={cls} />
            {cls ? <Text className="a">x</Text> : null}
        </View>
    )
}`)

        expect(body(code)).toBe(`function Row({ cls }) { const __uniwindScope = __useUniwindScope();
    return (
        <__UniwindView uw={__uniwindFrame("View", "p-4", __uniwindScope)} ref={__uniwindHostRef}>
            <View className={cls} />
            {cls ? <__UniwindText uw={__uniwindFrame("Text", "a", __uniwindScope)} ref={__uniwindHostRef} text={"x"} /> : null}
        </__UniwindView>
    )
}`)
    })
})
