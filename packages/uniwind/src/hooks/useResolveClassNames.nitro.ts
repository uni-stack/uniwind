import { useMemo } from 'react'
import type { NitroStyles } from '../core/native/finalizeStyles.nitro'
import type { UniwindStyle } from '../core/types'
import { useResolveClassNames as useNativeResolveClassNames } from './useResolveClassNames.native'

// The store keeps NitroUI styles split per component prop, the hook returns them in one object
export const useResolveClassNames = (className: string): UniwindStyle => {
    const { layout, style, props } = useNativeResolveClassNames(className) as unknown as NitroStyles

    return useMemo(() => ({ ...layout, ...style, ...props }) as UniwindStyle, [layout, style, props])
}
