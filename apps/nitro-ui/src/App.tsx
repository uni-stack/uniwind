import { TapGestureRecognizer, Text, View } from 'nitro-ui-renderer'
import { useMemo } from 'react'
import { Uniwind, useUniwind } from 'uniwind'
import './global.css'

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

export function App() {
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
        </View>
    )
}
