import { ScrollView, ScrollViewContent, TapGestureRecognizer, Text, View } from 'nitro-ui-renderer'
import { createContext, useContext, useLayoutEffect, useMemo, useState } from 'react'
import { Uniwind, useUniwind } from 'uniwind'
import { DESCRIPTION, WrapperRow } from './BenchmarkWrapperRow'

// The same tree four ways: NitroUI views with fixed values, NitroUI views that read the theme from a
// React context (how an app without Uniwind would theme), Uniwind's View and Text wrapper components, and
// the same className compiled to NitroUI views by Uniwind's bundler plugin.
// Ported from the Unistyles NitroUI benchmark, so the numbers compare across both libraries.
// The rows opt out of the React Compiler so every render really renders them, in all three variants.

const ROWS = 300 // a View and two Texts each: 900 native views
const RUNS = 20
const SETTLE = 500

// The bundler plugin turns `nitro-ui-renderer` imports into Uniwind's wrappers. NitroUI's components are
// host types named after their view, so these are NitroUI's own views, with no wrapper.
const NitroView = 'View' as unknown as typeof View
const NitroText = 'Text' as unknown as typeof Text

// The light and dark values of global.css
const lightTheme = { card: '#ffffff', foreground: '#0a0a0a', muted: '#6b7280' }
const darkTheme = { card: '#18181b', foreground: '#fafafa', muted: '#a1a1aa' }

type Variant = 'raw' | 'rawThemed' | 'wrapper' | 'compiled'
type BenchState = { variant: Variant | undefined; tick: number; theme: typeof lightTheme }

const RawThemeContext = createContext(lightTheme)

let setBench: ((next: (state: BenchState) => BenchState) => void) | undefined
let onCommit: ((at: number) => void) | undefined
// A Uniwind theme change renders only the View and Text components that read the theme, so a component
// that also follows the theme reports that commit
let onThemeCommit: ((at: number) => void) | undefined

function RawRow({ index }: { index: number; tick: number }) {
    'use no memo'

    return (
        <NitroView layout={{ padding: 16, gap: 4 }} style={{ background: '#ffffff', cornerRadius: 16 }}>
            <NitroText fontSize={17} fontWeight="semibold" color="#0a0a0a">{`Row ${index}`}</NitroText>
            <NitroText fontSize={14} lineHeight={19} color="#6b7280">
                {DESCRIPTION}
            </NitroText>
        </NitroView>
    )
}

function RawThemedRow({ index }: { index: number; tick: number }) {
    'use no memo'

    const theme = useContext(RawThemeContext)

    return (
        <NitroView layout={{ padding: 16, gap: 4 }} style={{ background: theme.card, cornerRadius: 16 }}>
            <NitroText fontSize={17} fontWeight="semibold" color={theme.foreground}>{`Row ${index}`}</NitroText>
            <NitroText fontSize={14} lineHeight={19} color={theme.muted}>
                {DESCRIPTION}
            </NitroText>
        </NitroView>
    )
}

// The bundler plugin compiles these to NitroUI views; BenchmarkWrapperRow.tsx opts out
function CompiledRow({ index }: { index: number; tick: number }) {
    'use no memo'

    return (
        <View className="p-4 gap-1 bg-card rounded-2xl">
            <Text className="text-[17px] font-semibold text-foreground">{`Row ${index}`}</Text>
            <Text className="text-sm leading-[19px] text-muted">{DESCRIPTION}</Text>
        </View>
    )
}

// Rendered by name: the bundler plugin leaves a component it sees used as a value to the wrappers
const renderRow = (variant: Variant, index: number, tick: number) => {
    switch (variant) {
        case 'raw':
            return <RawRow key={index} index={index} tick={tick} />
        case 'rawThemed':
            return <RawThemedRow key={index} index={index} tick={tick} />
        case 'wrapper':
            return <WrapperRow key={index} index={index} tick={tick} />
        case 'compiled':
            return <CompiledRow key={index} index={index} tick={tick} />
    }
}

// Renders in the same commit as the Uniwind views a theme change updates
function ThemeCommitProbe() {
    'use no memo'

    useUniwind()

    // runs after React has written to the views and NitroUI has laid them out
    useLayoutEffect(() => {
        const done = onThemeCommit

        onThemeCommit = undefined
        done?.(performance.now())
    })

    return null
}

function Bench() {
    'use no memo'

    const [state, setState] = useState<BenchState>({ variant: undefined, tick: 0, theme: lightTheme })
    const rows = []

    if (state.variant !== undefined) {
        for (let index = 0; index < ROWS; index++) {
            rows.push(renderRow(state.variant, index, state.tick))
        }
    }

    useLayoutEffect(() => {
        setBench = setState

        return () => {
            setBench = undefined
        }
    }, [])

    // runs after React has written to the views and NitroUI has laid them out
    useLayoutEffect(() => {
        const done = onCommit

        onCommit = undefined
        done?.(performance.now())
    })

    return (
        <RawThemeContext.Provider value={state.theme}>
            <NitroView layout={{ gap: 8 }}>{rows}</NitroView>
            <ThemeCommitProbe />
        </RawThemeContext.Provider>
    )
}

const sleep = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms))

// From the state update to the end of the commit, layout included.
const timeUpdate = (update: (state: BenchState) => BenchState) =>
    new Promise<number>(resolve => {
        const start = performance.now()

        onCommit = end => resolve(end - start)
        setBench?.(update)
    })

// From Uniwind.setTheme to the end of the commit that re-renders the wrapper components
const timeWrapperTheme = (theme: 'light' | 'dark') =>
    new Promise<number>(resolve => {
        const start = performance.now()

        onThemeCommit = end => resolve(end - start)
        Uniwind.setTheme(theme)
    })

// From Uniwind.setTheme to the end of the direct writes to the compiled views, which run in a microtask
const timeCompiledTheme = async (theme: 'light' | 'dark') => {
    const start = performance.now()

    Uniwind.setTheme(theme)
    await new Promise<void>(resolve => queueMicrotask(resolve))

    return performance.now() - start
}

type Samples = Record<string, Array<number>>

const add = (samples: Samples, name: string, value: number) => {
    ;(samples[name] ??= []).push(value)
}

const show = (variant: Variant | undefined) => timeUpdate(state => ({ ...state, variant, tick: 0 }))

async function runOnce(samples: Samples, variant: Variant) {
    await show(undefined)
    await sleep(30)
    add(samples, `mount ${variant}`, await show(variant))
    await sleep(30)

    for (let index = 0; index < 3; index++) {
        add(samples, `re-render ${variant}`, await timeUpdate(state => ({ ...state, tick: state.tick + 1 })))
        await sleep(30)
    }

    if (variant === 'rawThemed') {
        for (const theme of [darkTheme, lightTheme]) {
            add(samples, `theme ${variant}`, await timeUpdate(state => ({ ...state, theme })))
            await sleep(SETTLE)
        }
    }

    if (variant === 'wrapper' || variant === 'compiled') {
        for (const theme of ['dark', 'light'] as const) {
            add(samples, `theme ${variant}`, await (variant === 'wrapper' ? timeWrapperTheme(theme) : timeCompiledTheme(theme)))
            // Uniwind.setTheme also sets the system color scheme a task later, which recreates the Activity on
            // Android, so the next step waits for it instead of measuring it
            await sleep(SETTLE)
        }
    }

    // every variant waits as long before unmounting, so the wait itself doesn't change the result
    await sleep(SETTLE)
    add(samples, `unmount ${variant}`, await show(undefined))
    await sleep(30)
}

const percentile = (values: Array<number>, p: number) => {
    const sorted = [...values].sort((a, b) => a - b)

    return sorted[Math.min(sorted.length - 1, Math.floor((sorted.length - 1) * p))] as number
}

async function runBenchmark(): Promise<Array<string>> {
    const variants: Array<Variant> = ['raw', 'rawThemed', 'wrapper', 'compiled']
    const samples: Samples = {}
    const baseline: Array<number> = []
    const adaptive = Uniwind.hasAdaptiveThemes
    const initialTheme = Uniwind.currentTheme

    Uniwind.setTheme('light')

    // warm-up: the first mount of each variant loads code and fills caches
    for (const variant of variants) {
        await runOnce({}, variant)
    }

    for (let run = 0; run < RUNS; run++) {
        // what an update costs with nothing to render: scheduling and an empty commit
        await show(undefined)
        await sleep(30)
        baseline.push(await timeUpdate(state => ({ ...state, tick: state.tick + 1 })))

        // a different variant goes first in every run
        for (let index = 0; index < variants.length; index++) {
            await runOnce(samples, variants[(run + index) % variants.length] as Variant)
        }
    }

    Uniwind.setTheme(adaptive ? 'system' : initialTheme)

    const lines = [`empty update: median ${percentile(baseline, 0.5).toFixed(2)} ms`]

    for (const [name, values] of Object.entries(samples).sort(([a], [b]) => a.localeCompare(b))) {
        lines.push(`${name}: median ${percentile(values, 0.5).toFixed(2)} ms, p95 ${percentile(values, 0.95).toFixed(2)} ms (${values.length})`)
    }

    console.log(`[benchmark] ${JSON.stringify({ rows: ROWS, runs: RUNS, results: lines })}`)

    return lines
}

function Button({ label, onPress }: { label: string; onPress: () => void }) {
    const gestureRecognizers = useMemo(() => {
        const gesture = new TapGestureRecognizer()
        gesture.onTap = onPress
        return [gesture]
    }, [onPress])
    return (
        <View gestureRecognizers={gestureRecognizers} className="px-5 py-3 rounded-2xl bg-card">
            <Text className="font-semibold text-foreground">{label}</Text>
        </View>
    )
}

export function Benchmark({ onBack }: { onBack: () => void }) {
    const [status, setStatus] = useState<'idle' | 'running' | Array<string>>('idle')
    const run = useMemo(() => () => {
        setStatus(current => {
            if (current === 'running') {
                return current
            }

            runBenchmark().then(setStatus, (error: unknown) => setStatus([`failed: ${String(error)}`]))

            return 'running'
        })
    }, [])

    return (
        <ScrollView className="flex-1 bg-background">
            <ScrollViewContent className="px-6 py-16 gap-4">
                <View className="flex-row items-center justify-between">
                    <Text className="text-3xl font-bold text-foreground">Benchmark</Text>
                    <Button label="← Demo" onPress={onBack} />
                </View>
                <View className="p-5 gap-3 rounded-3xl bg-card">
                    <Text className="text-lg font-semibold text-foreground">Raw NitroUI vs Uniwind</Text>
                    <Text className="text-sm text-muted">
                        {`${ROWS} rows (${ROWS * 3} views), ${RUNS} runs. Times run from the update to the end of the commit, layout included.`}
                    </Text>
                    <Button label={status === 'running' ? 'Running…' : 'Run benchmark'} onPress={run} />
                    {Array.isArray(status) ? status.map(line => <Text key={line} className="text-sm text-foreground">{line}</Text>) : null}
                </View>
                <Bench />
            </ScrollViewContent>
        </ScrollView>
    )
}
