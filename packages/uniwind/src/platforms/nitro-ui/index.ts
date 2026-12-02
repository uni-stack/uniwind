import { Uniwind } from '../../core'
import { setHost } from '../../core/host'
import { nitroUIHost } from './host'

// attachHost is protected to keep it off the public Uniwind API
const config = Uniwind as unknown as { attachHost: () => void }

setHost(nitroUIHost)
config.attachHost()
