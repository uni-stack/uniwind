import { useMemo } from 'react'
import type { NitroStyles } from '../../core/native/finalizeStyles.nitro'
import type { ComponentState } from '../../core/types'
import { useStyle as useNativeStyle } from '../native/useStyle'

// The store returns NitroStyles on NitroUI, cached with the class string
export const useStyle = (className: string | undefined, componentProps: Record<string, any>, state?: ComponentState) =>
    useNativeStyle(className, componentProps, state) as unknown as NitroStyles

// Explicit props win over the className. Without them the cached object passes through, so NitroUI skips the update.
export const useMergedProps = <T extends object>(fromClassName: object, explicit: T | undefined) =>
    useMemo(
        () => explicit === undefined ? fromClassName as T : Object.keys(fromClassName).length === 0 ? explicit : { ...fromClassName, ...explicit },
        [fromClassName, explicit],
    )
