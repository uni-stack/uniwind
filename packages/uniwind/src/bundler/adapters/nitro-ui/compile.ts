// Compiles `<View className="...">`, `<Text className="...">` and `<Image className="...">` from `nitro-ui-renderer` in an app's
// components to Uniwind's own NitroUI views (components/nitro-ui/compiled.ts). The wrapper components and
// their hooks are gone: a component gets one hook that reads its scope, and each element names its class
// string and that scope.
//
// The scope is read once per component, so only elements whose parents are all compiled elements of the same
// component change: anything else around them (a ScopedTheme, a screen, a component taking them as a prop)
// could change the scope. Elements that need the wrapper stay as they are: a class string that isn't a literal
// or uses a state or data variant, spread props, a ref, explicit layout or style, and Text with typography props
// or children other than text. A module opts out with a `@uniwind-no-compile` comment.

type Node = { type: string; start: number; end: number; [key: string]: any }

type Kind = 'View' | 'Text' | 'Image'

const TYPE: Record<Kind, string> = {
    View: '__UniwindView',
    Text: '__UniwindText',
    Image: '__UniwindImage',
}
const SCOPE = '__uniwindScope'
const NEEDS_WRAPPER = /(^|[\s:])(active|focus|disabled|group|peer)[:-]|data-|aria-/
const LAYOUT_PROPS = new Set(['ref', 'layout', 'style', 'className'])
// what the compiled views write from the class string, so an explicit one keeps the wrapper
const IMAGE_PROPS = new Set(['resizeMode', 'children'])
const TEXT_PROPS = new Set(['text', 'children', 'color', 'fontSize', 'fontWeight', 'font', 'lineHeight', 'textAlign', 'numberOfLines'])
// Nodes between a compiled element and its component that keep it in the component's own output
const TRANSPARENT = new Set([
    'JSXFragment',
    'JSXExpressionContainer',
    'ConditionalExpression',
    'LogicalExpression',
    'ParenthesizedExpression',
    'ReturnStatement',
    'BlockStatement',
    'IfStatement',
    'SwitchStatement',
    'SwitchCase',
])

const TS_VALUE_WRAPPERS = new Set(['TSAsExpression', 'TSSatisfiesExpression', 'TSNonNullExpression', 'TSInstantiationExpression', 'TSTypeAssertion'])

const isNode = (value: unknown): value is Node => typeof value === 'object' && value !== null && typeof (value as Node).type === 'string'

const forEachChild = (node: Node, visit: (child: Node) => void) => {
    for (const key in node) {
        const value = node[key]

        if (Array.isArray(value)) {
            value.forEach(item => isNode(item) && visit(item))
        } else if (isNode(value)) {
            visit(value)
        }
    }
}

const containsJSX = (node: Node): boolean => {
    if (node.type === 'JSXElement' || node.type === 'JSXFragment') {
        return true
    }

    let found = false

    forEachChild(node, child => {
        found ||= containsJSX(child)
    })

    return found
}

const isFunction = (node: Node) =>
    node.type === 'FunctionDeclaration' || node.type === 'FunctionExpression' || node.type === 'ArrowFunctionExpression'

const isComponentName = (name: unknown) => typeof name === 'string' && /^[A-Z]/.test(name)

const componentName = (fn: Node, parent: Node | undefined): string | undefined =>
    fn.type === 'FunctionDeclaration'
        ? fn.id?.name
        : parent?.type === 'VariableDeclarator' && parent.init === fn
        ? parent.id?.name
        : undefined

// Identifiers that a pattern declares: `a`, `{ a, b: [c] }`, `...d`, `e = 1`
const collectDeclared = (pattern: Node | null | undefined, names: Set<string>) => {
    if (pattern === null || pattern === undefined) {
        return
    }

    switch (pattern.type) {
        case 'Identifier':
            names.add(pattern.name)
            break
        case 'ObjectPattern':
            pattern.properties.forEach((property: Node) =>
                collectDeclared(property.type === 'RestElement' ? property.argument : property.value, names)
            )
            break
        case 'ArrayPattern':
            pattern.elements.forEach((element: Node | null) => collectDeclared(element, names))
            break
        case 'RestElement':
            collectDeclared(pattern.argument, names)
            break
        case 'AssignmentPattern':
            collectDeclared(pattern.left, names)
            break
        default:
            break
    }
}

// Names the module declares other than with an import, and names it reads as values rather than render as JSX.
// A View that is a parameter is not NitroUI's, and a component passed as a value may be called as a function,
// for example by List's renderers, where a hook must not run.
const analyzeNames = (program: Node) => {
    const declared = new Set<string>()
    const usedAsValue = new Set<string>()

    const visit = (node: Node, parent: Node | undefined) => {
        switch (node.type) {
            case 'VariableDeclarator':
                collectDeclared(node.id, declared)
                break
            case 'FunctionDeclaration':
            case 'FunctionExpression':
            case 'ArrowFunctionExpression':
                if (node.id) {
                    declared.add(node.id.name)
                }

                node.params.forEach((param: Node) => collectDeclared(param, declared))
                break
            case 'ClassDeclaration':
            case 'CatchClause':
                collectDeclared(node.id ?? node.param, declared)
                break
            case 'Identifier': {
                const isDeclaration = (parent?.type === 'VariableDeclarator' && parent.id === node)
                    || (isFunction(parent ?? { type: '', start: 0, end: 0 }) && (parent?.id === node || parent?.params.includes(node)))
                    || ((parent?.type === 'Property' || parent?.type === 'MethodDefinition' || parent?.type === 'PropertyDefinition')
                        && parent.key === node && !parent.computed)
                    || (parent?.type === 'MemberExpression' && parent.property === node && !parent.computed)
                    || parent?.type === 'ImportSpecifier' || parent?.type === 'ImportDefaultSpecifier' || parent?.type === 'ImportNamespaceSpecifier'
                    // an exported component is treated like one declared with `export function`
                    || parent?.type === 'ExportSpecifier' || parent?.type === 'ExportDefaultDeclaration'
                    // type positions, but not the expressions that wrap a value (`Row as any`, `Row!`)
                    || (parent?.type?.startsWith('TS') && !TS_VALUE_WRAPPERS.has(parent.type))

                if (!isDeclaration) {
                    usedAsValue.add(node.name)
                }
                break
            }
            default:
                break
        }

        forEachChild(node, child => visit(child, node))
    }

    visit(program, undefined)

    return { declared, usedAsValue }
}

// What JSX makes of the text between tags (Babel's cleanJSXElementLiteralChild)
const jsxText = (value: string) => {
    const lines = value.split(/\r\n|\n|\r/)
    let lastNonEmptyLine = 0

    lines.forEach((line, index) => {
        if (/[^ \t]/.test(line)) {
            lastNonEmptyLine = index
        }
    })

    return lines.reduce((text, line, index) => {
        let trimmed = line.replace(/\t/g, ' ')

        if (index !== 0) {
            trimmed = trimmed.replace(/^[ ]+/, '')
        }

        if (index !== lines.length - 1) {
            trimmed = trimmed.replace(/[ ]+$/, '')
        }

        if (trimmed === '') {
            return text
        }

        return text + trimmed + (index === lastNonEmptyLine ? '' : ' ')
    }, '')
}

const entities: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: '\'', nbsp: '\u00a0' }

// JSX text with its character references decoded, or undefined for one this doesn't know
const decode = (text: string): string | undefined => {
    let unknown = false
    const decoded = text.replace(/&(#x[0-9a-f]+|#[0-9]+|[a-z][a-z0-9]*);/gi, (match, reference: string) => {
        if (reference.startsWith('#')) {
            const codePoint = reference[1] === 'x' || reference[1] === 'X' ? parseInt(reference.slice(2), 16) : parseInt(reference.slice(1), 10)

            // out of range: left to the wrapper, like a reference this doesn't know
            if (codePoint > 0x10ffff) {
                unknown = true

                return match
            }

            return String.fromCodePoint(codePoint)
        }

        const entity = entities[reference]

        unknown ||= entity === undefined

        return entity ?? match
    })

    return unknown ? undefined : decoded
}

const staticString = (value: Node | null | undefined): string | undefined => {
    if (value?.type === 'Literal' && typeof value.value === 'string') {
        return value.value
    }

    if (value?.type === 'JSXExpressionContainer') {
        const expression = value.expression as Node

        if (expression.type === 'Literal' && typeof expression.value === 'string') {
            return expression.value
        }

        if (expression.type === 'TemplateLiteral' && expression.expressions.length === 0) {
            return expression.quasis[0]?.value?.cooked
        }
    }

    return undefined
}

type Compiled = {
    element: Node
    kind: Kind
    className: string
    classNameAttribute: Node
    // the text children of a Text, as code
    text: string | undefined
}

// The text of a Text's children, or null when they are anything but text and expressions without JSX
const textOf = (code: string, children: Array<Node>): string | undefined | null => {
    const parts: Array<string> = []

    for (const child of children) {
        if (child.type === 'JSXText') {
            const text = decode(jsxText(child.value))

            if (text === undefined) {
                return null
            }

            if (text !== '') {
                parts.push(JSON.stringify(text))
            }

            continue
        }

        if (child.type === 'JSXExpressionContainer') {
            if (child.expression.type === 'JSXEmptyExpression') {
                continue
            }

            if (containsJSX(child.expression)) {
                return null
            }

            parts.push(`(${code.slice(child.expression.start, child.expression.end)})`)

            continue
        }

        return null
    }

    if (parts.length === 0) {
        return undefined
    }

    return parts.length === 1 ? parts[0] : `[${parts.join(', ')}]`
}

const compiledElement = (code: string, element: Node, kinds: Map<string, Kind>): Compiled | undefined => {
    const name = element.openingElement.name

    if (name.type !== 'JSXIdentifier' || !kinds.has(name.name)) {
        return undefined
    }

    const kind = kinds.get(name.name)!
    let classNameAttribute: Node | undefined

    for (const attribute of element.openingElement.attributes as Array<Node>) {
        if (attribute.type !== 'JSXAttribute' || attribute.name.type !== 'JSXIdentifier') {
            return undefined
        }

        const attributeName = attribute.name.name as string

        if (attributeName === 'className') {
            classNameAttribute = attribute
        } else if (
            LAYOUT_PROPS.has(attributeName) || attributeName.startsWith('data-') || (kind === 'Text' && TEXT_PROPS.has(attributeName))
            || (kind === 'Image' && IMAGE_PROPS.has(attributeName))
        ) {
            return undefined
        }
    }

    const className = staticString(classNameAttribute?.value)

    if (classNameAttribute === undefined || className === undefined || NEEDS_WRAPPER.test(className)) {
        return undefined
    }

    if (kind === 'Image' && element.children.length > 0) {
        return undefined
    }

    if (kind !== 'Text') {
        return { element, kind, className, classNameAttribute, text: undefined }
    }

    const text = textOf(code, element.children)

    return text === null ? undefined : { element, kind, className, classNameAttribute, text }
}

// The edits compileModule makes. The plugin passes Rolldown's native MagicString, which Rolldown turns into the module's code and source map.
export type CodeEditor = {
    overwrite: (start: number, end: number, content: string) => unknown
    appendLeft: (index: number, content: string) => unknown
    appendRight: (index: number, content: string) => unknown
    prepend: (content: string) => unknown
    toString: () => string
}

// Rewrites a module, or returns undefined when it has nothing to compile
export const compileModule = <Editor extends CodeEditor>(
    code: string,
    program: Node,
    runtimeModule: string,
    createEditor: (code: string) => Editor,
) => {
    if (code.includes('@uniwind-no-compile')) {
        return undefined
    }

    // the local names of View, Text and Image imported from nitro-ui-renderer
    const kinds = new Map<string, Kind>()

    for (const statement of program.body as Array<Node>) {
        if (statement.type !== 'ImportDeclaration' || statement.source.value !== 'nitro-ui-renderer' || statement.importKind === 'type') {
            continue
        }

        for (const specifier of statement.specifiers as Array<Node>) {
            const imported = specifier.imported?.name ?? specifier.imported?.value

            if (
                specifier.type === 'ImportSpecifier' && specifier.importKind !== 'type'
                && (imported === 'View' || imported === 'Text' || imported === 'Image')
            ) {
                kinds.set(specifier.local.name, imported)
            }
        }
    }

    const { declared, usedAsValue } = analyzeNames(program)

    // a name the module declares again could be something else where it is rendered
    declared.forEach(name => kinds.delete(name))

    if (kinds.size === 0) {
        return undefined
    }

    const isComponent = (fn: Node, parent: Node | undefined) => {
        const name = componentName(fn, parent)

        return isComponentName(name) && !usedAsValue.has(name!)
    }

    const compiled: Array<Compiled> = []
    const compiledNodes = new Set<Node>()
    const components = new Set<Node>()
    const ancestors: Array<Node> = []

    const visit = (node: Node) => {
        if (node.type === 'JSXElement') {
            const candidate = compiledElement(code, node, kinds)
            const component = candidate === undefined ? undefined : ownComponent()

            if (candidate !== undefined && component !== undefined) {
                compiled.push(candidate)
                compiledNodes.add(node)
                components.add(component)
            }
        }

        ancestors.push(node)
        forEachChild(node, visit)
        ancestors.pop()
    }

    // The component whose own output the element is in, through compiled elements only
    const ownComponent = (): Node | undefined => {
        for (let index = ancestors.length - 1; index >= 0; index--) {
            const ancestor = ancestors[index]!

            if (isFunction(ancestor)) {
                return isComponent(ancestor, ancestors[index - 1]) ? ancestor : undefined
            }

            if (ancestor.type === 'JSXElement' ? !compiledNodes.has(ancestor) : !TRANSPARENT.has(ancestor.type)) {
                return undefined
            }
        }

        return undefined
    }

    visit(program)

    if (compiled.length === 0) {
        return undefined
    }

    const output = createEditor(code)

    for (const { element, kind, className, classNameAttribute, text } of compiled) {
        const { openingElement, closingElement } = element

        output.overwrite(openingElement.name.start, openingElement.name.end, TYPE[kind])
        output.overwrite(
            classNameAttribute.start,
            classNameAttribute.end,
            `uw={__uniwindFrame(${JSON.stringify(kind)}, ${JSON.stringify(className)}, ${SCOPE})} ref={__uniwindHostRef}`,
        )

        if (kind === 'Text' && closingElement !== null && closingElement !== undefined) {
            // `<Text ...>children</Text>` becomes `<UniwindText ... text={children} />`
            output.overwrite(openingElement.end - 1, closingElement.end, `${text === undefined ? '' : ` text={${text}}`} />`)
        } else if (closingElement !== null && closingElement !== undefined) {
            output.overwrite(closingElement.name.start, closingElement.name.end, TYPE[kind])
        }
    }

    for (const component of components) {
        const hook = `const ${SCOPE} = __useUniwindScope();`
        const body = component.body as Node

        if (body.type === 'BlockStatement') {
            const directives = (body.body as Array<Node>).filter(statement => typeof statement.directive === 'string')
            const at = directives.length > 0 ? directives[directives.length - 1]!.end : body.start + 1

            // after the directives, which end without a semicolon
            output.appendLeft(at, directives.length > 0 ? `; ${hook}` : ` ${hook}`)
        } else {
            output.appendLeft(body.start, `{ ${hook} return (`)
            output.appendRight(body.end, `) }`)
        }
    }

    output.prepend(
        `import { ViewType as __UniwindView, TextType as __UniwindText, ImageType as __UniwindImage, useScope as __useUniwindScope, frame as __uniwindFrame, hostRef as __uniwindHostRef } from ${
            JSON.stringify(runtimeModule)
        };\n`,
    )

    return output
}
