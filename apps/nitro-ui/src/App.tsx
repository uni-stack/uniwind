import { Linking, Platform } from 'nitro-ui-core'
import { isLiquidGlassSupported, LiquidGlassView } from 'nitro-ui-glass'
import { createBottomTabNavigator, NavigationContainer } from 'nitro-ui-navigation'
import { Image, TapGestureRecognizer, Text, useColorScheme, View } from 'nitro-ui-renderer'
import { useMemo } from 'react'
import { Uniwind, useUniwind } from 'uniwind'
import exploreIcon from './assets/icons/explore.svg'
import homeIcon from './assets/icons/home.svg'
import logo from './assets/logo.svg'
import './global.css'

const Tab = createBottomTabNavigator()
const themes = ['system', 'light', 'dark', 'premium'] as const
// Android and iOS before 26 have no glass, so buttons get a plain background there.
const buttonBackground = isLiquidGlassSupported ? undefined : 'rgba(120, 120, 128, 0.16)'

function ThemeButton({ theme }: { theme: typeof themes[number] }) {
    const { theme: currentTheme, hasAdaptiveThemes } = useUniwind()
    const isSelected = theme === 'system' ? hasAdaptiveThemes : !hasAdaptiveThemes && currentTheme === theme
    const selectTheme = useMemo(() => {
        const gesture = new TapGestureRecognizer()
        gesture.onTap = () => Uniwind.setTheme(theme)
        return [gesture]
    }, [theme])
    return (
        <View gestureRecognizers={selectTheme} className={isSelected ? 'px-3 py-2 rounded-lg bg-primary' : 'px-3 py-2 rounded-lg bg-gray-500/20'}>
            <Text className={isSelected ? 'text-white font-semibold' : 'text-gray-500'}>{theme}</Text>
        </View>
    )
}

function HomeScreen() {
    const { theme, hasAdaptiveThemes } = useUniwind()
    return (
        <View className="flex-1 justify-center items-center bg-background">
            <Image image={logo} className="w-44 h-20 mb-4" />
            <Text className="text-3xl font-bold text-black dark:text-white">NitroUI</Text>
            <Text className="mt-2 text-gray-500">Edit src/App.tsx to get started.</Text>
            <Text className="mt-2 text-gray-500">
                Uniwind theme: {theme}
                {hasAdaptiveThemes ? ' (system)' : ''}
            </Text>
            <View className="mt-4 px-5 py-3 rounded-xl bg-primary active:opacity-50">
                <Text className="text-white font-semibold">Press me</Text>
            </View>
            <View className="flex-row gap-2 mt-4">
                {themes.map(theme => <ThemeButton key={theme} theme={theme} />)}
            </View>
        </View>
    )
}

function ExploreScreen() {
    const colorScheme = useColorScheme()
    const openDocs = useMemo(() => {
        const gesture = new TapGestureRecognizer()
        gesture.onTap = () => {
            Linking.openURL('https://nitro-ui.com').catch(console.error)
        }
        return [gesture]
    }, [])
    return (
        <View layout={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
            <Text color={0x666666ff}>Add screens in src/App.tsx.</Text>
            <LiquidGlassView
                interactive
                style={{ cornerRadius: 22, background: buttonBackground }}
                layout={{ marginTop: 16, paddingVertical: 12, paddingHorizontal: 20 }}
                gestureRecognizers={openDocs}
            >
                <Text color={colorScheme === 'dark' ? 'white' : 'black'}>Read the docs</Text>
            </LiquidGlassView>
        </View>
    )
}

export function App() {
    return (
        <NavigationContainer>
            <Tab.Navigator>
                <Tab.Screen
                    name="Home"
                    component={HomeScreen}
                    options={{ tabBarIcon: Platform.select({ ios: { sfSymbol: 'house' }, android: homeIcon }) }}
                />
                <Tab.Screen
                    name="Explore"
                    component={ExploreScreen}
                    options={{ tabBarIcon: Platform.select({ ios: { sfSymbol: 'safari' }, android: exploreIcon }) }}
                />
            </Tab.Navigator>
        </NavigationContainer>
    )
}
