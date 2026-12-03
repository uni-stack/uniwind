import { Uniwind } from '../../core'
import { setHost } from '../../core/host'
import { nitroUIHost } from './host'

// attachHost is protected to keep it off the public Uniwind API
const config = Uniwind as unknown as { attachHost: () => void }

setHost(nitroUIHost)
// In development, a color scheme forced by a theme outlives a reload of the JavaScript runtime, which starts on the
// system theme. Only then, so an app that sets NitroUI's color scheme at startup keeps it.
if (__DEV__) {
    nitroUIHost.setColorScheme(undefined)
}
config.attachHost()
