import {
    createListDataSource,
    Image,
    List,
    MaskedView,
    NativeMaskedView,
    ScrollView,
    ScrollViewContent,
    TapGestureRecognizer,
    Text,
    TextInput,
    View,
} from 'nitro-ui-renderer'
import { ImageLoader } from 'nitro-ui-renderer/hybrids'
import { type ReactNode, useMemo, useState } from 'react'
import { Uniwind, useUniwind } from 'uniwind'
import './global.css'
import { Weather } from './Weather'

const themes = ['system', 'light', 'dark', 'premium'] as const
const logoScale = 0.625
// The Nitro logo's bars as [x, y, width] in its 384×176 artwork
const logoBars = [
    [136.82, 0, 104.315],
    [316.725, 0, 58.9607],
    [101.291, 20.4023, 282.709],
    [67.2754, 40.8086, 268.347],
    [353.762, 40.8086, 24.189],
    [0, 61.2148, 95.2442],
    [136.82, 61.2148, 53.6694],
    [212.408, 61.2148, 99.0238],
    [113.387, 81.6172, 55.9371],
    [228.283, 81.6172, 61.9843],
    [141.354, 102.023, 49.1339],
    [216.945, 102.023, 55.1812],
    [164.033, 122.426, 26.4567],
    [200.314, 122.426, 44.5985],
    [142.865, 142.828, 74.0788],
    [121.701, 163.234, 38.5512],
] as const

// Solid bars in light and premium, and outlined bars in dark
function NitroLogo() {
    return (
        <View layout={{ width: 384 * logoScale, height: 176 * logoScale }}>
            {logoBars.map(([x, y, width], index) => (
                <View
                    key={index}
                    layout={{ position: 'absolute', left: x * logoScale, top: y * logoScale, width: width * logoScale, height: 8 }}
                    className="rounded-[4px] bg-logo dark:bg-transparent dark:border-2 dark:border-logo"
                />
            ))}
        </View>
    )
}

function ThemeButton({ theme }: { theme: typeof themes[number] }) {
    const { theme: currentTheme, hasAdaptiveThemes } = useUniwind()
    const isSelected = theme === 'system' ? hasAdaptiveThemes : !hasAdaptiveThemes && currentTheme === theme
    const selectTheme = useMemo(() => {
        const gesture = new TapGestureRecognizer()
        gesture.onTap = () => Uniwind.setTheme(theme)
        return [gesture]
    }, [theme])
    return (
        <View gestureRecognizers={selectTheme} className={`flex-1 items-center py-2 rounded-xl ${isSelected ? 'bg-primary' : ''}`}>
            <Text className={isSelected ? 'text-white font-semibold' : 'text-muted'}>{theme}</Text>
        </View>
    )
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

function Demo({ onShowComponents, onShowWeather }: { onShowComponents: () => void; onShowWeather: () => void }) {
    const { theme, hasAdaptiveThemes } = useUniwind()
    return (
        <View className="flex-1 justify-center items-center px-6 bg-background">
            <NitroLogo />
            <Text className="mt-8 text-4xl font-bold text-foreground">NitroUI × Uniwind</Text>
            <Text className="mt-2 text-base text-muted">Tailwind classes on native NitroUI views</Text>
            <View className="mt-8 w-full max-w-md p-5 rounded-3xl bg-card">
                <Text className="text-xs font-semibold text-muted">THEME</Text>
                <View className="flex-row mt-3 p-1 gap-1 rounded-2xl bg-background">
                    {themes.map(option => <ThemeButton key={option} theme={option} />)}
                </View>
                <Text className="mt-3 text-sm text-muted">
                    Active: {theme}
                    {hasAdaptiveThemes ? ' · following system' : ''}
                </Text>
            </View>
            <View className="mt-6 flex-row gap-3">
                <Button label="Components →" onPress={onShowComponents} />
                <Button label="Weather →" onPress={onShowWeather} />
            </View>
        </View>
    )
}

type Example = {
    name: string
    className: string
    note?: string
    render: (className: string) => ReactNode
}

const photo = new ImageLoader(async () => {
    const response = await fetch('https://unsplash.it/128/128')

    if (!response.ok) {
        throw new Error(`Image request failed: ${response.status}`)
    }

    return response.arrayBuffer()
})

const examples: Array<Example> = [
    {
        name: 'View',
        className: 'w-40 h-16 rounded-2xl bg-primary border-4 border-foreground',
        render: className => <View className={className} />,
    },
    {
        name: 'View (active:)',
        className: 'w-40 h-16 rounded-2xl bg-primary active:bg-foreground active:scale-90',
        note: 'Press and hold it',
        render: className => <View className={className} />,
    },
    {
        name: 'Text',
        className: 'text-2xl font-bold text-primary',
        render: className => <Text className={className}>Hello from Text</Text>,
    },
    {
        name: 'TextInput',
        className: 'w-64 h-12 px-4 rounded-xl bg-background border-2 border-primary',
        render: className => <TextInput className={className} placeholder="Type here" />,
    },
    {
        name: 'Image',
        className: 'w-16 h-16 rounded-2xl overflow-hidden bg-primary border-4 border-foreground',
        render: className => <Image className={className} image={photo} />,
    },
    {
        name: 'Image fit and tint',
        className: 'w-24 h-16 rounded-xl overflow-hidden bg-background',
        note: 'object-cover fills the box, object-contain fits inside it, accent-primary tints it',
        render: className => (
            <View className="flex-row gap-3">
                <Image className={`${className} object-cover`} image={photo} />
                <Image className={`${className} object-contain`} image={photo} />
                <Image className={`${className} object-contain accent-primary`} image={photo} />
            </View>
        ),
    },
    {
        name: 'ScrollView',
        className: 'flex-none h-24 w-64 rounded-2xl bg-background border-2 border-primary',
        note: 'Scrolls vertically',
        render: className => (
            <ScrollView className={className}>
                <ScrollViewContent>
                    {['One', 'Two', 'Three', 'Four', 'Five'].map(label => <Text key={label} className="px-4 py-2 text-foreground">{label}</Text>)}
                </ScrollViewContent>
            </ScrollView>
        ),
    },
    {
        name: 'ScrollViewContent',
        className: 'p-4 gap-2 rounded-2xl bg-primary',
        render: className => (
            <View layout={{ width: 256, height: 96 }}>
                <ScrollView>
                    <ScrollViewContent className={className}>
                        <Text className="text-white">Inside a ScrollView</Text>
                        <Text className="text-white">with padding and a gap</Text>
                    </ScrollViewContent>
                </ScrollView>
            </View>
        ),
    },
    {
        name: 'MaskedView',
        className: 'w-64 h-16 p-4 rounded-2xl bg-primary',
        render: className => (
            <MaskedView className={className} maskElement={<View className="flex-1 bg-black" />}>
                <Text className="font-semibold text-white">Masked content</Text>
            </MaskedView>
        ),
    },
    {
        name: 'NativeMaskedView',
        className: 'w-64 h-16 p-4 rounded-2xl bg-primary',
        note: 'The first child is the mask',
        render: className => (
            <NativeMaskedView className={className}>
                <View layout={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }} className="bg-black" />
                <Text className="font-semibold text-white">Masked content</Text>
            </NativeMaskedView>
        ),
    },
    {
        name: 'List',
        className: 'flex-none w-64 h-32 rounded-2xl bg-background border-2 border-primary',
        render: className => <ExampleList className={className} />,
    },
    {
        name: 'Auto sizes',
        className: 'w-auto h-auto max-w-none mx-auto px-4 py-2 rounded-xl bg-primary',
        note: 'Centered, as wide as its text',
        render: className => (
            <View className={className}>
                <Text className="font-semibold text-white">Auto sized</Text>
            </View>
        ),
    },
    {
        name: 'Percent translate',
        className: 'absolute left-1/2 -translate-x-1/2 w-16 h-16 rounded-xl bg-primary',
        note: 'NitroUI has no percent translate, so the square starts at the center instead of being centered',
        render: className => (
            <View className="w-64 h-16 rounded-xl bg-background">
                <View className={className} />
            </View>
        ),
    },
    {
        name: 'Logical sides',
        className: 'self-start ms-8 ps-4 pe-12 py-2 rounded-xl bg-primary',
        note: 'Indented 32, with more padding after the text',
        render: className => (
            <View className={className}>
                <Text className="font-semibold text-white">Start and end</Text>
            </View>
        ),
    },
    {
        name: 'Logical insets',
        className: 'absolute inset-x-2 top-2 bottom-2 rounded-lg bg-primary',
        note: 'Fills the box with an 8 inset on every side',
        render: className => (
            <View className="w-64 h-16 rounded-xl bg-background">
                <View className={className} />
            </View>
        ),
    },
    {
        name: 'Partial corners',
        className: 'w-40 h-16 rounded-t-3xl rounded-b-none bg-primary',
        note: 'Only the top corners are rounded',
        render: className => <View className={className} />,
    },
    {
        name: 'Line clamp',
        className: 'line-clamp-2 text-foreground',
        note: 'Two lines, then an ellipsis',
        render: className => (
            <Text className={className}>
                This text is long enough to wrap onto several lines, but line-clamp-2 cuts it after the second line and ends it with an ellipsis, so
                the rest never shows.
            </Text>
        ),
    },
    {
        name: 'Box shadow',
        className: 'w-40 h-16 rounded-2xl bg-primary shadow-xl shadow-black/50',
        render: className => (
            <View className="p-4">
                <View className={className} />
            </View>
        ),
    },
    {
        name: 'Linear gradient',
        className: 'w-64 h-16 rounded-2xl bg-linear-to-r from-primary via-yellow-400 to-pink-500',
        render: className => <View className={className} />,
    },
    {
        name: 'Breakpoints',
        className: 'w-40 h-16 rounded-2xl bg-primary sm:bg-green-500 md:bg-blue-500 lg:bg-purple-500',
        note: 'Orange below 640 wide, green from 640 (sm), blue from 768 (md), purple from 1024 (lg)',
        render: className => <View className={className} />,
    },
    {
        name: 'Orientation',
        className: 'w-40 h-16 rounded-2xl portrait:bg-primary landscape:bg-blue-500',
        note: 'Orange in portrait, blue in landscape',
        render: className => <View className={className} />,
    },
    {
        name: 'Safe area',
        className: 'pt-safe pb-safe px-4 rounded-2xl bg-primary',
        note: 'Padded by the top and bottom safe-area insets',
        render: className => (
            <View className={className}>
                <Text className="font-semibold text-white">Between the insets</Text>
            </View>
        ),
    },
]

function ExampleList({ className }: { className: string }) {
    const dataSource = useMemo(() => {
        const source = createListDataSource<{ row: string }>()
        source.replaceData(['Row one', 'Row two', 'Row three', 'Row four'].map(label => ({ type: 'row', key: label, data: label })))
        return source
    }, [])
    return (
        <List
            className={className}
            dataSource={dataSource}
            renderers={{ row: ({ item }) => <Text className="px-4 py-2 text-foreground">{item.data}</Text> }}
        />
    )
}

function Components({ onBack }: { onBack: () => void }) {
    return (
        <ScrollView className="flex-1 bg-background">
            <ScrollViewContent className="items-center px-6 py-10 gap-4">
                <View className="w-full max-w-xl flex-row items-center justify-between">
                    <Text className="text-3xl font-bold text-foreground">Components</Text>
                    <Button label="← Demo" onPress={onBack} />
                </View>
                {examples.map(example => (
                    <View key={example.name} className="w-full max-w-xl p-5 gap-3 rounded-3xl bg-card">
                        <Text className="text-lg font-semibold text-foreground">{example.name}</Text>
                        <Text className="text-sm text-muted">className="{example.className}"</Text>
                        {example.note !== undefined && <Text className="text-xs text-muted">{example.note}</Text>}
                        {example.render(example.className)}
                    </View>
                ))}
            </ScrollViewContent>
        </ScrollView>
    )
}

export function App() {
    const [screen, setScreen] = useState<'demo' | 'components' | 'weather'>('demo')
    const showDemo = useMemo(() => () => setScreen('demo'), [])
    const showComponents = useMemo(() => () => setScreen('components'), [])
    const showWeather = useMemo(() => () => setScreen('weather'), [])

    switch (screen) {
        case 'components':
            return <Components onBack={showDemo} />
        case 'weather':
            return <Weather onBack={showDemo} />
        default:
            return <Demo onShowComponents={showComponents} onShowWeather={showWeather} />
    }
}
