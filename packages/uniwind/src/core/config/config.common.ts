import { ColorScheme, StyleDependency } from '../../common/consts'
import type { GetCSSVariable } from '../../hooks/useCSSVariable/useCSSVariable'
import { getCSSVariable } from '../../hooks/useCSSVariable/useCSSVariable'
import { getHost } from '../host'
import { UniwindListener } from '../listener'
import type { CSSVariables, GenerateStyleSheetsCallback, Insets, ThemeName } from '../types'

const SYSTEM_THEME = 'system' as const

export class UniwindConfigBuilder {
    protected _themes = ['light', 'dark']
    #hasAdaptiveThemes = true
    #currentTheme: ThemeName = ColorScheme.Light
    #colorScheme: ColorScheme | undefined

    protected attachHost() {
        const host = getHost()

        this.applyColorScheme(host.getColorScheme())

        host.onColorSchemeChange(colorScheme => {
            this.applyColorScheme(colorScheme)
            UniwindListener.notify([StyleDependency.ColorScheme])
        })
    }

    // Reads the color scheme again, for a host that could not tell it when it was installed
    // (NitroUI on iOS, before the app's first window exists)
    protected syncColorScheme() {
        const colorScheme = getHost().getColorScheme()

        if (this.applyColorScheme(colorScheme)) {
            UniwindListener.notify([StyleDependency.ColorScheme])
        }
    }

    // Returns whether the color scheme changed
    private applyColorScheme(colorScheme: ColorScheme) {
        const changed = this.#colorScheme !== colorScheme

        this.#colorScheme = colorScheme
        this.onColorSchemeChange(colorScheme)
        this.updateAdaptiveTheme(colorScheme)

        return changed
    }

    private updateAdaptiveTheme(colorScheme: ColorScheme) {
        const prevTheme = this.#currentTheme

        if (this.#hasAdaptiveThemes && prevTheme !== colorScheme) {
            this.#currentTheme = colorScheme
            this.onThemeChange()
            UniwindListener.notify([StyleDependency.Theme])
        }
    }

    get themes() {
        return this._themes as Array<ThemeName>
    }

    get hasAdaptiveThemes() {
        return this.#hasAdaptiveThemes
    }

    get currentTheme(): ThemeName {
        return this.#currentTheme
    }

    // oxlint-disable-next-line typescript/no-redundant-type-constituents
    setTheme(theme: ThemeName | typeof SYSTEM_THEME) {
        const prevTheme = this.#currentTheme
        const prevHasAdaptiveThemes = this.#hasAdaptiveThemes
        const isAdaptiveTheme = ['light', 'dark'].includes(theme)

        try {
            if (theme === SYSTEM_THEME) {
                this.#hasAdaptiveThemes = true
                this.#currentTheme = getHost().getColorScheme()
                getHost().setColorScheme(undefined)

                return
            }

            if (!this._themes.includes(theme)) {
                throw new Error(`Uniwind: You're trying to setTheme to '${theme}', but it was not registered.`)
            }

            this.#hasAdaptiveThemes = false
            this.#currentTheme = theme

            getHost().setColorScheme(isAdaptiveTheme ? this.#currentTheme as ColorScheme : undefined)
        } finally {
            if (prevTheme !== this.#currentTheme) {
                this.onThemeChange()
                UniwindListener.notify([StyleDependency.Theme])
            }

            if (prevHasAdaptiveThemes !== this.#hasAdaptiveThemes) {
                UniwindListener.notify([StyleDependency.AdaptiveThemes])
            }
        }
    }

    // oxlint-disable-next-line typescript/no-unused-vars
    updateCSSVariables(theme: ThemeName, cssVariables: CSSVariables) {
        // noop
    }

    // oxlint-disable-next-line typescript/no-unused-vars
    updateInsets(insets: Insets) {
        // noop
    }

    getCSSVariable = ((variableName: string | Array<string>) => {
        return getCSSVariable(variableName, { scopedTheme: null, rtl: null, variables: null })
    }) as GetCSSVariable

    protected __reinit(_: GenerateStyleSheetsCallback, themes: Array<string>) {
        this._themes = themes
    }

    protected onThemeChange() {
        // noop
    }

    // oxlint-disable-next-line typescript/no-unused-vars
    protected onColorSchemeChange(colorScheme: ColorScheme) {
        // noop
    }
}

export const Uniwind = new UniwindConfigBuilder()
