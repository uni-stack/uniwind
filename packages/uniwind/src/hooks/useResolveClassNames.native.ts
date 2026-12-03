import { useLayoutEffect, useReducer } from 'react'
import { useUniwindContext } from '../core/context'
import { UniwindListener } from '../core/listener'
import { UniwindStore } from '../core/native'
import type { UniwindStyle } from '../core/types'

export const useResolveClassNames = (className: string): UniwindStyle => {
    const uniwindContext = useUniwindContext()
    const [uniwindState, recreate] = useReducer(
        () => UniwindStore.getStyles(className, undefined, undefined, uniwindContext),
        undefined,
        () => UniwindStore.getStyles(className, undefined, undefined, uniwindContext),
    )

    useLayoutEffect(() => {
        if (className !== '') {
            recreate()
        }
    }, [className, uniwindContext])

    useLayoutEffect(() => {
        if (uniwindState.dependencies.length > 0) {
            const dispose = UniwindListener.subscribe(recreate, uniwindState.dependencies)

            return dispose
        }
    }, [uniwindState.dependencySum, className])

    return uniwindState.styles
}
