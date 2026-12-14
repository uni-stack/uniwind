# Migration patterns: before and after

Contents:

1. A typical component
2. ScrollView and `contentContainerClassName`
3. Pressable and `active:`
4. `focus:` and `disabled:`
5. `hidden`
6. Safe area
7. Color props
8. Third-party and custom components
9. Lists

## 1. A typical component

```tsx
// before
import { Text, View } from 'react-native'

export const Card = ({ title }: { title: string }) => (
    <View className="p-4 rounded-2xl bg-card border border-border z-10">
        <Text className="text-xl font-semibold font-inter tracking-wide text-foreground">{title}</Text>
    </View>
)
```

```tsx
// after
import { Text, View } from 'nitro-ui-renderer'

export const Card = ({ title }: { title: string }) => (
    <View className="p-4 rounded-2xl bg-card border border-border">
        <Text className="text-xl font-semibold text-foreground">{title}</Text>
    </View>
)
```

Only the import and three classes changed: `z-10` (later siblings draw on top), `font-inter` (no font family from `className`) and `tracking-wide` (no letter spacing). Tell the user about the font and the letter spacing.

## 2. ScrollView and `contentContainerClassName`

```tsx
// before
<ScrollView className="flex-1" contentContainerClassName="p-4 gap-3">
    {children}
</ScrollView>
```

```tsx
// after
import { ScrollView, ScrollViewContent } from 'nitro-ui-renderer'

<ScrollView className="flex-1">
    <ScrollViewContent className="p-4 gap-3">{children}</ScrollViewContent>
</ScrollView>
```

When the content pads with safe-area classes (`pt-safe-offset-4`), pass `contentInsetAdjustmentBehavior="never"` to the `ScrollView`, so iOS doesn't add the insets a second time.

`ScrollView` and `List` flex by default. To size one by `h-*` instead, add `flex-none` (or `basis-auto`).

## 3. Pressable and `active:`

NitroUI has no `Pressable` and no press events. Touches are gesture recognizers on any view. Keep `active:` classes: Uniwind attaches its own press recognizer when the class string contains `active:`.

```tsx
// before
<Pressable onPress={onPress} className="px-5 py-3 rounded-2xl bg-primary active:opacity-80">
    <Text className="font-semibold text-white">{label}</Text>
</Pressable>
```

```tsx
// after
import { TapGestureRecognizer, Text, View } from 'nitro-ui-renderer'
import { useMemo } from 'react'

const Button = ({ label, onPress }: { label: string; onPress: () => void }) => {
    const gestureRecognizers = useMemo(() => {
        const tap = new TapGestureRecognizer()

        tap.onTap = onPress

        return [tap]
    }, [onPress])

    return (
        <View gestureRecognizers={gestureRecognizers} className="px-5 py-3 rounded-2xl bg-primary active:opacity-80">
            <Text className="font-semibold text-white">{label}</Text>
        </View>
    )
}
```

- Keep `onPress` stable (`useCallback`, a module-level function): a new `gestureRecognizers` array replaces the recognizers on the view.
- The `active:` recognizer is a long press with no minimum duration, and it can take touches from other recognizers. Try the button, and scrolling over it, on a device.
- `style={({ pressed }) => ...}` and `className` functions of `pressed` have no counterpart: express the pressed look with `active:` classes.

## 4. `focus:` and `disabled:`

These variants never match on NitroUI. `disabled:` becomes a condition in the class string, and `isUserInteractionEnabled` turns off the touches that `Pressable`'s `disabled` blocked, so a tap recognizer can't call `onPress`:

```tsx
// before
<Pressable disabled={isDisabled} className="bg-primary disabled:opacity-50" />

// after
<View isUserInteractionEnabled={!isDisabled} className={isDisabled ? 'bg-primary opacity-50' : 'bg-primary'} />
```

Keep class strings complete literals, as on React Native, so Tailwind finds them. `focus:` has no replacement: NitroUI's `TextInput` reports no focus changes. Remove the `focus:` classes and tell the user.

## 5. `hidden`

`hidden` (`display: none`) leaves the view visible on NitroUI, with a warning. Render conditionally:

```tsx
// before
<View className={isOpen ? 'flex' : 'hidden'}>{children}</View>

// after
{isOpen && <View>{children}</View>}
```

For a breakpoint (`hidden md:flex`), render conditionally on whether the breakpoint matches. `useResolveClassNames` resolves the same classes and re-renders when the window size changes:

```tsx
import { useResolveClassNames } from 'uniwind'

const { display } = useResolveClassNames('hidden md:flex')

{display !== 'none' && <View>{children}</View>}
```

Unlike `hidden`, conditional rendering unmounts the subtree, so its local state (text in an input, scroll position) resets when it shows again. Move state that must survive into a parent above the condition.

Don't swap `hidden` for `opacity-0`: the view disappears but keeps its space in the layout.

## 6. Safe area

```tsx
// before
import { SafeAreaView } from 'react-native-safe-area-context'

<SafeAreaView className="flex-1 bg-background">{children}</SafeAreaView>
```

```tsx
// after
import { View } from 'nitro-ui-renderer'

<View className="flex-1 p-safe bg-background">{children}</View>
```

- Each component uses the insets of its own screen (the closest view controller). A screen under a native navigation bar already gets a top inset that includes the bar.
- Remove the code that fed insets to Uniwind (`SafeAreaListener` with `Uniwind.updateInsets`): Uniwind's `registerApp` and `renderRoot` do it.
- Pad each edge in one place. With a `ScrollView`, see pattern 2.

## 7. Color props

The built-in components have no `*ClassName` color props on NitroUI.

```tsx
// before
<Image className="w-6 h-6" tintColorClassName="accent-primary" source={icon} />
<TextInput className="px-4" placeholderTextColorClassName="accent-muted" />
```

```tsx
// after
<Image className="w-6 h-6 accent-primary" image={icon} />
<TextInput className="px-4" placeholder="..." />
```

- On `Image`, `accent-*` in `className` sets the tint.
- For any other color prop a NitroUI component takes, pass the value: `const color = useCSSVariable('--color-primary')`. NitroUI's `TextInput` has no placeholder color prop: tell the user it is lost.

## 8. Third-party and custom components

`withUniwind` works for components that take NitroUI's `layout` and `style` props, such as a custom native view or `LiquidGlassView` from `nitro-ui-glass`. Never wrap the built-in components listed in SKILL.md: they already accept `className`.

```tsx
import { LiquidGlassView } from 'nitro-ui-glass'
import { withUniwind } from 'uniwind'

const Glass = withUniwind(LiquidGlassView)

<Glass className="p-4 rounded-3xl" />
```

`className` fills `layout`, `style` and text props; an explicit `layout` or `style` prop wins. Color props work as on React Native (`colorClassName="accent-primary"` sets `color`), and so do mappings:

```tsx
const Icon = withUniwind(IconView, {
    fill: { fromClassName: 'fillClassName', styleProperty: 'accentColor' },
})

<Icon fillClassName="accent-primary" />
```

A gradient background is never passed through `withUniwind`; wrap the component in a `View` with the gradient instead.

## 9. Lists

Porting `FlatList` to NitroUI's `List` and `ListDataSource` is NitroUI's job (see its migration skill). For styling: `List` accepts `className`, and so do the views its renderers return.
