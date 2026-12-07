import { Application, processColor } from 'nitro-ui-renderer'
import { Uniwind } from '../../core'
import { setHost } from '../../core/host'
import { nitroCapabilities } from '../../core/native/finalizeStyles.nitro'
import { nitroUIHost } from './host'

// attachHost is protected to keep it off the public Uniwind API
const config = Uniwind as unknown as { attachHost: () => void }

nitroCapabilities.shadows = Application.supportsShadows
nitroCapabilities.isColor = value => {
    try {
        processColor(value as string)

        return true
    } catch {
        return false
    }
}
// In development, a color scheme forced by a theme outlives a reload of the JavaScript runtime, which starts on the
// system theme. Only then, so an app that sets NitroUI's color scheme at startup keeps it. Before setHost, which
// applies a theme set before the host was installed.
if (__DEV__) {
    nitroUIHost.setColorScheme(undefined)
}
setHost(nitroUIHost)
config.attachHost()
