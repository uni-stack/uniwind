import { ViewControllerContext } from 'nitro-ui-renderer'
import { use, useLayoutEffect, useMemo } from 'react'
import { UniwindStore } from '../../core/native'
import { type NitroStyles, reportUnsupportedStyles } from '../../core/native/finalizeStyles.nitro'
import type { ComponentState } from '../../core/types'
import { useStyle as useNativeStyle } from '../native/useStyle'
import { getScreen } from './screen'

// The store returns NitroStyles on NitroUI, cached with the class string.
// Safe area utilities use the insets of the closest view controller, the screen the component is on.
// `component` names the NitroUI component for development warnings.
export const useStyle = (className: string | undefined, componentProps: Record<string, any>, state?: ComponentState, component?: string) => {
    'use no memo'
    const screen = getScreen(use(ViewControllerContext))
    const styles = useNativeStyle(className, componentProps, state, screen) as unknown as NitroStyles
    const usesInsets = UniwindStore.usesInsets(className)

    reportUnsupportedStyles(styles, className ?? '', component)

    useLayoutEffect(() => usesInsets ? screen?.watch() : undefined, [screen, usesInsets])

    return styles
}

// Explicit props win over the className. Without them the cached object passes through, so NitroUI skips the update.
export const useMergedProps = <T extends object>(fromClassName: object, explicit: T | undefined) =>
    useMemo(
        () => explicit === undefined ? fromClassName as T : Object.keys(fromClassName).length === 0 ? explicit : { ...fromClassName, ...explicit },
        [fromClassName, explicit],
    )
