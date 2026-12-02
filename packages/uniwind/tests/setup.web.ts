import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach, beforeAll } from 'vitest'

{
    // Define __DEV__ global for tests
    ;(globalThis as any).__DEV__ = true
}

// Mock CSS-related globals that JSDOM doesn't define
if (typeof CSSRuleList === 'undefined') {
    global.CSSRuleList = class CSSRuleList {} as any
}

if (typeof CSSRule === 'undefined') {
    global.CSSRule = class CSSRule {
        parentRule: CSSRule | null = null
    } as any
}

if (typeof CSSStyleRule === 'undefined') {
    global.CSSStyleRule = class CSSStyleRule extends global.CSSRule {} as any
}

if (typeof CSSMediaRule === 'undefined') {
    global.CSSMediaRule = class CSSMediaRule extends global.CSSRule {
        media: MediaQueryList | null = null
    } as any
}

// Mock Uniwind for web tests
// Since we're just testing that className props are passed through,
// we don't need full Uniwind initialization
beforeAll(async () => {
    // Loaded here so vi.mock calls in test files apply to core modules, and before <html> gets a theme class
    await import('../src/platforms/react-native')

    // Set up document class for theme support
    if (typeof document !== 'undefined') {
        document.documentElement.className = 'light'
    }
})

afterEach(cleanup)
