import type { ComponentState } from '../../core/types'
import { useStyle as useNativeStyle } from '../native/useStyle'
import { toNitroStyle } from './toNitroStyle'

export const useStyle = (className: string | undefined, componentProps: Record<string, any>, state?: ComponentState) =>
    toNitroStyle(useNativeStyle(className, componentProps, state))

// Explicit props win over the className
export const mergeProps = <T extends object>(fromClassName: object, explicit: T | undefined) =>
    Object.keys(fromClassName).length === 0 ? explicit : { ...fromClassName, ...explicit } as T
