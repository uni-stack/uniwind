import { useLayoutEffect, useReducer } from 'react'
import { useUniwindContext } from '../../core/context'
import { UniwindListener } from '../../core/listener'
import { UniwindStore } from '../../core/native'
import type { ComponentState, UniwindScreen } from '../../core/types'

export const useStyle = (className: string | undefined, componentProps: Record<string, any>, state?: ComponentState, screen?: UniwindScreen) => {
    'use no memo'
    const uniwindContext = useUniwindContext()
    const [_, rerender] = useReducer(() => ({}), {})
    const styleState = UniwindStore.getStyles(className, componentProps, state, uniwindContext, screen)

    const renderedSnapshot = UniwindListener.getSnapshot(styleState.dependencies)

    useLayoutEffect(() => {
        if (__DEV__ || styleState.dependencies.length > 0) {
            const dispose = UniwindListener.subscribe(rerender, styleState.dependencies)

            // Activity and Suspense can reconnect effects without rendering.
            if (renderedSnapshot !== UniwindListener.getSnapshot(styleState.dependencies)) {
                rerender()
            }

            return dispose
        }
    }, [styleState.dependencySum])

    return styleState.styles
}
