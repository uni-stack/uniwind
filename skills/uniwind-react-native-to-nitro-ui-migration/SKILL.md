---
name: uniwind-react-native-to-nitro-ui-migration
description: >
  Migrate the styling of a React Native app that uses Uniwind to Uniwind on NitroUI. Use when a
  React Native + Uniwind app is being ported to NitroUI, even if the user only mentions NitroUI:
  "migrate uniwind to nitro ui", "uniwind nitro ui", "port my classNames to NitroUI", "nitro-ui
  migration" in a project that uses Uniwind. Covers the `uniwind/nitro-ui` bundler plugin, the CSS
  entry and themes, component imports, className support per component, withUniwind, runtime API
  differences, unsupported classes and variants, and verification. Styling only: porting the rest of
  the app is NitroUI's own migration skill.
---

# Uniwind: React Native to NitroUI migration

You are moving the styling of an app from Uniwind on React Native to Uniwind on [NitroUI](https://nitro-ui.com). The CSS entry, the themes and the class strings stay. What changes is the host underneath:

- NitroUI is not React Native. There is no Metro, no Babel and no `react-native` package.
- NitroUI splits styling into a `layout` prop, a `style` prop and typography props on `Text`. Uniwind keeps `className` and routes each style to the right prop for you.
- Uniwind hooks into NitroUI through a bundler plugin, `uniwind/nitro-ui`, registered in `app.json`. It replaces `withUniwindConfig` in `metro.config.js`.

This skill covers styling: `className` usage, `withUniwind`, theming, the Uniwind config and the bundler setup. Porting the app itself (navigation, lists, gestures, native modules) is NitroUI's job: its CLI ships a skill at `skills/nitro-ui-migrate-react-native/SKILL.md` next to `nitro-ui-cli/package.json` (resolve `nitro-ui-cli/package.json` from the NitroUI app root). Read it when the task is a whole-app port, and use this skill for everything that touches Uniwind.

NitroUI support in Uniwind is alpha. Use the code and the dev log as the source of truth, and don't promise behavior this skill doesn't describe.

## The idea: the dev log is your checklist

Uniwind on NitroUI accepts the same Tailwind classes as on React Native, and the types don't reject a class NitroUI can't draw. Instead, in development, Uniwind logs a one-time warning for each style key NitroUI has no prop for, naming the class string (`"zIndex" (from "z-10 ...") has no NitroUI equivalent and is ignored.`). Values NitroUI would throw on are dropped with a warning too, so a class never crashes a render.

So migrate in two passes: search the source for the known gaps first ([references/api-differences.md](references/api-differences.md), section 5), then run the app, open every migrated screen, and fix what the log reports.

## Prerequisites

- A NitroUI app to migrate into, on NitroUI 0.6.x (`nitro-ui-core` and `nitro-ui-renderer` `^0.6.0`) with React 19. Each NitroUI minor release needs a Uniwind release checked against it, so don't move to a newer NitroUI minor than Uniwind's peer range allows. If there is no NitroUI app yet, create one or follow NitroUI's migration skill first.
- The source app on Uniwind with Tailwind CSS v4. From NativeWind, run the `migrate-nativewind-to-uniwind` skill first.
- A Uniwind build that ships the `uniwind/nitro-ui` export. NitroUI support is not in a published Uniwind release yet, so a plain install of `uniwind` doesn't have it. Check that the installed `uniwind/package.json` lists `./nitro-ui` under `exports`. If it doesn't, stop and tell the user they need a Uniwind build with NitroUI support.

## Workflow

### Step 1: Install and register the plugin

Install `tailwindcss` and a Uniwind build with NitroUI support (see Prerequisites) in the NitroUI app. Then add the plugin to `bundler.plugins` in `app.json`, with the options you had in `withUniwindConfig`:

```json
{
    "bundler": {
        "plugins": [
            ["uniwind/nitro-ui", { "cssEntryFile": "./src/global.css", "extraThemes": ["premium"] }]
        ]
    }
}
```

| Option | Notes |
| --- | --- |
| `cssEntryFile` | Required. Relative to the app root (the folder with `app.json`) |
| `extraThemes` | Same as on Metro: themes besides `light` and `dark` |
| `dtsFile` | Defaults to `uniwind-types.d.ts` **next to the CSS entry**, not at the app root, because NitroUI's starter tsconfig only includes `src` |
| `polyfills` | `{ rem }`, same as on Metro. Keep `rem: 14` if the app had it |

The plugin is required. Without it the CSS import fails to build, and an import of `uniwind` throws at startup with an error naming the missing plugin.

Then delete what only existed for React Native:

- `withUniwindConfig` in `metro.config.js` (and Metro itself, if the NitroUI app doesn't need it).
- `import 'uniwind/components'` in Jest setup files (see Step 6 for tests).

### Step 2: Move the CSS entry and the themes

Copy the CSS entry (`global.css`) and everything it imports into the NitroUI app, unchanged: `@import 'tailwindcss'; @import 'uniwind';`, `@theme`, `@layer theme` with `@variant light` / `dark` / custom themes, `@utility`, custom CSS. If the entry moves to another folder, rebase its relative paths (`@source`, `@import` of local files), which resolve from the CSS file. Tailwind scans the files under the CSS entry's folder, as on Metro, so put the entry where it sees every file with class names (usually `src/`).

Import the CSS entry once before the first render, for example at the top of `src/App.tsx` (`import './global.css'`). Keep NitroUI's `registerApp(App)` entry: the plugin redirects `nitro-ui-renderer` to Uniwind's components, and its `registerApp` and `renderRoot` track the window size and the safe area for Uniwind.

### Step 3: Rewrite the component imports

On React Native, Metro swapped `react-native` components for ones that accept `className`. On NitroUI the plugin does the same for `nitro-ui-renderer`: import from there, not from `uniwind`.

```tsx
// before
import { ScrollView, Text, View } from 'react-native'

// after
import { ScrollView, ScrollViewContent, Text, View } from 'nitro-ui-renderer'
```

These accept `className`: `View`, `Text`, `TextInput`, `ScrollView`, `ScrollViewContent`, `Image`, `MaskedView`, `NativeMaskedView` and `List`. Everything else `nitro-ui-renderer` exports is passed through unchanged.

Move every component name over, also the ones NitroUI doesn't have (`Pressable`, `SafeAreaView`, `FlatList`, `ActivityIndicator`, ...), so the type check lists them for Step 4. Don't forget files that only import from `'react-native'`. Imports from `'uniwind'` (`Uniwind`, `useUniwind`, `useCSSVariable`, `useResolveClassNames`, `withUniwind`, `ScopedTheme`, `ScopedVariables`, `LayoutDirection`) stay as they are; see [references/api-differences.md](references/api-differences.md) for what behaves differently.

### Step 4: Fix what the components do differently

Run the type check and work through what it reports. Most of it is NitroUI, not Uniwind, but it shows up in styling code. Section numbers point into [references/migration-patterns.md](references/migration-patterns.md).

| React Native + Uniwind | NitroUI + Uniwind | Pattern |
| --- | --- | --- |
| `contentContainerClassName` on `ScrollView` | Wrap the content in `<ScrollViewContent className="...">` | 2 |
| `Pressable` / `Touchable*` with `onPress` | A `View` with `gestureRecognizers` (`TapGestureRecognizer`) | 3 |
| `active:` classes | Keep them. Uniwind attaches a press recognizer to components whose `className` contains `active:` | 3 |
| `focus:` / `disabled:` classes | Not supported, they never match. Put the condition in the class string | 4 |
| `hidden` / `display: none` | Not supported, the view stays visible. Render it conditionally | 5 |
| `SafeAreaView`, `react-native-safe-area-context` | A `View` with `pt-safe`, `pb-safe`, ... Insets are per screen. Remove `Uniwind.updateInsets` calls | 6 |
| `placeholderTextColorClassName` on `TextInput` | Not available, and NitroUI's `TextInput` has no placeholder color prop: the placeholder color can't be set. Tell the user | 7 |
| `colorClassName` and other `*ClassName` color props on built-in components | Not available. Where the NitroUI component has the color prop, pass the value (read it with `useCSSVariable`) | 7 |
| `tintColorClassName` on `Image` | `accent-*` in the `Image`'s own `className` | 7 |
| Third-party or custom components | `withUniwind`, which passes NitroUI's `layout` and `style` props | 8 |
| `FlatList` / `SectionList` | NitroUI's `List`, which accepts `className` | 9 |
| Text classes on `TextInput` (`text-*`, `font-*`) | Ignored: only `Text` takes typography props | |

### Step 5: Fix the classes NitroUI can't draw

Search for the known gaps with the patterns in [references/api-differences.md](references/api-differences.md), section 5, and decide per class: delete it, or replace it with what NitroUI offers. [references/class-support.md](references/class-support.md) lists each one with its replacement. The big ones:

- `z-*`, `font-<family>`, `tracking-*`, `italic`, `underline`, `uppercase`, per-side borders (`border-t-2`), `border-dashed`, `basis-*`, `content-*`, `skew-*`: no NitroUI equivalent.
- Gradients (`bg-linear-*`) are drawn on `View` only; other components get the background color under the gradient. Drop shadows (`drop-shadow-*`) are drawn on `Image` only.
- Box shadows and drop shadows are dropped below Android API 31.
- Different radii per corner (`rounded-tl-lg rounded-br-sm`) collapse to one radius, the largest. Corners with radius 0 stay square.
- RTL: no layout direction. Logical classes (`ms-*`, `ps-*`, `start-*`, `rounded-s-*`) resolve as left-to-right.
- `platform-color()` always resolves to its fallback, and hairline width, pixel ratio and font scale are fixed at 1.

Translated classes need no edits: `bg-*`, `rounded-*`, `border-continuous`, `object-*`, `accent-*` on `Image`, `ms-*` / `ps-*` / `inset-*`, `rotate-*`, `scale-*`, `translate-*` in points, `font-<weight>` (mapped to NitroUI's four weights), `text-left` / `text-right`, `line-clamp-*`, `truncate`, `text-clip`, `leading-*`.

### Step 6: Verify

1. Typecheck passes. The generated `uniwind-types.d.ts` next to the CSS entry references `uniwind/nitro-ui/types`, which adds `className` to NitroUI's components.
2. The searches from Step 5 find nothing you haven't decided on.
3. Run the app in development and open every migrated screen. Read the log: each `has no NitroUI equivalent and is ignored` warning names a class string to fix. The log does not show lossy translations (one radius per view, left-to-right logical sides, four font weights), so compare those screens by eye.
4. Switch the theme on the migrated screens. Colors must change. Native UI (status bar, keyboard, native bars) keeps following the **system** color scheme, not `Uniwind.setTheme`: tell the user.
5. Rotate the device and check breakpoint and orientation classes, and screens with safe-area classes.
6. Tests: there is no Jest setup. NitroUI runs tests inside the app with `nitro-ui-harness` (`*.harness.tsx`, `nitro-ui test --platform ios`), where Uniwind works for real and native views can be inspected.

If you can't run the app, say so: steps 3 to 5 are then not done.

Report to the user what you removed or replaced by hand (with file references), what the app loses (focus and disabled styles, RTL, letter spacing, fonts, `z-*`, native UI following the theme, shadows below Android API 31), and anything that needs a look on a device.

## Rules that prevent most mistakes

1. Register `uniwind/nitro-ui` in `app.json` under `bundler.plugins`; remove `withUniwindConfig`.
2. Paths in the plugin options are relative to the app root.
3. Import components from `nitro-ui-renderer`, never from `react-native` or `uniwind`.
4. Keep class strings complete literals, as on React Native. Literal class strings on `View`, `Text` and `Image` are also compiled into faster native views.
5. Don't rely on `focus:`, `disabled:`, `hidden` or RTL; check the dev log after each screen.
6. Don't call `Uniwind.updateInsets` yourself; Uniwind's `registerApp` and `renderRoot` do it.

## Reference files

- [references/class-support.md](references/class-support.md): what is translated, what is dropped and what to do instead, and where each class ends up. Read it in Step 5.
- [references/api-differences.md](references/api-differences.md): setup and runtime API differences, plus search patterns. Read it in Steps 1, 3 and 5.
- [references/migration-patterns.md](references/migration-patterns.md): numbered before/after code for the common cases. Read the pattern a row in Step 4 points to.
