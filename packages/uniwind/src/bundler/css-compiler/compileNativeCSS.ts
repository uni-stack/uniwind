import { Logger } from '@/bundler/logger'
import { Platform, UNIWIND_PLATFORM_VARIABLES, UNIWIND_THEME_VARIABLES } from '@/common/consts'
import type { UniwindBundlerConfig } from '../config'
import { addMetaToStylesTemplate, ProcessorBuilder, serializeJSObject } from '../css-processor'

export const compileNativeCSS = (bundlerConfig: UniwindBundlerConfig, tailwindCSS: string) => {
    const Processor = new ProcessorBuilder(bundlerConfig)

    Processor.transform(tailwindCSS)

    const themes = bundlerConfig.themes.map(theme => [theme, Processor.scopedVars[`${UNIWIND_THEME_VARIABLES}${theme}`] ?? {}] as const)
    const variables = new Set(themes.flatMap(([, variables]) => Object.keys(variables)))
    const { platform } = bundlerConfig
    const commonPlatform = platform === Platform.AndroidTV || platform === Platform.AppleTV ? Platform.TV : Platform.Native
    const defaults = {
        ...Processor.vars,
        ...Processor.scopedVars[`${UNIWIND_PLATFORM_VARIABLES}${commonPlatform}`],
        ...Processor.scopedVars[`${UNIWIND_PLATFORM_VARIABLES}${platform}`],
    }

    for (const variable of variables) {
        const fallback = defaults[variable]

        if (fallback !== undefined && fallback !== '"unset"') {
            continue
        }

        for (const [theme, themeVariables] of themes) {
            if (!Object.hasOwn(themeVariables, variable)) {
                Logger.error(`Theme ${theme} is missing variable ${variable}`)
            }
        }
    }

    const stylesheet = serializeJSObject(
        addMetaToStylesTemplate(Processor),
        (key, value) => `"${key}": ${value}`,
    )
    const vars = serializeJSObject(
        Processor.vars,
        (key, value) => `"${key}": vars => ${value}`,
    )
    const scopedVars = Object.fromEntries(
        Object.entries(Processor.scopedVars)
            .map(([scopedVarsName, scopedVars]) => [
                scopedVarsName,
                serializeJSObject(scopedVars, (key, value) => `"${key}": vars => ${value}`),
            ]),
    )
    const serializedScopedVars = Object.entries(scopedVars)
        .map(([scopedVarsName, scopedVars]) => `"${scopedVarsName}": ({ ${scopedVars} }),`)
        .join('')
    const currentColorVar = `currentColor: () => rt.colorScheme === 'dark' ? '#ffffff' : '#000000',`

    return [
        '({',
        `scopedVars: ({ ${serializedScopedVars} }),`,
        `vars: ({ ${currentColorVar} ${vars} }),`,
        `stylesheet: ({ ${stylesheet} }),`,
        '})',
    ].join('')
}
