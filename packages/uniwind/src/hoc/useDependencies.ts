import { useCallback, useLayoutEffect, useReducer } from 'react'
import type { StyleDependency } from '../common/consts'
import { UniwindListener } from '../core/listener'

// Renders again when one of the dependencies changes, also when it changed between the render and the mount
export const useDependencies = (dependencies: Array<StyleDependency>) => {
    const uniqueDependencies = Array.from(new Set(dependencies))
    const dependencySum = uniqueDependencies.reduce((acc, dependency) => {
        acc |= 1 << dependency
        return acc
    }, 0)
    const subscribe = useCallback(
        (callback: () => void) => UniwindListener.subscribe(callback, uniqueDependencies),
        [dependencySum],
    )
    const getSnapshot = useCallback(
        () => UniwindListener.getSnapshot(uniqueDependencies),
        [dependencySum],
    )
    const [snapshot, rerender] = useReducer(getSnapshot, undefined, getSnapshot)

    useLayoutEffect(() => {
        if (getSnapshot() !== snapshot) {
            rerender()
        }

        return subscribe(rerender)
    }, [subscribe, getSnapshot])
}
