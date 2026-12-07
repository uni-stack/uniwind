import { type ColorScheme, StyleDependency } from '../../common/consts'
import { UniwindListener } from '../listener'
import { Logger } from '../logger'
import { UniwindStore } from '../native'
import { createVarGetter } from '../native/native-utils'
import type { CSSVariables, GenerateStyleSheetsCallback, Insets, ThemeName } from '../types'
import { UniwindConfigBuilder as UniwindConfigBuilderBase } from './config.common'

class UniwindConfigBuilder extends UniwindConfigBuilderBase {
    private stylesFingerprint: string | undefined

    protected attachHost() {
        UniwindStore.attachHost()
        super.attachHost()
        // The runtime keeps its own copy of the theme, so sync it once the config has settled on one
        UniwindStore.runtime.currentThemeName = this.currentTheme
    }

    updateCSSVariables(theme: ThemeName, variables: CSSVariables) {
        Object.entries(variables).forEach(([varName, varValue]) => {
            if (!varName.startsWith('--') && __DEV__) {
                Logger.error(`CSS variable name must start with "--", instead got: ${varName}`)

                return
            }

            UniwindStore.vars[theme] ??= {}
            UniwindStore.vars[theme][varName] = createVarGetter(varValue)
        })

        UniwindListener.notify([StyleDependency.Variables])
    }

    updateInsets(insets: Insets) {
        UniwindStore.runtime.insets.bottom = insets.bottom ?? 0
        UniwindStore.runtime.insets.top = insets.top ?? 0
        UniwindStore.runtime.insets.left = insets.left ?? 0
        UniwindStore.runtime.insets.right = insets.right ?? 0
        UniwindListener.notify([StyleDependency.Insets])
    }

    protected __reinit(
        generateStyleSheetCallback: GenerateStyleSheetsCallback,
        themes: Array<string>,
        stylesFingerprint?: string,
    ) {
        if (__DEV__ && stylesFingerprint !== undefined && stylesFingerprint === this.stylesFingerprint) {
            return
        }

        super.__reinit(generateStyleSheetCallback, themes)
        UniwindStore.reinit(generateStyleSheetCallback, themes)
        this.stylesFingerprint = stylesFingerprint
    }

    protected onThemeChange() {
        UniwindStore.runtime.currentThemeName = this.currentTheme
    }

    protected onColorSchemeChange(colorScheme: ColorScheme) {
        UniwindStore.runtime.colorScheme = colorScheme
    }
}

export const Uniwind = new UniwindConfigBuilder()
