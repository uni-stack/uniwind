import { Platform } from 'nitro-ui-core'
import { beforeEach, describe, expect, it, render, waitFor } from 'nitro-ui-harness'
import {
    Appearance,
    Image,
    processColor,
    ScrollView,
    ScrollViewContent,
    Text,
    View,
    ViewController,
    ViewControllerContext,
    type ViewRef,
} from 'nitro-ui-renderer'
import type { ImageView, Label } from 'nitro-ui-renderer/hybrids'
import { Component, type ReactNode } from 'react'
import { ScopedTheme, Uniwind, useCSSVariable, withUniwind } from 'uniwind'
import '../global.css'

// These tests run inside the app and read the state of real native views.

type Frame = ReturnType<ViewRef['getFrame']>

// Android snaps frames to whole pixels, so a size can be a fraction of a point off
const frameOf = (ref: { current: ViewRef | null }): Frame | undefined => {
    const frame = ref.current?.getFrame()

    return frame && { x: Math.round(frame.x), y: Math.round(frame.y), width: Math.round(frame.width), height: Math.round(frame.height) }
}

const createRef = <T,>() => ({ current: null as T | null })

class Boundary extends Component<{ onError: (error: Error) => void; children: ReactNode }, { failed: boolean }> {
    state = { failed: false }

    static getDerivedStateFromError() {
        return { failed: true }
    }

    componentDidCatch(error: Error) {
        this.props.onError(error)
    }

    render() {
        return this.state.failed ? null : this.props.children
    }
}

// Renders an element and returns the error it threw while rendering or committing, if any
const renderSafely = async (element: ReactNode) => {
    const result = { error: null as Error | null }

    await render(
        <Boundary
            onError={error => {
                result.error = error
            }}
        >
            {element}
        </Boundary>,
    )

    return result
}

beforeEach(() => {
    Uniwind.setTheme('light')
})

describe('layout', () => {
    it('sizes a view and pads its child', async () => {
        const outer = createRef<ViewRef>()
        const inner = createRef<ViewRef>()

        await render(
            <View ref={outer} className="w-30 h-15 p-2">
                <View ref={inner} className="flex-1" />
            </View>,
        )

        expect(frameOf(outer)).toEqual(expect.objectContaining({ width: 120, height: 60 }))
        expect(frameOf(inner)).toEqual({ x: 8, y: 8, width: 104, height: 44 })
    })

    it('lays out a row with a gap', async () => {
        const second = createRef<ViewRef>()

        await render(
            <View className="flex-row gap-2">
                <View className="w-10 h-10" />
                <View ref={second} className="w-10 h-10" />
            </View>,
        )

        expect(frameOf(second)).toEqual({ x: 48, y: 0, width: 40, height: 40 })
    })

    it('positions an absolute view with inset and percent sizes', async () => {
        const fill = createRef<ViewRef>()
        const half = createRef<ViewRef>()

        await render(
            <View className="w-40 h-20">
                <View ref={fill} className="absolute inset-0" />
                <View ref={half} className="absolute top-2 left-4 w-1/2 h-1/2" />
            </View>,
        )

        expect(frameOf(fill)).toEqual({ x: 0, y: 0, width: 160, height: 80 })
        expect(frameOf(half)).toEqual({ x: 16, y: 8, width: 80, height: 40 })
    })

    it('lets explicit layout and style props win over className', async () => {
        const view = createRef<ViewRef>()

        await render(<View ref={view} className="w-10 h-10 bg-[#ff0000]" layout={{ width: 64 }} style={{ background: '#0000ff' }} />)

        expect(frameOf(view)).toEqual(expect.objectContaining({ width: 64, height: 40 }))
        expect(view.current?.backgroundColor).toBe(processColor('#0000ff'))
    })

    it('maps logical margins and insets to left and right', async () => {
        const inner = createRef<ViewRef>()
        const inset = createRef<ViewRef>()

        await render(
            <View className="w-40 h-20">
                <View ref={inner} className="ms-4 w-10 h-10" />
                <View ref={inset} className="absolute inset-x-2 inset-y-4" />
            </View>,
        )

        expect(frameOf(inner)).toEqual(expect.objectContaining({ x: 16 }))
        expect(frameOf(inset)).toEqual({ x: 8, y: 16, width: 144, height: 48 })
    })

    it('styles the content of a scroll view', async () => {
        const content = createRef<ViewRef>()
        const inner = createRef<ViewRef>()

        await render(
            <ScrollView className="w-40 h-20">
                <ScrollViewContent ref={content} className="p-4 bg-[#ff0000]">
                    <View ref={inner} className="h-10" />
                </ScrollViewContent>
            </ScrollView>,
        )

        expect(content.current?.backgroundColor).toBe(processColor('#ff0000'))
        expect(frameOf(inner)).toEqual({ x: 16, y: 16, width: 128, height: 40 })
    })
})

describe('style', () => {
    it('applies background, opacity and corner radius', async () => {
        const view = createRef<ViewRef>()

        await render(<View ref={view} className="w-10 h-10 bg-[#ff0000] opacity-50 rounded-lg" />)

        expect(view.current?.backgroundColor).toBe(processColor('#ff0000'))
        expect(view.current?.opacity).toBe(0.5)
        expect(view.current?.cornerRadius).toBe(8)
    })

    it('applies a border', async () => {
        const view = createRef<ViewRef>()

        await render(<View ref={view} className="w-10 h-10 border-2 border-[#00ff00]" />)

        expect(view.current?.borderWidth).toBe(2)
        expect(view.current?.borderColor).toBe(processColor('#00ff00'))
    })

    it('rounds only the top corners', async () => {
        const view = createRef<ViewRef>()

        await render(<View ref={view} className="w-10 h-10 rounded-t-lg" />)

        expect(view.current?.cornerRadius).toBe(8)
        expect([...view.current?.maskedCorners ?? []].sort()).toEqual(['topLeft', 'topRight'])
    })

    it('makes a pill with rounded-full', async () => {
        const view = createRef<ViewRef>()

        await render(<View ref={view} className="w-20 h-10 rounded-full" />)

        expect(view.current?.cornerRadius).toBeGreaterThanOrEqual(20)
    })

    it('applies transforms', async () => {
        const view = createRef<ViewRef>()

        await render(<View ref={view} className="w-10 h-10 translate-x-4 translate-y-2 scale-50 rotate-45" />)

        expect(view.current?.translation).toEqual(expect.objectContaining({ x: 16, y: 8 }))
        expect(view.current?.scale).toEqual(expect.objectContaining({ x: 0.5, y: 0.5 }))
        // The native view stores radians, so the degrees read back are a rounding error off
        expect(view.current?.rotation).toBeCloseTo(45)
    })
})

describe('text', () => {
    it('passes typography to Text props', async () => {
        const label = createRef<Label>()

        await render(<Text ref={label} className="text-lg font-semibold text-[#ff0000] text-center leading-7">Hello</Text>)

        expect(label.current?.fontSize).toBe(18)
        expect(label.current?.fontWeight).toBe('semibold')
        expect(label.current?.color).toBe(processColor('#ff0000'))
        expect(label.current?.textAlign).toBe('center')
        expect(label.current?.lineHeight).toBe(28)
    })

    it('lets explicit Text props win over className', async () => {
        const label = createRef<Label>()

        await render(<Text ref={label} className="text-lg text-[#ff0000]" fontSize={30}>Hello</Text>)

        expect(label.current?.fontSize).toBe(30)
        expect(label.current?.color).toBe(processColor('#ff0000'))
    })

    it('limits lines with line-clamp', async () => {
        const label = createRef<Label>()

        await render(<Text ref={label} className="line-clamp-2">Hello</Text>)

        expect(label.current?.numberOfLines).toBe(2)
    })
})

describe('themes', () => {
    it('repaints theme colors when the theme changes', async () => {
        const view = createRef<ViewRef>()

        await render(<View ref={view} className="w-10 h-10 bg-background" />)
        expect(view.current?.backgroundColor).toBe(processColor('#f5f5f7'))

        Uniwind.setTheme('dark')
        await waitFor(() => expect(view.current?.backgroundColor).toBe(processColor('#0a0a0a')))

        Uniwind.setTheme('premium')
        await waitFor(() => expect(view.current?.backgroundColor).toBe(processColor('#fbcfe8')))
    })

    it('applies the dark variant', async () => {
        const view = createRef<ViewRef>()

        await render(<View ref={view} className="w-10 h-10 bg-[#ff0000] dark:bg-[#0000ff]" />)
        expect(view.current?.backgroundColor).toBe(processColor('#ff0000'))

        Uniwind.setTheme('dark')
        await waitFor(() => expect(view.current?.backgroundColor).toBe(processColor('#0000ff')))
    })

    it('keeps a scoped theme when the global theme changes', async () => {
        const view = createRef<ViewRef>()

        await render(
            <ScopedTheme theme="dark">
                <View ref={view} className="w-10 h-10 bg-background" />
            </ScopedTheme>,
        )
        expect(view.current?.backgroundColor).toBe(processColor('#0a0a0a'))

        Uniwind.setTheme('premium')
        await waitFor(() => expect(Uniwind.currentTheme).toBe('premium'))
        expect(view.current?.backgroundColor).toBe(processColor('#0a0a0a'))
    })

    it('reads and updates CSS variables', async () => {
        const view = createRef<ViewRef>()
        const seen = { value: undefined as unknown }

        function Probe() {
            seen.value = useCSSVariable('--color-primary')

            return <View ref={view} className="w-10 h-10 bg-primary" />
        }

        await render(<Probe />)
        expect(seen.value).toBe('#ff5a0b')
        expect(view.current?.backgroundColor).toBe(processColor('#ff5a0b'))

        Uniwind.updateCSSVariables('light', { '--color-primary': '#ff0000' })
        await waitFor(() => expect(view.current?.backgroundColor).toBe(processColor('#ff0000')))
        expect(seen.value).toBe('#ff0000')

        Uniwind.updateCSSVariables('light', { '--color-primary': '#ff5a0b' })
    })
})

describe('device', () => {
    it('applies the variant of the platform it runs on', async () => {
        const view = createRef<ViewRef>()

        await render(<View ref={view} className="h-10 ios:w-10 android:w-20" />)

        expect(frameOf(view)).toEqual(expect.objectContaining({ width: Platform.OS === 'ios' ? 40 : 80 }))
    })

    it('matches a breakpoint against the window width', async () => {
        const view = createRef<ViewRef>()

        await render(<View ref={view} className="h-10 w-10 min-[300px]:w-20" />)

        expect(frameOf(view)).toEqual(expect.objectContaining({ width: 80 }))
    })

    it('pads by the safe area', async () => {
        const outer = createRef<ViewRef>()
        const inner = createRef<ViewRef>()

        await render(
            <View ref={outer} className="flex-1 pt-safe">
                <View ref={inner} className="h-10" />
            </View>,
        )

        const top = outer.current?.safeAreaInsets.top ?? 0

        expect(top).toBeGreaterThan(0)
        expect(frameOf(inner)?.y).toBe(Math.round(top))
    })

    it('uses the safe area of the closest view controller', async () => {
        // A view controller that is not on screen has no safe area
        const screen = new ViewController()
        const onWindow = createRef<ViewRef>()
        const onScreen = createRef<ViewRef>()

        await render(
            <View className="flex-1">
                <View className="pt-safe">
                    <View ref={onWindow} className="h-10" />
                </View>
                <ViewControllerContext.Provider value={screen}>
                    <View className="pt-safe">
                        <View ref={onScreen} className="h-10" />
                    </View>
                </ViewControllerContext.Provider>
            </View>,
        )

        expect(frameOf(onWindow)?.y).toBeGreaterThan(0)
        expect(frameOf(onScreen)?.y).toBe(0)
    })
})

// Elements without a ref are compiled to Uniwind's own NitroUI views by the bundler plugin. A compiled view can't
// take a ref, so these tests read it through a wrapper View inside it (its parent) or next to it (its layout).
describe('compiled views', () => {
    it('styles a compiled View and repaints it on a theme change without a render', async () => {
        const inner = createRef<ViewRef>()
        let renders = 0

        function Box() {
            renders++

            return (
                <View className="w-30 h-15 p-2 rounded-lg bg-background">
                    <View ref={inner} className="flex-1" />
                </View>
            )
        }

        await render(<Box />)

        const box = inner.current?.parent

        expect(frameOf(inner)).toEqual({ x: 8, y: 8, width: 104, height: 44 })
        expect(box?.cornerRadius).toBe(8)
        expect(box?.backgroundColor).toBe(processColor('#f5f5f7'))

        Uniwind.setTheme('dark')
        await waitFor(() => expect(box?.backgroundColor).toBe(processColor('#0a0a0a')))
        expect(renders).toBe(1)
    })

    it('lays out a compiled Text from its typography', async () => {
        const below = createRef<ViewRef>()

        function Label({ name }: { name: string }) {
            return (
                <View className="items-start">
                    <Text className="text-[40px] leading-[48px] font-bold text-foreground">Hello {name}</Text>
                    <View ref={below} className="h-1 w-1" />
                </View>
            )
        }

        await render(<Label name="Uniwind" />)

        expect(frameOf(below)?.y).toBe(48)
    })

    it('lays out a compiled Image', async () => {
        const after = createRef<ViewRef>()

        function Row() {
            return (
                <View className="flex-row">
                    <Image className="w-12 h-12 rounded-lg object-cover" />
                    <View ref={after} className="h-1 w-1" />
                </View>
            )
        }

        await render(<Row />)

        expect(frameOf(after)?.x).toBe(48)
    })

    it('removes a gradient over a color when only the gradient goes away', async () => {
        const inner = createRef<ViewRef>()

        function Box() {
            return (
                <View className="w-10 h-10 bg-[#ff0000] bg-linear-to-r from-[#0000ff] to-[#00ff00] dark:bg-none">
                    <View ref={inner} className="flex-1" />
                </View>
            )
        }

        await render(<Box />)

        const box = inner.current?.parent

        Uniwind.setTheme('dark')
        await waitFor(() => expect(box?.backgroundColor).toBe(processColor('#ff0000')))
    })

    it('moves a compiled View when a breakpoint changes its layout', async () => {
        const inner = createRef<ViewRef>()

        function Box() {
            return (
                <View className="p-2 dark:p-6">
                    <View ref={inner} className="h-1 w-1" />
                </View>
            )
        }

        await render(<Box />)
        expect(frameOf(inner)?.x).toBe(8)

        // a layout change written without a render still gets a layout pass
        Uniwind.setTheme('dark')
        await waitFor(() => expect(frameOf(inner)?.x).toBe(24))
    })

    it('uses the safe area of the closest view controller', async () => {
        const screen = new ViewController()
        const onWindow = createRef<ViewRef>()
        const onScreen = createRef<ViewRef>()

        function Padded({ target }: { target: typeof onWindow }) {
            return (
                <View className="pt-safe">
                    <View ref={target} className="h-10" />
                </View>
            )
        }

        await render(
            <View className="flex-1">
                <Padded target={onWindow} />
                <ViewControllerContext.Provider value={screen}>
                    <Padded target={onScreen} />
                </ViewControllerContext.Provider>
            </View>,
        )

        expect(frameOf(onWindow)?.y).toBeGreaterThan(0)
        expect(frameOf(onScreen)?.y).toBe(0)
    })
})

describe('withUniwind', () => {
    it('gives a component taking NitroUI props its layout, style and props', async () => {
        const inner = createRef<ViewRef>()
        const Card = withUniwind(({ layout, style }: { layout?: object; style?: object }) => <View ref={inner} layout={layout} style={style} />)

        await render(<Card className="w-20 h-10 rounded-lg bg-background" />)

        expect(frameOf(inner)).toEqual(expect.objectContaining({ width: 80, height: 40 }))
        expect(inner.current?.cornerRadius).toBe(8)
        expect(inner.current?.backgroundColor).toBe(processColor('#f5f5f7'))

        Uniwind.setTheme('dark')
        await waitFor(() => expect(inner.current?.backgroundColor).toBe(processColor('#0a0a0a')))
    })

    it('lets explicit layout and style win', async () => {
        const inner = createRef<ViewRef>()
        const Card = withUniwind(({ layout, style }: { layout?: object; style?: object }) => <View ref={inner} layout={layout} style={style} />)

        await render(<Card className="w-20 h-10 bg-background" layout={{ width: 30 }} style={{ background: '#ff0000' }} />)

        expect(frameOf(inner)).toEqual(expect.objectContaining({ width: 30, height: 40 }))
        expect(inner.current?.backgroundColor).toBe(processColor('#ff0000'))
    })

    it('fills color props from accent classes', async () => {
        const inner = createRef<ViewRef>()
        const Dot = withUniwind(({ color }: { color?: string }) => (
            <View ref={inner} layout={{ width: 10, height: 10 }} style={{ background: color }} />
        ))

        await render(<Dot colorClassName="accent-[#00ff00]" />)

        expect(inner.current?.backgroundColor).toBe(processColor('#00ff00'))
    })

    it('maps a class string to one style property', async () => {
        const inner = createRef<ViewRef>()
        const Dot = withUniwind(
            ({ fill }: { fill?: string }) => <View ref={inner} layout={{ width: 10, height: 10 }} style={{ background: fill }} />,
            { fill: { fromClassName: 'fillClassName', styleProperty: 'backgroundColor' } },
        )

        await render(<Dot fillClassName="bg-[#0000ff]" />)

        expect(inner.current?.backgroundColor).toBe(processColor('#0000ff'))
    })
})

// Until NitroUI can switch the color scheme without recreating the Activity on Android, a theme leaves native UI
// on the system scheme (see platforms/nitro-ui/host.ts). Then this test checks that native UI follows the theme again.
describe('color scheme', () => {
    it('leaves native UI on the system scheme', async () => {
        const systemScheme = Appearance.getColorScheme()

        Uniwind.setTheme('dark')
        await new Promise<void>(resolve => setTimeout(resolve, 100))
        expect(Appearance.getColorScheme()).toBe(systemScheme)

        Uniwind.setTheme('light')
        await new Promise<void>(resolve => setTimeout(resolve, 100))
        expect(Appearance.getColorScheme()).toBe(systemScheme)
    })
})

// Classes NitroUI has no equivalent for must be ignored, never thrown from a native setter
describe('classes without a NitroUI equivalent', () => {
    const cases = [
        'w-auto',
        'w-fit',
        'h-screen',
        'basis-1/2',
        '-translate-x-1/2',
        'skew-x-6',
        'shadow-lg',
        'bg-linear-to-r from-[#ff0000] to-[#0000ff]',
        'border-t-2',
        'border-dashed border',
        'z-10',
        'hidden',
        'ring-2',
        'outline-2',
        'blur-sm',
        'aspect-video',
        'underline uppercase italic tracking-wide font-mono',
        'rounded-tl-lg rounded-br-sm',
        'content-center self-auto',
    ]

    cases.forEach(className => {
        it(`renders "${className}"`, async () => {
            const view = createRef<ViewRef>()
            const viewResult = await renderSafely(<View ref={view} className={`w-10 h-10 ${className}`} />)

            expect(viewResult.error).toBe(null)
            expect(view.current).not.toBe(null)

            const label = createRef<Label>()
            const textResult = await renderSafely(<Text ref={label} className={className}>Hello</Text>)

            expect(textResult.error).toBe(null)
            expect(label.current).not.toBe(null)
        })
    })
})

// Classes whose CSS value NitroUI's setters throw on. They used to crash the render.
describe('classes NitroUI would throw on', () => {
    const cases = [
        'grayscale',
        'blur-sm',
        'drop-shadow-lg',
        'grayscale drop-shadow-lg',
        'leading-tight',
        'leading-none',
        'object-scale-down',
        'bg-auto',
        'text-inherit',
        'text-current',
        'bg-inherit',
        'border-2',
        'border-inherit border-2',
        'whitespace-nowrap',
        'text-clip',
        'border-continuous rounded-lg',
        'shadow-md shadow-inherit',
        'ring-2 ring-inherit',
        'bg-linear-to-r from-inherit to-red-500',
        'accent-auto',
        'leading-[150%]',
        'w-[calc(100%-20px)] h-[calc(100%-1rem)]',
        'rounded-[50%]',
        'overflow-auto',
    ]

    cases.forEach(className => {
        it(`renders "${className}" on View, Text and Image`, async () => {
            const view = createRef<ViewRef>()
            const label = createRef<Label>()
            const image = createRef<ImageView>()
            const result = await renderSafely(
                <View className="flex-1">
                    <View ref={view} className={`w-10 h-10 ${className}`} />
                    <Text ref={label} className={className}>Hello</Text>
                    <Image ref={image} className={`w-10 h-10 ${className}`} />
                </View>,
            )

            expect(result.error).toBe(null)
            expect(view.current).not.toBe(null)
            expect(label.current).not.toBe(null)
            expect(image.current).not.toBe(null)
        })

        it(`renders "${className}" on compiled views`, async () => {
            const after = createRef<ViewRef>()

            function Row() {
                return (
                    <View className="flex-row">
                        <View className={`w-10 h-10 ${className}`} />
                        <Text className={className}>Hello</Text>
                        <Image className={`w-10 h-10 ${className}`} />
                        <View ref={after} className="h-1 w-1" />
                    </View>
                )
            }

            const result = await renderSafely(<Row />)

            expect(result.error).toBe(null)
            expect(after.current).not.toBe(null)
        })
    })

    it('draws a border without a color in black, as CSS does', async () => {
        const view = createRef<ViewRef>()

        await render(<View ref={view} className="w-10 h-10 border-2" />)

        expect(view.current?.borderWidth).toBe(2)
        expect(view.current?.borderColor).toBe(processColor('#000000'))
    })

    it('resolves a relative line height against the font size', async () => {
        const sized = createRef<Label>()
        const unsized = createRef<Label>()

        await render(
            <View>
                <Text ref={sized} className="text-base leading-tight">Hello</Text>
                <Text ref={unsized} className="leading-tight">Hello</Text>
            </View>,
        )

        expect(sized.current?.lineHeight).toBe(20)
        expect(unsized.current?.lineHeight).toBeCloseTo(21.25)
    })

    it('leaves the default color for a color NitroUI can\'t parse', async () => {
        const plain = createRef<Label>()
        const inherited = createRef<Label>()

        await render(
            <View>
                <Text ref={plain}>Hello</Text>
                <Text ref={inherited} className="text-inherit">Hello</Text>
            </View>,
        )

        expect(inherited.current?.color).toBe(plain.current?.color)
    })

    it('maps nowrap to one line and text-clip to clipping', async () => {
        const nowrap = createRef<Label>()
        const clip = createRef<Label>()

        await render(
            <View>
                <Text ref={nowrap} className="whitespace-nowrap">Hello</Text>
                <Text ref={clip} className="line-clamp-1 text-clip">Hello</Text>
            </View>,
        )

        expect(nowrap.current?.numberOfLines).toBe(1)
        expect(clip.current?.ellipsizeMode).toBe('clip')
    })

    it('fits an object-scale-down image like contain', async () => {
        const image = createRef<ImageView>()

        await render(<Image ref={image} className="w-10 h-10 object-scale-down" />)

        expect(image.current?.resizeMode).toBe('contain')
    })
})

describe('compiled Text', () => {
    it('lays out again when a theme changes its typography without a render', async () => {
        const below = createRef<ViewRef>()
        let renders = 0

        function Title() {
            renders++

            return (
                <View className="items-start">
                    <Text className="text-[20px] leading-[24px] dark:text-[40px] dark:leading-[48px]">Hello</Text>
                    <View ref={below} className="h-1 w-1" />
                </View>
            )
        }

        await render(<Title />)
        expect(frameOf(below)?.y).toBe(24)

        Uniwind.setTheme('dark')
        await waitFor(() => expect(frameOf(below)?.y).toBe(48))
        expect(renders).toBe(1)
    })
})
