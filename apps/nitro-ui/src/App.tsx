import { Linking, Platform } from 'nitro-ui-core'
import { isLiquidGlassSupported, LiquidGlassView } from 'nitro-ui-glass'
import { createBottomTabNavigator, NavigationContainer } from 'nitro-ui-navigation'
import { Image, TapGestureRecognizer, Text, useColorScheme, View } from 'nitro-ui-renderer'
import { useMemo } from 'react'
import { useCSSVariable, useUniwind } from 'uniwind'
import exploreIcon from './assets/icons/explore.svg'
import homeIcon from './assets/icons/home.svg'
import logo from './assets/logo.svg'
import './global.css'

const Tab = createBottomTabNavigator()
// Android and iOS before 26 have no glass, so buttons get a plain background there.
const buttonBackground = isLiquidGlassSupported ? undefined : 'rgba(120, 120, 128, 0.16)'

function HomeScreen() {
    const colorScheme = useColorScheme()
    const { theme, hasAdaptiveThemes } = useUniwind()
    const primary = useCSSVariable('--color-primary')
    return (
        <View layout={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
            <Image image={logo} layout={{ width: 176, height: 80, marginBottom: 16 }} />
            <Text fontSize={28} color={colorScheme === 'dark' ? 'white' : 'black'}>NitroUI</Text>
            <Text color={0x666666ff} layout={{ marginTop: 8 }}>Edit src/App.tsx to get started.</Text>
            <Text color={0x666666ff} layout={{ marginTop: 8 }}>
                Uniwind theme: {theme}
                {hasAdaptiveThemes ? ' (system)' : ''}
            </Text>
            <Text color={0x666666ff} layout={{ marginTop: 8 }}>--color-primary: {String(primary)}</Text>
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
