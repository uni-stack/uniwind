import { Dimensions } from 'react-native'
import { buildCSS } from '../src/bundler/artifacts/css'
import { UniwindBundlerConfig } from '../src/bundler/config'
import { compileCSS } from '../src/bundler/css-compiler'
import { Platform } from '../src/common/consts'
import { SAFE_AREA_INSET_BOTTOM, SAFE_AREA_INSET_LEFT, SAFE_AREA_INSET_RIGHT, SAFE_AREA_INSET_TOP, SCREEN_HEIGHT, SCREEN_WIDTH } from './consts'

jest.spyOn(Dimensions, 'get').mockReturnValue({ width: SCREEN_WIDTH, height: SCREEN_HEIGHT, scale: 1, fontScale: 1 })

beforeAll(async () => {
    const bundlerConfig = UniwindBundlerConfig.fromMetroConfig({
        cssEntryFile: './tests/test.css',
    }, Platform.iOS)
    // tests/test.css imports this package's uniwind.css, which npm publishes as it is on disk,
    // so build it like a project without theme variables instead of from the test themes.
    await buildCSS(bundlerConfig.themes, './tests/default.css', './uniwind.css')
    const virtualCode = await compileCSS(bundlerConfig)

    eval(
        `require('../src/platforms/react-native');
        const { Uniwind } = require('../src/core/config/config.native');
        Uniwind.__reinit(rt => ${virtualCode}, ['light', 'dark']);
            Uniwind.updateInsets({
            top: ${SAFE_AREA_INSET_TOP},
            left: ${SAFE_AREA_INSET_LEFT},
            bottom: ${SAFE_AREA_INSET_BOTTOM},
            right: ${SAFE_AREA_INSET_RIGHT},
        });
    `,
    )
})

afterEach(() => {
    const { UniwindStore } = require('../src/core/native')

    UniwindStore.cache = Object.fromEntries(Object.keys(UniwindStore.cache).map(theme => [theme, new Map()]))
})
