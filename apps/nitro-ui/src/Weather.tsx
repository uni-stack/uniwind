import { isLiquidGlassSupported, LiquidGlassContainerView, LiquidGlassView, type LiquidGlassViewProps } from 'nitro-ui-glass'
import { ScrollView, ScrollViewContent, TapGestureRecognizer, Text, View } from 'nitro-ui-renderer'
import { type ReactNode, useMemo } from 'react'

const hours = [
    { time: 'Now', icon: '☀️', temperature: 18 },
    { time: '13', icon: '☀️', temperature: 19 },
    { time: '14', icon: '🌤️', temperature: 19 },
    { time: '15', icon: '⛅️', temperature: 18 },
    { time: '16', icon: '⛅️', temperature: 16 },
    { time: '17', icon: '🌙', temperature: 14 },
]
const days = [
    { day: 'Today', icon: '☀️', low: 9, high: 19 },
    { day: 'Thu', icon: '🌤️', low: 10, high: 20 },
    { day: 'Fri', icon: '🌧️', low: 11, high: 16 },
    { day: 'Sat', icon: '⛈️', low: 8, high: 14 },
    { day: 'Sun', icon: '⛅️', low: 7, high: 15 },
    { day: 'Mon', icon: '☀️', low: 9, high: 21 },
    { day: 'Tue', icon: '☀️', low: 12, high: 22 },
]
const coldest = Math.min(...days.map(day => day.low))
const warmest = Math.max(...days.map(day => day.high))
const details = [
    { label: 'Wind', value: '12 km/h', note: 'NW, gusts 20 km/h' },
    { label: 'UV index', value: '5', note: 'Moderate' },
    { label: 'Humidity', value: '64%', note: 'Dew point 11°' },
    { label: 'Feels like', value: '17°', note: 'Light breeze' },
    { label: 'Sunset', value: '17:24', note: 'Sunrise 7:41' },
    { label: 'Pressure', value: '1016', note: 'hPa, steady' },
]
const tabs = ['☀️ Today', '🗺️ Map', '📍 Cities']
// Android and iOS before 26 render glass as a plain view
const glassBackground = isLiquidGlassSupported ? undefined : '#ffffff26'

type GlassProps = {
    radius: number
    padding?: number
    gap?: number
    interactive?: boolean
    gestureRecognizers?: LiquidGlassViewProps['gestureRecognizers']
    children: ReactNode
}

// LiquidGlassView has no Uniwind wrapper yet, so it takes NitroUI's style and layout props.
// The views around it are sized and shadowed with classes.
function Glass({ radius, padding = 16, gap = 12, interactive, gestureRecognizers, children }: GlassProps) {
    return (
        <LiquidGlassView
            colorScheme="dark"
            interactive={interactive}
            gestureRecognizers={gestureRecognizers}
            style={{ cornerRadius: radius, background: glassBackground }}
            layout={{ padding, gap }}
        >
            {children}
        </LiquidGlassView>
    )
}

function BackButton({ onPress }: { onPress: () => void }) {
    const gestureRecognizers = useMemo(() => {
        const gesture = new TapGestureRecognizer()
        gesture.onTap = onPress
        return [gesture]
    }, [onPress])

    return (
        <Glass radius={20} padding={10} interactive gestureRecognizers={gestureRecognizers}>
            <Text className="px-2 font-semibold text-white">‹ Back</Text>
        </Glass>
    )
}

function Now() {
    return (
        <View className="items-center gap-4 py-6 landscape:flex-row landscape:gap-6 landscape:py-2">
            <View className="w-24 h-24 rounded-full bg-linear-to-br from-yellow-200 via-amber-300 to-orange-500 shadow-2xl shadow-orange-500/70" />
            <View className="items-center landscape:items-start">
                <Text className="text-2xl font-semibold text-white">Lisbon</Text>
                <Text className="text-8xl text-white landscape:text-7xl">18°</Text>
                <Text className="text-lg text-white/80">Sunny · H 19° L 9°</Text>
            </View>
        </View>
    )
}

function Hourly() {
    return (
        <View className="rounded-3xl shadow-lg shadow-black/20">
            <Glass radius={24}>
                <Text className="text-xs font-semibold text-white/70">HOURLY FORECAST</Text>
                <View className="flex-row justify-between">
                    {hours.map(hour => (
                        <View key={hour.time} className="items-center gap-1">
                            <Text className="text-sm font-medium text-white/80">{hour.time}</Text>
                            <Text className="text-xl">{hour.icon}</Text>
                            <Text className="text-base font-semibold text-white">{`${hour.temperature}°`}</Text>
                        </View>
                    ))}
                </View>
            </Glass>
        </View>
    )
}

function Details() {
    return (
        <View className="flex-row flex-wrap gap-3">
            {details.map(detail => (
                <View key={detail.label} className="w-[47%] md:w-[31%] rounded-3xl shadow-lg shadow-black/20">
                    <Glass radius={24} padding={14} gap={4}>
                        <Text className="text-xs font-semibold text-white/70">{detail.label.toUpperCase()}</Text>
                        <Text className="text-2xl font-semibold text-white">{detail.value}</Text>
                        <Text className="text-xs text-white/70">{detail.note}</Text>
                    </Glass>
                </View>
            ))}
        </View>
    )
}

function Forecast() {
    return (
        <View className="rounded-3xl shadow-lg shadow-black/20">
            <Glass radius={24} gap={14}>
                <Text className="text-xs font-semibold text-white/70">7-DAY FORECAST</Text>
                {days.map(day => (
                    <View key={day.day} className="flex-row items-center gap-3">
                        <Text className="w-14 text-base font-medium text-white">{day.day}</Text>
                        <Text className="w-7 text-lg">{day.icon}</Text>
                        <Text className="w-8 text-right text-base text-white/60">{`${day.low}°`}</Text>
                        <View className="flex-1 h-1.5 rounded-full bg-white/20">
                            <View
                                className="absolute top-0 bottom-0 rounded-full bg-linear-to-r from-cyan-300 via-yellow-300 to-orange-400"
                                layout={{
                                    left: `${(day.low - coldest) / (warmest - coldest) * 100}%`,
                                    width: `${(day.high - day.low) / (warmest - coldest) * 100}%`,
                                }}
                            />
                        </View>
                        <Text className="w-8 text-right text-base font-semibold text-white">{`${day.high}°`}</Text>
                    </View>
                ))}
            </Glass>
        </View>
    )
}

function TabBar() {
    return (
        <View className="absolute inset-x-0 bottom-0 items-center pb-safe-offset-3">
            <LiquidGlassContainerView spacing={12} layout={{ flexDirection: 'row', gap: 8 }}>
                {tabs.map(tab => (
                    <Glass key={tab} radius={24} padding={14} interactive>
                        <Text className="px-1 font-semibold text-white">{tab}</Text>
                    </Glass>
                ))}
            </LiquidGlassContainerView>
        </View>
    )
}

export function Weather({ onBack }: { onBack: () => void }) {
    return (
        <View className="flex-1 bg-linear-to-b from-sky-400 via-indigo-500 to-violet-800">
            {/* The content pads for the safe area with classes, so iOS shouldn't add it again */}
            <ScrollView className="flex-1" contentInsetAdjustmentBehavior="never">
                <ScrollViewContent className="gap-5 pt-safe-offset-2 pb-safe-offset-24 ps-safe-or-5 pe-safe-or-5">
                    <View className="flex-row items-center justify-between">
                        <BackButton onPress={onBack} />
                        <Text className="text-sm text-white/70">Updated 12:04</Text>
                    </View>
                    <View className="gap-5 sm:flex-row">
                        <View className="gap-5 sm:flex-1">
                            <Now />
                            <Hourly />
                            <Details />
                        </View>
                        <View className="sm:w-[44%] md:w-[40%]">
                            <Forecast />
                        </View>
                    </View>
                </ScrollViewContent>
            </ScrollView>
            <TabBar />
        </View>
    )
}
