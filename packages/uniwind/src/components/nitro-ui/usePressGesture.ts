import { GestureRecognizerState, LongPressGestureRecognizer, type ViewProps } from 'nitro-ui-renderer'
import { useMemo, useState } from 'react'

// NitroUI has no press events, so a long press that begins on touch down tracks the pressed state.
// It is attached only for `active:` classes, as it can take touches from other recognizers.
export const usePressGesture = (className: string | undefined, gestureRecognizers: ViewProps['gestureRecognizers']) => {
    const hasActiveVariant = className?.includes('active:') ?? false
    const [isPressed, setIsPressed] = useState(false)
    const pressGesture = useMemo(() => {
        if (!hasActiveVariant) {
            return undefined
        }

        const gesture = new LongPressGestureRecognizer()

        gesture.minimumPressDuration = 0
        gesture.onLongPress = recognizer => {
            switch (recognizer.state) {
                case GestureRecognizerState.Began:
                    setIsPressed(true)
                    break
                case GestureRecognizerState.Ended:
                case GestureRecognizerState.Cancelled:
                case GestureRecognizerState.Failed:
                    setIsPressed(false)
                    break
                default:
                    break
            }
        }

        return gesture
    }, [hasActiveVariant])
    // A new array would reattach the recognizers and cancel the press in progress
    const allGestureRecognizers = useMemo(
        () => pressGesture === undefined ? gestureRecognizers : [pressGesture, ...gestureRecognizers ?? []],
        [pressGesture, gestureRecognizers],
    )

    return {
        isPressed: pressGesture !== undefined && isPressed,
        gestureRecognizers: allGestureRecognizers,
    }
}
