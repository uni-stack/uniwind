import React, { useMemo } from 'react'
import { UniwindContext, useUniwindContext } from '../../core/context'
import type { UniwindContextType } from '../../core/types'

type LayoutDirectionProps = {
    rtl?: boolean
}

// NitroUI has no layout direction for views yet, so this only scopes RTL variants to the subtree
export const LayoutDirection: React.FC<React.PropsWithChildren<LayoutDirectionProps>> = ({ rtl, children }) => {
    const uniwindContext = useUniwindContext()
    const value = useMemo<UniwindContextType>(
        () => rtl === undefined ? uniwindContext : { ...uniwindContext, rtl },
        [uniwindContext, rtl],
    )

    return (
        <UniwindContext.Provider value={value}>
            {children}
        </UniwindContext.Provider>
    )
}
