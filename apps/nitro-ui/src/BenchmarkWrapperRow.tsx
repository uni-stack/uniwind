// @uniwind-no-compile: these rows keep Uniwind's View and Text wrapper components, to compare with the compiled ones
import { Text, View } from 'nitro-ui-renderer'

export const DESCRIPTION = 'A row with a title and a description.'

export function WrapperRow({ index }: { index: number; tick: number }) {
    'use no memo'

    return (
        <View className="p-4 gap-1 bg-card rounded-2xl">
            <Text className="text-[17px] font-semibold text-foreground">{`Row ${index}`}</Text>
            <Text className="text-sm leading-[19px] text-muted">{DESCRIPTION}</Text>
        </View>
    )
}
