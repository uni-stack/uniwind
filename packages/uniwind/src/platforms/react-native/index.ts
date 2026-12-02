import { Uniwind as UniwindConfig } from '../../core'
import { setHost } from '../../core/host'
import { reactNativeHost } from './host'

// attachHost is protected to keep it off the public Uniwind API
const config = UniwindConfig as unknown as { attachHost: () => void }

setHost(reactNativeHost)
config.attachHost()

// Defined here, not re-exported, so bundlers cannot skip this module and its host installation
export const Uniwind: typeof UniwindConfig = UniwindConfig
