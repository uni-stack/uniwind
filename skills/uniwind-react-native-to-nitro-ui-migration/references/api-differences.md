# API differences: Uniwind on React Native vs NitroUI

Contents:

1. Setup
2. Same name, same behavior
3. Same name, different behavior
4. Removed or not available
5. Search patterns

## 1. Setup

| React Native | NitroUI |
| --- | --- |
| `withUniwindConfig(config, { cssEntryFile, ... })` in `metro.config.js` | `["uniwind/nitro-ui", { cssEntryFile, ... }]` under `bundler.plugins` in `app.json` |
| Options: `cssEntryFile`, `extraThemes`, `dtsFile`, `polyfills`, `debug`, `isTV` | Options: `cssEntryFile`, `extraThemes`, `dtsFile`, `polyfills`. Paths are relative to the app root |
| `dtsFile` defaults to `uniwind-types.d.ts` at the project root | Defaults to `uniwind-types.d.ts` next to the CSS entry |
| Metro swaps `react-native` imports for components that accept `className` | The plugin swaps `nitro-ui-renderer` imports for components that accept `className` |
| `import 'uniwind/components'` in Jest setup | No Jest. Test inside the app with `nitro-ui-harness` |
| Peer: React Native 0.81+ | Peer: `nitro-ui-core` and `nitro-ui-renderer` `^0.6.0` (0.6.x) |

The CSS entry (`@import 'tailwindcss'; @import 'uniwind';`, `@theme`, `@layer theme`, `@variant`, `@utility`) is unchanged.

## 2. Same name, same behavior

Keep the import from `'uniwind'` and change nothing.

| API | Notes |
| --- | --- |
| `Uniwind.setTheme(name \| 'system')`, `Uniwind.currentTheme`, `Uniwind.hasAdaptiveThemes` | |
| `Uniwind.updateCSSVariables(theme, variables)` | |
| `useUniwind()` | `{ theme, hasAdaptiveThemes }` |
| `useCSSVariable('--name')` | |
| `ScopedTheme`, `ScopedVariables` | |
| `cn` / `tailwind-merge`, `tailwind-variants` | They build class strings, which Uniwind reads as usual |

## 3. Same name, different behavior

| API | What is different |
| --- | --- |
| `className` | Accepted by `View`, `Text`, `TextInput`, `ScrollView`, `ScrollViewContent`, `Image`, `MaskedView`, `NativeMaskedView` and `List` from `nitro-ui-renderer`. Uniwind splits it into NitroUI's `layout`, `style` and component props; an explicit `layout` or `style` prop is merged over it |
| `withUniwind(Component)` | `className` fills NitroUI's `layout` and `style` props and the text props, without a gradient. Other `*ClassName` props fill the matching style prop with one flat object, and color props (`colorClassName`) take the `accent-*` color. Wrap components that take NitroUI's props, never the built-in components above |
| `withUniwind(Component, mappings)` | Works. `styleProperty: 'accentColor'` reads `accent-*`, and `styleProperty: 'backgroundColor'` also reads `bg-*` (NitroUI's `background`) |
| `useResolveClassNames(className)` | Returns one object with NitroUI prop names (`background`, `cornerRadius`, ...) merged from layout, style and props. Its type is an untyped record |
| `LayoutDirection` | Scopes `rtl:` / `ltr:` variants to the subtree, but doesn't change the layout direction: NitroUI has no RTL |
| Safe-area classes (`pt-safe`, ...) | Each component uses the insets of its own screen (closest view controller), so each navigation screen pads by its own safe area |
| `Uniwind.updateInsets(insets)` | Called by Uniwind's `registerApp` / `renderRoot` from the first root view. Don't call it from the app |
| `Uniwind.setTheme` and native UI | Native UI (status bar, keyboard, native bars) follows the system color scheme, not the Uniwind theme. On Android, NitroUI 0.6's `Appearance.setColorScheme` recreates the Activity, so Uniwind doesn't call it |
| Breakpoints and orientation | Follow the size of the app's first root view |

## 4. Removed or not available

Tell the user when the app relies on one of these.

| React Native + Uniwind | On NitroUI |
| --- | --- |
| `placeholderTextColorClassName` | Not available, and NitroUI's `TextInput` has no placeholder color prop: the placeholder color can't be set |
| Other `*ClassName` color props on built-in components (`colorClassName`, `tintColorClassName`, `thumbColorClassName`, ...) | Not available. Where the NitroUI component has the color prop, pass the value, read with `useCSSVariable`. For `Image` tint, put `accent-*` in its `className` |
| `contentContainerClassName`, `columnWrapperClassName`, ... | Not available. Use `ScrollViewContent` with `className` for scroll content |
| `focus:`, `disabled:` variants | Never match. See [class-support.md](class-support.md), section 3 |
| `hidden` | The view stays visible. Render conditionally |
| RTL (`I18nManager`, `LayoutDirection` flipping views) | Not available. Logical classes resolve left-to-right |
| `platform-color()` | Resolves to its fallback |
| Pixel ratio, font scale, hairline width | Fixed at 1 |
| Box shadows and drop shadows below Android API 31 | Dropped |

## 5. Search patterns

Regular expressions for the Grep tool (or `grep -rnE`), run over the app's source. Use them to size the work before editing, and again at the end.

Every file that needs its imports changed:

```
from ['"]react-native['"]
```

Setup that goes away:

```
withUniwindConfig|uniwind/components|updateInsets
```

Component props with no NitroUI counterpart:

```
\b\w+ClassName=
contentContainerClassName|SafeAreaView|Pressable|Touchable|FlatList|SectionList
```

Classes NitroUI can't draw (they're also logged at runtime). `basis-auto` matches too but is translated, so leave it:

```
\b(focus|disabled|rtl|ltr):
(^|[[:space:]"'`:])(hidden|invisible|italic|underline|line-through|uppercase|lowercase|capitalize|border-dashed|border-dotted)\b
\b(z|tracking|skew-[xy]|basis|content|brightness)-
\b(blur|grayscale)\b
\boverflow-(auto|scroll)\b
\bborder-[trblxyse]\b
\bfont-(sans|serif|mono)\b
\bplatform-color\(
\bpointer-events-none\b
-\[calc\(
```

Classes that work only on one component (check which component each is on):

```
\bbg-(linear|gradient)-
\bdrop-shadow-
```

The `font-` and custom-font checks need the project's own theme names too: search the CSS entry for `--font-` and grep for each family name as a class (`font-inter`).
