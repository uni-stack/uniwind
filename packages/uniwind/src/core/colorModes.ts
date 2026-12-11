import {
    modeA98,
    modeHsl,
    modeHwb,
    modeLab,
    modeLch,
    modeLrgb,
    modeOklab,
    modeOklch,
    modeP3,
    modeProphoto,
    modeRec2020,
    modeRgb,
    modeXyz50,
    modeXyz65,
    useMode,
} from 'culori'

export const registerCSSColorModes = () => {
    useMode(modeRgb)
    useMode(modeHsl)
    useMode(modeHwb)
    useMode(modeLab)
    useMode(modeLch)
    useMode(modeOklab)
    useMode(modeOklch)
    useMode(modeP3)
    useMode(modeRec2020)
    useMode(modeA98)
    useMode(modeProphoto)
    useMode(modeXyz50)
    useMode(modeXyz65)
    useMode(modeLrgb)
}
