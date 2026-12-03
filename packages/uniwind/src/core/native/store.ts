import { Orientation, Platform as UniwindPlatform, StyleDependency, UNIWIND_PLATFORM_VARIABLES, UNIWIND_THEME_VARIABLES } from '../../common/consts'
import { getHost } from '../host'
import { UniwindListener } from '../listener'
import type {
    ComponentState,
    GenerateStyleSheetsCallback,
    Style,
    StyleSheets,
    ThemeName,
    UniwindContextType,
    UniwindScreen,
    Var,
    Vars,
} from '../types'
import { finalizeStyles } from './finalizeStyles'
import { getScopedVars } from './native-utils'
import { UniwindRuntime } from './runtime'

type StylesResult = {
    styles: Record<string, any>
    dependencies: Array<StyleDependency>
    dependencySum: number
}

const emptyState: StylesResult = { styles: finalizeStyles({}), dependencies: [], dependencySum: 0 }

class UniwindStoreBuilder {
    runtime = UniwindRuntime
    vars = {} as Record<ThemeName, Vars>
    private stylesheet = {} as StyleSheets
    private cache = {} as Record<ThemeName, Map<string, StylesResult>>
    // Data attributes read by each class string with data variants, filled by resolveStyles
    private dataAttributeNames = new Map<string, Array<string>>()
    // Class strings that read the safe area, filled by resolveStyles
    private insetClassNames = new Set<string>()

    getStyles(
        className: string | undefined,
        componentProps: Record<string, any> | undefined,
        state: ComponentState | undefined,
        uniwindContext: UniwindContextType,
        // Resolves safe area utilities with this screen's insets instead of the runtime's
        screen?: UniwindScreen,
    ): StylesResult {
        if (className === undefined || className === '') {
            return emptyState
        }

        const isScopedTheme = uniwindContext.scopedTheme !== null
        const baseCacheKey = `${className}${state?.isDisabled ?? false}${state?.isFocused ?? false}${state?.isPressed ?? false}${isScopedTheme}${
            uniwindContext.rtl ?? ''
        }${uniwindContext.variables?.__uniwindVariablesCacheKey ?? ''}`
        const cache = this.cache[uniwindContext.scopedTheme ?? this.runtime.currentThemeName]

        if (!cache) {
            return emptyState
        }

        const cacheKey = baseCacheKey + this.getDataAttributesCacheKey(className, componentProps) + this.getInsetsCacheKey(className, screen)

        if (cache.has(cacheKey)) {
            return cache.get(cacheKey)!
        }

        const result = this.resolveStylesOnScreen(className, componentProps, state, uniwindContext, screen)
        // The first resolve of a class string fills in its data attribute names and whether it reads the safe area,
        // which changes its key
        const storeKey = baseCacheKey + this.getDataAttributesCacheKey(className, componentProps) + this.getInsetsCacheKey(className, screen)

        cache.set(storeKey, result)
        UniwindListener.subscribe(
            () => cache.delete(storeKey),
            result.dependencies,
            { once: true },
        )

        return result
    }

    // Known once the class string has been resolved
    usesInsets(className: string | undefined) {
        return className !== undefined && this.insetClassNames.has(className)
    }

    // Screens with equal insets share an entry, and so do class strings that don't read the safe area
    private getInsetsCacheKey(className: string, screen: UniwindScreen | undefined) {
        if (screen === undefined || !this.insetClassNames.has(className)) {
            return ''
        }

        const { top, right, bottom, left } = screen.insets

        return `|insets:${top},${right},${bottom},${left}`
    }

    // The generated stylesheet reads the safe area from the runtime, so the screen's insets stand in for it
    private resolveStylesOnScreen(
        classNames: string,
        componentProps: Record<string, any> | undefined,
        state: ComponentState | undefined,
        uniwindContext: UniwindContextType,
        screen: UniwindScreen | undefined,
    ) {
        if (screen === undefined) {
            return this.resolveStyles(classNames, componentProps, state, uniwindContext)
        }

        const runtimeInsets = this.runtime.insets

        this.runtime.insets = screen.insets

        try {
            return this.resolveStyles(classNames, componentProps, state, uniwindContext)
        } finally {
            this.runtime.insets = runtimeInsets
        }
    }

    private getDataAttributesCacheKey(className: string, componentProps: Record<string, any> | undefined) {
        const names = this.dataAttributeNames.get(className)

        return names === undefined ? '' : JSON.stringify(names.map(name => componentProps?.[name] ?? null))
    }

    reinit = (generateStyleSheetCallback: GenerateStyleSheetsCallback, themes: Array<string>) => {
        const config = generateStyleSheetCallback(this.runtime)
        const { scopedVars, stylesheet, vars } = config
        const platform = getHost().platform
        const commonPlatform = platform.includes('tv') ? UniwindPlatform.TV : UniwindPlatform.Native
        const commonPlatformVars = scopedVars[`${UNIWIND_PLATFORM_VARIABLES}${commonPlatform}`]
        const platformVars = scopedVars[`${UNIWIND_PLATFORM_VARIABLES}${platform}`]

        if (commonPlatformVars) {
            Object.assign(vars, commonPlatformVars)
        }

        if (platformVars) {
            Object.assign(vars, platformVars)
        }

        this.stylesheet = stylesheet
        this.vars = Object.fromEntries(themes.map(theme => {
            const clonedVars = Object.create(vars) as Vars
            const themeVars = scopedVars[`${UNIWIND_THEME_VARIABLES}${theme}`]

            if (themeVars) {
                Object.assign(clonedVars, themeVars)
            }

            // Internal metadata inherits through scoped and inline variable overlays.
            clonedVars.__uniwindThemeName = theme

            return [theme, clonedVars]
        }))
        this.cache = Object.fromEntries(themes.map(theme => [theme, new Map()]))
        this.dataAttributeNames = new Map()
        this.insetClassNames = new Set()

        if (__DEV__) {
            UniwindListener.notifyAll()
        }
    }

    attachHost() {
        const host = getHost()

        this.updateWindow(host.getWindow())
        this.runtime.colorScheme = host.getColorScheme()
        this.runtime.hairlineWidth = host.hairlineWidth
        this.runtime.rtl = host.isRTL()

        host.onWindowChange(window => {
            const orientationChanged = this.updateWindow(window)

            UniwindListener.notify([
                ...orientationChanged ? [StyleDependency.Orientation] : [],
                StyleDependency.Dimensions,
            ])
        })
    }

    private updateWindow(window: { width: number; height: number }) {
        const newOrientation = window.width > window.height ? Orientation.Landscape : Orientation.Portrait
        const orientationChanged = this.runtime.orientation !== newOrientation

        this.runtime.screen = {
            width: window.width,
            height: window.height,
        }
        this.runtime.orientation = newOrientation

        return orientationChanged
    }

    private resolveStyles(
        classNames: string,
        componentProps: Record<string, any> | undefined,
        state: ComponentState | undefined,
        uniwindContext: UniwindContextType,
    ) {
        const resultGetters = {} as Record<string, Var>
        const theme = uniwindContext.scopedTheme ?? this.runtime.currentThemeName
        // At this point we're sure that theme is correct
        const themeVars = this.vars[theme]!
        // Overlay scoped variables onto a prototype-chained clone so unset vars fall through to the theme
        let vars = uniwindContext.variables === null
            ? themeVars
            : Object.assign(
                Object.create(themeVars) as Vars,
                getScopedVars(uniwindContext.variables),
            )
        const originalVars = vars
        const dependencies = new Set<StyleDependency>()
        let dependencySum = 0
        const bestRanks = new Map<string, number>()
        const isScopedTheme = uniwindContext.scopedTheme !== null
        let dataAttributeNames: Set<string> | null = null
        const classNameTokens = classNames.includes('\n')
            ? classNames.split(/\s+/).filter(Boolean)
            : classNames.split(' ')

        for (const className of classNameTokens) {
            if (!(className in this.stylesheet)) {
                continue
            }

            for (const style of this.stylesheet[className] as Array<Style>) {
                if (style.dependencies) {
                    style.dependencies.forEach(dep => {
                        if (dep === StyleDependency.Theme && isScopedTheme) {
                            return
                        }

                        dependencies.add(dep)
                        dependencySum |= 1 << dep
                    })
                }

                if (style.dataAttributeNames !== null) {
                    dataAttributeNames ??= new Set()
                    style.dataAttributeNames.forEach(name => dataAttributeNames!.add(name))
                }

                if (!style.matches(this.runtime, uniwindContext, componentProps, state, vars)) {
                    continue
                }

                for (const [property, valueGetter] of style.entries) {
                    const rank = style.importantProperties.includes(property) ? style.importantComplexity : style.complexity
                    const previousRank = bestRanks.get(property)

                    if (previousRank !== undefined && previousRank > rank) {
                        continue
                    }

                    if (property[0] === '-') {
                        // Clone vars object if we are adding inline variables
                        if (vars === originalVars) {
                            vars = Object.create(originalVars)
                        }

                        vars[property] = valueGetter
                    } else {
                        resultGetters[property] = valueGetter
                    }

                    bestRanks.set(property, rank)
                }
            }
        }

        const result = Object.fromEntries(
            Object.entries(resultGetters).map(([property, valueGetter]) => [property, valueGetter(vars)]),
        ) as Record<string, any>

        if (dataAttributeNames !== null) {
            this.dataAttributeNames.set(classNames, Array.from(dataAttributeNames))
        }

        if (dependencies.has(StyleDependency.Insets)) {
            this.insetClassNames.add(classNames)
        }

        return {
            styles: finalizeStyles(result),
            dependencies: Array.from(dependencies),
            dependencySum,
        }
    }
}

export const UniwindStore = new UniwindStoreBuilder()
