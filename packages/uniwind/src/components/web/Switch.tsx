import type { SwitchProps } from 'react-native'
import { Switch as RNSwitch } from 'react-native'
import { copyComponentProperties } from '../utils'
import { generateDataSet } from './generateDataSet'
import { toRNWClassName } from './rnw'
import { useUniwindAccent } from './useUniwindAccent'

export const Switch = copyComponentProperties(RNSwitch, (props: SwitchProps) => {
    const trackColorOn = useUniwindAccent(props.trackColorOnClassName)
    const trackColorOff = useUniwindAccent(props.trackColorOffClassName)
    const thumbColor = useUniwindAccent(props.thumbColorClassName)
    const trackColorTrue = props.trackColor?.true ?? trackColorOn
    const trackColorFalse = props.trackColor?.false ?? trackColorOff
    const trackColor = trackColorTrue === undefined && trackColorFalse === undefined
        ? undefined
        : { true: trackColorTrue, false: trackColorFalse }

    return (
        <RNSwitch
            {...props}
            style={[toRNWClassName(props.className), props.style]}
            thumbColor={props.thumbColor ?? thumbColor}
            trackColor={trackColor}
            dataSet={generateDataSet(props)}
        />
    )
})

export default Switch
