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
setHost(nitroUIHost)
config.attachHost()
