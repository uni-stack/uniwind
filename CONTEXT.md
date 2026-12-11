# Uniwind Context

This document captures lasting architectural guidance and support contracts for `packages/uniwind`, the published `uniwind` package in this monorepo. Update it only when existing guidance becomes materially incorrect or a new lasting decision or contract is needed for future work. Routine bug fixes, internal refactors, optimizations, tests, and dependency bumps normally need no update. Keep implementation details in code and tests; this document is not a changelog.

## Product

Uniwind is Tailwind CSS bindings for React Native and React Native Web. It lets users write `className` props on React Native components while doing as much style work as possible at build time.

Primary promise: fast Tailwind styling for React Native with web parity where practical.

Positioning: Uniwind optimizes for build-time Tailwind-to-React-Native artifacts, minimal runtime work, and React Native Web parity. It is not primarily a full design-system/runtime styling framework, a NativeWind compatibility layer, or a web-first CSS bridge.

Core user-facing features:

- Out-of-the-box `className` bindings for React Native components.
- Tailwind v4 CSS compilation into native runtime style artifacts or web CSS.
- Light, dark, and extra named themes.
- `active`, `focus`, `disabled`, RTL, orientation, responsive, data attribute, and platform-aware variants.
- CSS custom property reads and updates from React Native code.
- Scoped themes through `ScopedTheme`.
- Scoped layout direction through `LayoutDirection`.
- Scoped CSS variables through `ScopedVariables`.
- Metro and Vite integration.

Supported platforms: iOS, Android, web, Android TV, and Apple TV. Other React Native targets are out of scope until tests and docs explicitly cover them.

NitroUI is alpha: apps import `uniwind` and their CSS entry as React Native apps do, and register the `uniwind/nitro-ui` bundler plugin with the same options as `withUniwindConfig`. `Uniwind`, the hooks, `ScopedTheme`, `ScopedVariables`, `LayoutDirection` (context only), and `className` on every NitroUI component (`View`, `Text`, `TextInput`, `ScrollView`, `ScrollViewContent`, `Image`, `MaskedView`, `NativeMaskedView`, and `List`) work. `focus:` variants are unsupported, since NitroUI's `TextInput` reports no focus changes.

## Package Boundaries

Important paths:

- `packages/uniwind/src/index.ts`: public package entrypoint.
- `packages/uniwind/src/components`: React Native component wrappers and web exports.
- `packages/uniwind/src/core`: runtime config, listeners, native style store, and web style extraction. Platform-agnostic: it reads platform APIs only through `UniwindHost` (`core/host.ts`), and lint rejects runtime `react-native` imports in `core`, `hooks`, `hoc`, and `common` (type-only imports are allowed).
- `packages/uniwind/src/platforms/react-native`: the React Native / React Native Web `UniwindHost` and the module that installs it.
- `packages/uniwind/src/platforms/nitro-ui`: the NitroUI `UniwindHost` and the module that installs it.
- `apps/nitro-ui`: NitroUI example app.
- `packages/uniwind/src/hooks`: public hooks.
- `packages/uniwind/src/hoc`: `withUniwind` for custom components.
- `packages/uniwind/src/bundler`: Metro/Vite adapters, Tailwind compilation, CSS processing, artifact generation.
- `packages/uniwind/tests`: native, web, type, and e2e tests.
- `packages/uniwind/uniwind.css`: package-level CSS artifact referenced by package `style` export.
- `packages/uniwind/no-types.d.ts`: published placeholder declaration for component subpath exports. The build therefore emits no declarations for the hidden component implementations (`src/components/{index,utils}.ts`, `native/**`, `web/**`); only components re-exported from the root entry get `.d.ts` files.

Public exports from `src/index.ts`:

- `Uniwind` runtime/config object.
- `LayoutDirection` component.
- `ScopedTheme` component.
- `ScopedVariables` component.
- `withUniwind` HOC and related types.
- `useCSSVariable`, `useResolveClassNames`, `useUniwind` hooks.
- `ThemeName`, `UniwindConfig`, and `UniwindStyle` types.

Package subpath exports:

- `uniwind`: main runtime API. `package.json` also sets top-level `react-native` (`./src/index.ts`) and `main` (`./dist/common/index.js`), mirroring `exports["."]`, so Metro can still resolve the root entry when it skips `exports` (file-map miss, installer stub, older resolvers). Keep both: without `main` Metro defaults to a non-existent `index`.
- `uniwind/components`: React Native component replacements.
- `uniwind/components/*`: individual component replacements.
- `uniwind/metro`: Metro adapter.
- `uniwind/vite`: Vite plugin.
- `uniwind/types`: generated/user-facing type support. Shared code declares `UniwindStyle` (the `useResolveClassNames` result and `withUniwind`'s `styleProperty` keys) empty so it needs no `react-native` types; each platform's typings augment it, here with React Native styles. The package tsconfig maps `uniwind` to `src` so these augmentations apply to its own code and tests.
- `uniwind/nitro-ui/types`: adds `className` to NitroUI component props through `nitro-ui-renderer`'s `ViewPropsExtension`, and declares `UniwindStyle` as a record of unknown values (`useResolveClassNames` returns NitroUI prop names, untyped while NitroUI support is alpha); the NitroUI plugin's generated d.ts references it instead of `uniwind/types`. It also declares `*.css` modules (`nitro-ui-css.d.ts`), because the plugin compiles the CSS entry into a module and TypeScript 6 checks side-effect imports.
- `uniwind/nitro-ui`: NitroUI bundler plugin, listed under `bundler.plugins` in the app's `app.json` with its options (`cssEntryFile`, `extraThemes`, `dtsFile`, `polyfills`, paths relative to the app root; `dtsFile` defaults to `uniwind-types.d.ts` next to the CSS entry, since NitroUI's starter tsconfig includes only `src`). NitroUI apps bundle Uniwind from its published source: the plugin resolves `uniwind` to `src/index.ts` behind an import that installs the NitroUI host, and resolves Uniwind's own relative imports to `.nitro.*` files, then `.native.*` files (as on Metro), so the native config/store/hooks are used and RN-only modules can have NitroUI variants (`LayoutDirection.nitro.tsx`). Without it NitroUI resolves the package's `nitro-ui` export condition, `platforms/nitro-ui/missing-plugin.ts`, which exports the package's public names (a test keeps them in sync with `src/index.ts`) so imports still build, and throws an error naming the missing plugin when the app starts; it is listed in `sideEffects` so a bare `import 'uniwind'` throws too. Types are the regular package declarations. Like Metro's `react-native` redirect, it resolves `nitro-ui-renderer` imported outside Uniwind to `components/nitro-ui`, which re-exports it with wrappers for the components above. Uniwind's own `culori` import resolves to `culori/fn`, as in the Metro resolver. The plugin compiles styles with NitroUI prop names (`UniwindBundlerConfig.bundler === 'nitro-ui'`, `css-processor/nitro.ts`): renames, logical sides and corners as left-to-right, inset shorthands expanded to sides, and static value mappings happen at build time, so the cascade resolves NitroUI props (`border-curve` becomes `cornerCurve`, `object-scale-down` becomes `contain`). `ios:`/`android:` variants are resolved at build time, so a build without a platform (`nitro-ui bundle` without `--platform`) compiles the styles once per platform and the generated module picks them with NitroUI's `Platform.OS`. The store's `finalizeStyles.nitro.ts` then normalizes what depends on the cascade or variables (one corner radius with `maskedCorners`, font weights, relative line heights, shadows, gradients, percent scales) and splits the result into NitroUI's `layout`, `style`, and component props (typography for `Text`, `resizeMode` for `Image`), cached with the class string; wrappers pass them through unchanged unless explicit `layout`/`style` props are merged on top, and `useResolveClassNames` merges them into one object. `View` is the only component that draws a gradient, and NitroUI's shared style setter throws on one, so every other component gets `sharedStyle`: the style with the color under a gradient instead of it. Values NitroUI would throw on, but a stylesheet commonly produces, are fixed or dropped with a one-time development warning, so a class never crashes a render: percent translates; lengths NitroUI can't parse (only numbers and percent strings, plus `auto` margins, reach the layout setters, so a `calc()` Uniwind couldn't resolve is dropped); percent corner radii; colors NitroUI can't parse (`inherit`, `auto`), checked with NitroUI's own `processColor`, which the host installs as `nitroCapabilities.isColor`, in text, background, border, tint, box shadow, gradient and drop shadow colors (a shadow or gradient with one is left out); line heights that resolve to a non-positive or non-finite value (a relative or percent one multiplies the font size, NitroUI's default 17 without one; `normal` is dropped silently, as NitroUI's default is the font's); `resizeMode` values NitroUI has no case for. A border style without a color gets black, CSS's default, because NitroUI's default differs per platform. `whiteSpace: nowrap` becomes `numberOfLines: 1` and `text-clip` becomes `ellipsizeMode: 'clip'`. Image `filter` is parsed into NitroUI's drop shadows (`drop-shadow()`, its blur halved into a standard deviation); other filter functions are dropped. Below Android API 31 (`Application.supportsShadows` false) box shadows and drop shadows are dropped. Values the stylesheet can't produce by mistake are not validated: like React Native, a value NitroUI rejects throws. In development, a style key NitroUI has no prop for (`zIndex`, `display`, `fontVariant`, ...) logs a one-time warning naming the class string, unless it holds the CSS default, because NitroUI ignores it silently; `display: none` gets its own warning, since the view stays visible, and so does a drop shadow on a component other than Image (wrappers and compiled views pass their component name). NitroUI has no press events, so a wrapper attaches a long press recognizer with no minimum duration for the pressed state, only when its `className` contains `active:`. Like Metro on native, it compiles the CSS entry into a module that imports `uniwind` and calls `Uniwind.__reinit`; in dev it watches imported stylesheets and every file Tailwind scans, so class changes rebuild the styles. Components are compiled with Rolldown's native `RolldownMagicString`, returned from the transform so Rolldown builds the source map. Uniwind doesn't depend on Rolldown: on the first component it loads the copy NitroUI bundles with, resolved through the app's `nitro-ui-cli` and its `nitro-ui-bundler` (Rolldown only accepts its own MagicStrings), and throws an error naming `nitro-ui-cli` if that fails. `nitro-ui-core` and `nitro-ui-renderer` are optional peer dependencies, and so are `react-native` and the Metro packages, which NitroUI apps do not install; only `react` and `tailwindcss` are required.
- Compiled views: the plugin's transform (`bundler/adapters/nitro-ui/compile.ts`) rewrites `<View>`, `<Text>` and `<Image>` from `nitro-ui-renderer` with a literal `className` into Uniwind's own NitroUI host views (`components/nitro-ui/compiled.ts`: `UniwindView`, `UniwindText`, `UniwindImage`) that take one `uw` frame prop (class string plus scope), and adds one scope hook to the component. This removes the wrapper components, so a render costs what NitroUI's own views cost. Only elements whose parents are all compiled elements of a component's own output change, since anything around them could change the scope; elements that need a wrapper keep it (a non-literal class string, `active:`/`focus:`/`disabled:`/`data-`/`aria-` variants, spread props, `ref`, explicit `layout`/`style`, Text typography props or non-text children, Image `resizeMode`). A component the module reads as a value (it could be called as a function, as `List` calls its renderers) and an import name the module declares again are skipped, and a module opts out with a `@uniwind-no-compile` comment. The check is per module: a compiled component imported elsewhere and passed directly as a renderer (`renderers={{ row: Row }}`) is called as a function inside NitroUI's `useMemo`, which logs hook errors in development and keeps the row on the scope of its first render; pass an inline arrow (`item => <Row {...item} />`) or opt the module out. The scope is the Uniwind context plus the screen. Theme, variable, window and safe-area changes are written straight to the mounted compiled views in a microtask, without a render; a frame is resolved again on mount, and a stylesheet reload rewrites every frame. NitroUI lays a root out only after a React commit that changes something, so layout changes written without React re-render a `LayoutAnchor` in each root (`renderRoot.ts`: `useSyncExternalStore` plus an insertion effect, as in Unistyles' NitroUI port).
- NitroUI support needs NitroUI 0.4.0 or later, the first release with app bundler plugins (app.json `bundler.plugins`) and the `nitro-ui` export condition. The peer ranges are `^0.4.0` (0.4.x), like Unistyles' NitroUI package: the integration copies NitroUI's `registerApp` and relies on its prop setters and native view methods, so each NitroUI minor release needs a Uniwind release that is checked against it.

Stability policy: public package and subpath exports are semver-stable. Generated artifact internals are implementation details unless explicitly documented, with two notable user-facing surfaces: generated theme typings and the package `style` export (`uniwind.css`).

Dependency policy: peer dependency floors are support contracts. Raising support floors for Tailwind, React, or React Native requires semver-major unless an upstream ecosystem break makes that impossible to honor.

Workspace dependency alignment: the examples share Expo SDK 58's React Native 0.88 and React 19.3 release lines; React Native presets/configs and React's test renderer must stay aligned with those lines. Expo's compatibility check requires React/React DOM 19.3.0 and React 19.3 types. Development uses Bun 1.4.4 and Node.js matching React Native 0.88's engine range (`^22.13.0 || ^24.3.0 || >=26.0.0`), including Vitest 5. The bare example declares the same Node.js engine range. Formatting uses dprint. jsdom stays on 30.1.1 and release-it on 21.1.0 until the development Node.js baseline reaches 22.22.2 (or 24.15+). TypeScript stays on 6 until the declaration-build tooling supports TypeScript 7's compiler API changes, and native Testing Library stays on 13 until the tests migrate to the async APIs in 14. Babel stays on 7 while the React Native and Expo presets depend on Babel 7 plugins. Lightning CSS remains pinned to 1.30.1; its existing transitive copies stay locked to 1.32.0, constraining Vite to 8.1.6 until that pin is lifted.

## Runtime Model

Platform host:

- `UniwindHost` supplies platform name, window size and changes, color scheme reads/changes/writes, RTL, pixel ratio, font scale, hairline width, and platform colors. Framework-specific quirks (such as React Native version checks) stay inside the host.
- The package entry is platform-neutral; each integration installs its host before styles initialize, with no user setup. React Native: `components/index.ts` (the `react-native` replacement on native) and `components/web/rnw.ts` (every web component, which covers Vite apps that never import `uniwind` from JavaScript) import `platforms/react-native`, and Metro's generated native CSS module requires `uniwind/components` before calling `Uniwind.__reinit`. NitroUI: the `uniwind/nitro-ui` bundler plugin. The install modules (`platforms/*/index`) are listed in `sideEffects`, so bundlers keep these bare imports. Until one runs, `getHost()` returns a placeholder host (unknown platform, empty window, light scheme) so code that reads `Uniwind` before then does not throw (it threw a no-host error before NitroUI support, which broke React Native apps that touch `Uniwind` at module scope); a color scheme it was asked to set is applied when the real host is installed, and `isHostInstalled()` tells the two apart. Tests that skip the bundler (Jest) import `uniwind/components` in their setup file.
- NitroUI has no global window or safe-area API, so the `registerApp` and `renderRoot` wrappers follow the first root view controller: its view's size is the window size (breakpoints and orientation) and its safe-area insets go to `Uniwind.updateInsets`, which an app should not also call. Those insets serve code without a screen (hooks, `withUniwind`); components resolve safe-area utilities with the insets of the closest view controller (`ViewControllerContext`, `components/nitro-ui/screen.ts`), as NitroUI's `useSafeAreaInsets` does, so each navigation screen pads by its own safe area. A screen is read from its native view during render and listened to only while a mounted component uses its insets. The wrappers call NitroUI's `renderRoot`; `registerApp` is a copy of NitroUI's, since it calls its internal `renderRoot`, so keep it in sync. The NitroUI host falls back to fixed values where NitroUI has no API yet: no RTL, pixel ratio and font scale of 1, hairline width of 1, and platform colors resolving to their fallback. iOS throws when the color scheme is read before the first window exists, so the host then reports `light`, and `registerApp`/`renderRoot` read the scheme again once the window exists (`syncColorScheme`), so an app started in dark mode gets the dark theme before its first render. The host does not write the theme's color scheme to NitroUI's `Appearance` yet, so native UI (status bar, keyboard, tab bar) stays on the system scheme: on Android, NitroUI 0.4.0's `Appearance.setColorScheme` recreates the Activity and freezes the app for about 1.5 s per theme switch. It comes back, with a development reset of the forced scheme on attach, once a NitroUI release switches the scheme without recreating the Activity.
- Core modules must not read the host at import time; they read it when attached or when called. Test setups install the host inside `beforeAll`, so `jest.mock`/`vi.mock` calls in test files still apply to core modules.

Native runtime:

- Build output injects a generated stylesheet callback into `Uniwind.__reinit(...)`.
- `UniwindStore` holds generated style records, theme variables, scoped variables, runtime state, and per-theme caches.
- `UniwindStore.getStyles(className, props, state, context, screen?)` resolves classes into React Native style objects. With a screen (NitroUI only), class strings that read the safe area resolve with that screen's insets and add them to their cache key; the store learns which class strings read it on their first resolve.
- Cache keys include class names, component state, whether theme is scoped, layout direction, and a key derived from the merged `ScopedVariables` map. Class strings with data variants also key on the values of the `data-*` props their rules read.
- During resolve, `ScopedVariables` overrides are overlaid onto a prototype-chained clone of the theme vars so unset variables fall through to the theme.
- Resolved styles subscribe to only dependencies they use, then invalidate cache entries on change.
- Runtime dependencies are represented by `StyleDependency`: theme, dimensions, orientation, insets, font scale, RTL, adaptive themes, and variables.
- Native style resolution calls each rule's build-generated `matches(rt, context, props, state, vars)` predicate. Predicates contain only that rule's screen width/height, orientation, theme, RTL, active/focus/disabled, and `data-*` conditions, respecting scoped themes and layout direction. Data-dependent rules carry the names of the `data-*` attributes they read so cache keys can include those props; expected values and other condition metadata stay at build time.
- Native post-processing adapts CSS concepts to RN shapes, including line-height multipliers, shadows, transforms, gradients, visibility, borders, outlines, font variants, and filters.

Web runtime:

- Web keeps styles in CSS and passes `{ $$css: true, tailwind: className }` through RNW style arrays.
- `getWebStyles` uses a hidden DOM element to compute style values when a JS value is needed, such as color extraction or `useResolveClassNames`.
- `CSSListener` tracks active CSS rules and media queries, then notifies subscribers when class-dependent media rules change. Candidate rules are cached by class string and invalidated when stylesheets are processed or media rules are toggled; computed values and selector matching remain live. After scanning newly discovered stylesheets, it emits a variables notification so JS-resolved styles refresh when CSS arrives after module initialization, including Metro web development startup. Deferred scans safely return if `document` has been removed before they run, such as during test environment teardown.
- `ScopedTheme` renders a `div` with the theme class and `display: contents` on web.
- `LayoutDirection` renders a contents-style wrapper with `direction`/`dir` semantics so RTL/LTR variants can be scoped to a subtree.
- `ScopedVariables` renders a `display: contents` wrapper and sets its variables as inline custom properties on that wrapper, so the real DOM cascade resolves `var(--name)` to the scoped value for every descendant (numbers become px). During JS reads (`getWebVariable` / `useResolveClassNames`) it also applies the variables to the private hidden `dummyParent`. Each read compares variable values against the applied inline properties, including changes made in place to the same variables object. Unchanged values avoid writes; switching scopes removes stale properties and applies changed values.
- Dynamic CSS variable updates are written into a generated `#uniwind-dynamic-styles` style element.

Shared runtime:

- `Uniwind.setTheme(theme | 'system')` switches explicit themes or returns to system-adaptive light/dark.
- `Uniwind.currentTheme` and `Uniwind.hasAdaptiveThemes` back `useUniwind`.
- `Uniwind.updateCSSVariables(theme, variables)` updates theme variables and notifies variable subscribers.
- `Uniwind.updateInsets(insets)` is native-only behavior and updates safe-area-style runtime values.
- `ScopedTheme` sets `UniwindContext.scopedTheme`; scoped subtree ignores global theme changes for style resolution.
- `LayoutDirection` sets `UniwindContext.rtl`; scoped subtree uses that direction for RTL/LTR variant resolution instead of global runtime RTL.
- `ScopedVariables` sets `UniwindContext.variables`; the subtree overrides CSS variables for style resolution and `useCSSVariable` without mutating the global theme. Nested providers merge with ancestors, nearest wins.

## Build And Bundler Model

Configuration shape:

- `cssEntryFile`: required CSS entry path, resolved from `process.cwd()`.
- `extraThemes`: optional named themes added to default `light` and `dark`.
- `dtsFile`: optional generated declaration file path, default `uniwind-types.d.ts`.
- Metro-only `polyfills.rem`: custom rem base, default `16`.
- Metro-only `debug` and `isTV` flags exist in types.

Compilation flow:

- `compileTailwind` reads `cssEntryFile`, runs Tailwind v4 compile, scans files under the CSS entry directory, and builds final CSS.
- `compileCSS` routes to web or native by platform.
- `compileWebCSS` runs Lightning CSS with `UniwindCSSVisitor` and returns CSS.
- `compileNativeCSS` runs `ProcessorBuilder`, serializes variables, scoped variables, and native stylesheet metadata into JS source.
- `UniwindBundlerConfig.generateArtifacts` writes CSS artifacts and generated theme typings.
- Generated artifacts are rewritten in place and Metro regenerates them from a worker pool, so `buildCSS` and `buildDtsFile` write through `writeFileAtomicSync`: a unique temporary file next to the target, renamed over it. Readers racing the write see the whole old file or the whole new one, the rename breaks the package manager's hardlink into its content-addressable store instead of mutating the shared copy, and a rename a lock refuses is retried before it fails the build.
- Internal package aliases such as `@/*` are only safe inside `packages/uniwind/src/bundler`. Bundler files are built and transformed to JS, but runtime/component/hook/HOC files are published directly as `.ts`/`.tsx` React Native entrypoints, so aliases in those files are not rewritten.

Metro integration:

- `withUniwindConfig(config, uniwindConfig)` patches Metro graph support for uncached modules.
- Metro adds `css` as source extension and removes it from asset extensions.
- Metro transformer handles the configured CSS entry file specially. In development, native entries declare imported local CSS files as Metro dependencies, including nested imports and workspace files resolved outside `node_modules`, so token-only edits trigger recompilation. The generated `uniwind.css` is never declared (compared by real path): when uniwind is linked, `@import 'uniwind'` resolves to it outside `node_modules`, and every artifact write would rebuild the entry. Dependencies are collected afresh on each compile.
- Non-entry native CSS is an empty module in plain Metro; Expo keeps its own CSS handling. Web CSS handling is unchanged.
- Metro transformer worker selection is lazy, cached per Expo/non-Expo config type, and follows Expo transformer paths or Expo-specific config markers.
- Native platform CSS transforms into a JS module that calls `Uniwind.__reinit(...)` with a fingerprint of the generated styles and themes. During development, the native runtime skips reinitialization when that fingerprint is unchanged.
- Web platform CSS transforms into CSS plus web runtime setup.
- Resolver swaps React Native component imports to Uniwind-aware implementations where needed.
- On native, `react-native` resolves to `src/components/index.ts`, which defines lazy getters for the Uniwind wrappers and forwards every other key of the real `react-native` module through lazy getters, so new React Native or out-of-tree platform exports pass through without a hand-written list.
- On web, imports originating inside React Native Web keep their original components, preventing cycles through Uniwind wrappers. Animated component imports still receive wrappers, matching the native resolver, and the internal `createOrderedCSSStyleSheet` override remains active. Application and third-party component imports still resolve to styled wrappers.
- `uniwind` and `uniwind/*` requests resolve from `<projectRoot>/package.json`, so every importer gets the app's copy. If the configured resolver returns a source file outside this package (e.g. Expo autolinking resolution picks a hoisted public `uniwind` while Pro is installed under an alias such as `"uniwind": "npm:uniwind-pro"`), the request is resolved again with Metro's default `metro-resolver`.
- `culori` requests from inside this package resolve by file path to culori's `src/index-fn.js`, which registers no color spaces, so tree shaking can drop the ones CSS cannot express. The runtime registers the CSS Color 4 spaces itself (`src/core/colorModes.ts`). Runtime code imports plain `culori`, never `culori/fn`: that subpath is ESM-only and needs package exports, which would break app Jest setups and Metro without exports. Jest, Node, and other bundlers get culori's main entry with every space registered.

Vite integration:

- `uniwind(config)` returns a pre-Vite plugin.
- Vite aliases `react-native` to Uniwind web components, except imports from Uniwind internals resolve back to `react-native-web`.
- `culori` imports from Uniwind internals resolve to `culori/fn`, as in the Metro resolver.
- Vite replaces RNW `createOrderedCSSStyleSheet` with Uniwind's ordered stylesheet implementation.
- Vite uses Lightning CSS with `UniwindCSSVisitor`.
- Vite generates artifacts on `buildStart` and `generateBundle`.

## CSS Processing

Native processing converts Tailwind-generated CSS into metadata-rich style records.

Build-time stylesheet templates collect each rule as `{ style, meta }`: CSS declarations live in `style`, while media/selector conditions, importance, and cascade ranks live in `meta`. Native conversion reads declarations directly from `style` and emits the existing runtime `Style` record format.

Important concepts:

- A runtime `Style` record stores entries, a generated `matches` function, the `data-*` attribute names it reads (or `null`), dependencies, important properties, and normal and important cascade ranks (`complexity` and `importantComplexity`). Media/selector condition metadata stays in build-time templates. Platform conditions are filtered at build time and are not emitted as a runtime flag.
- Native property precedence is computed at build time from importance, cascade-layer priority, supported selector specificity, and compiled CSS order. Named layer statements, reopened layers, nested layers, anonymous layers, and unlayered rules participate; important declarations reverse layer priority. Every important rank is above every normal rank. Runtime resolution filters matching rules and compares the appropriate rank per property, independent of className token order or minimum-width priority.
- Specificity covers the selectors native already supports: classes, state pseudo-classes and data attributes contribute; `:where(...)` and media queries do not. Nested selectors inherit their parent's specificity. This is author-rule precedence for supported selectors, not a general DOM selector engine or support for inheritance, animations, transitions, `@scope`, or `revert-layer`.
- CSS variables live in `vars`; theme and platform-scoped variables live in `scopedVars` with internal prefixes.
- The processor treats declarations under `:root` or outside class rules as variables.
- Theme variants are recognized from known theme names.
- Variant tokens (`:active`, `:focus`, `:disabled`, `:where(.theme)`, `:dir()`, `[data-x]`) are read from two selector shapes: nested under the class as `&:active` (Tailwind < 4.3.3) and flattened into the class selector as `.active\:x:active` (Tailwind >= 4.3.3). A selector carrying any token the runtime cannot observe (e.g. `[aria-disabled="true"]`, alone or stacked with a supported variant) is skipped, never applied under a weaker condition.
- Data attribute variants support boolean `data-x` and exact `data-x="value"` matching against component props.
- Media queries drive dimensions, orientation, color scheme, platform, and native/web-specific conditions. Native width and height comparisons preserve `>`, `>=`, `<`, `<=`, and equality directly, without epsilon offsets or fixed decimal-place rounding. Before unit conversion, media values normalize Lightning CSS's widened float32 numbers to the shortest decimal that round-trips to the same float32, preventing parser artifacts such as `390.1000061035156` from changing a `390.1px` boundary. Range intervals, compound conditions, comma-separated alternatives, and nested media blocks retain their boolean grouping. Viewport-relative bounds are evaluated when matching, and width/height predicates subscribe to dimensions changes.
- Important declarations are preserved as `importantProperties` using the emitted native entry names after CSS-to-RN conversion. Expanded, renamed, and generated entries (including `--uniwind-em`) inherit their declaration's importance; when declarations in one record emit the same entry, important values take precedence.
- Repeated declarations retain their last declaration position before native conversion, so overlapping shorthand and longhand entries with equal importance resolve in effective CSS declaration order.
- Native media types treat `all` and `screen` as matching and `print` as nonmatching. Unsupported media types/features are ignored through negation and logical grouping, preserving utilities such as `not-hover` while retaining supported conditions in the same query. Ignored conditions stay distinct from boolean `true`/`false` during compilation and add no runtime dependency.
- Unsupported CSS features may be silently ignored on native. Prefer documenting support coverage over adding noisy runtime failures for every unsupported CSS construct.
- `platform-color(<name>..., <fallback>)` compiles to React Native's PlatformColor objects: a name starting with `?` or `@` is an Android resource, any other an iOS semantic color, and the last of two or more arguments is the fallback, which is the whole color on a platform without a name and on web. The `fallback` key is sent only from React Native 0.88, where native reads it (Android's View props still throw on a name that does not resolve). Android resolves a color only when its prop changes, so its object carries the appearance it was resolved in and the class depends on theme and color scheme.
- Tailwind composes `filter` from per-utility `--tw-*` variables and relies on `var(--x,)` empty fallbacks for unset parts, so `Var` resolves those to an empty string. Each filter function compiles to `rt.filterFn(name, amount, unit)` because `addMissingSpaces` would otherwise corrupt an inline `blur(${...}px)` template.
- Filter runtime support is platform-dependent: Android applies filters at the default release level (blur and drop-shadow need API 31+, and one blur in the chain sends the whole chain down that path), while iOS renders blur/grayscale/saturate/contrast/hue-rotate only behind the `enableSwiftUIBasedFilters` React Native feature flag — experimental in RN 0.83-0.86, canary in 0.87, absent before 0.83.
- `backdrop-filter` has no RN equivalent and is still dropped.
- `border-start-end-radius` and `border-end-start-radius` are emitted as `borderTopEndRadius` and `borderBottomStartRadius`: Android below RN 0.87 maps `borderStartEndRadius`/`borderEndStartRadius` to the wrong corners, while the top/bottom aliases resolve to the same corners on every platform and version. `borderStartStartRadius`/`borderEndEndRadius` pass through.
- `text-align: start/end` passes through as `textAlign`; RN resolves `end` from 0.87 (older versions fall back to natural alignment).
- `font-variation-settings` maps to `fontVariationSettings` with axis tags re-quoted at runtime once variables resolve (`'wght' 650`), which RN applies from 0.88; unquoted tags are rejected on both iOS and Android.

Web visitor behavior:

- Theme root rules in Tailwind theme layer become theme class rules, whether the variant is nested under `:root` (Tailwind < 4.3.3) or flattened into `:root:where(.dark, .dark *)` (Tailwind >= 4.3.3).
- Theme-prefixed class rules are scoped with CSS `@scope` to selected theme classes and excluded from other themes.
- Visitor state is cleaned between transforms.

## Components And HOC

Native components:

- React Native 0.88's generated `VirtualizedListProps` is a type alias built from `ScrollViewProps`, so header/footer class-name props are augmented through `ScrollViewProps`. Keep the legacy `VirtualizedListWithoutRenderItemProps` augmentation for older supported React Native versions.
- Native wrappers import the underlying `react-native` component.
- `useStyle(className, props, state)` resolves `className` through `UniwindStore` and subscribes to style dependencies.
- Most components combine generated style before user style: `[generatedStyle, props.style]`, preserving user overrides.
- Stateful components such as `Pressable` pass `pressed`, `focused`, and `disabled` state into style resolution.
- Accent-capable components use `accentColor` extraction helpers where needed.
- `Text` passes `line-clamp` as `numberOfLines`, and `[line-break:*]` / `[word-break:auto-phrase]` as React Native's `lineBreak` / `wordBreak` Text props (RN 0.89+, Android 13+), only with values React Native takes; user props win. `[experimental-text-width-mode:*]` becomes the `experimental_textWidthMode` style.

Web components:

- Web wrappers import from `react-native` as resolved by bundler aliases.
- Web wrappers map `className` to RNW CSS style markers through `toRNWClassName`.
- Web wrappers pass generated `dataSet` so data attribute variants can match.
- `InputAccessoryView` wraps React Native Web's export when available (0.21.3+) and uses `View` with older React Native Web versions, while supporting Uniwind classes and data attributes.

`withUniwind`:

- Auto mode maps `className`-style props to matching RN style props and color class props to color props.
- Manual mode maps custom class props to custom target props and can extract a single style property.
- Native mode resolves to concrete RN style objects.
- Web mode usually emits RNW CSS style markers and uses computed style only for extracted values.

## Testing And Quality Gates

Package scripts:

- `bun run build`: unbuild package outputs.
- `bun run check:typescript`: TypeScript no-emit check.
- `bun run lint`: oxlint on `src`.
- `bun run circular:check`: dpdm circular dependency check.
- `bun run test:native`: Jest native tests, run twice: as written and with `src` compiled by React Compiler (`babel-plugin-react-compiler`).
- `bun run test:web`: Vitest web tests.
- `bun run test:types`: type-level tests.
- `bun run test:e2e`: Playwright e2e tests.

Root scripts use Turbo for monorepo-wide build, typecheck, lint, test, format, and circular checks.

The release workflow runs the build, type checks, lint, formatting, circular dependency checks, and all test suites before releasing, then fails if `uniwind.css` differs from the committed file: npm publishes it as it is on disk, and the root `postinstall` marks it `assume-unchanged`, so `git status` does not show rewrites. It uses release-it to bump the version and generate the changelog, then follows release-it's default order: publish to npm, push the release commit/tag, and create the GitHub release. Husky is disabled for the release commit because the workflow has already run the checks. The package's release-it configuration controls npm provenance, public access, and prerelease tags. Dry runs use release-it's `--dry-run`, and pending release issues are closed only after the full release succeeds.

Testing layout:

- `tests/native`: component behavior and native style parsing.
- `tests/web`: web config, components, and HOC behavior.
- `tests/type-test`: public type expectations.
- `tests/e2e`: browser checks for web style extraction and generated artifacts.
- `apps/nitro-ui/src/__tests__/*.harness.tsx`: NitroUI on-device tests, run inside the example app with `nitro-ui test --platform ios|android`; they read real native views and cover wrappers, compiled views, per-screen insets, `withUniwind`, and the color scheme. On Android, stop the example's dev server first.

Native test setup disables Node's optional `module.register` and `module.registerHooks` before importing Tailwind. Jest 30 cannot run these loader hooks in its module sandbox; Tailwind uses its normal module-loading path when the hooks are unavailable.

`@import "uniwind"` in `tests/test.css` resolves to the package's `uniwind.css`. Native test setup builds that file for a project without theme variables (`tests/default.css`), which matches the committed file, never from the test themes, so a test run leaves the published artifact unchanged.

The bare example's React Native CLI uses Metro 0.87 internally, matching Expo SDK 58; the uniwind package's Metro development dependency uses 0.87.1. Metro dependency upgrades must pass the bare production bundle checks.

Source-of-truth policy: repository code and tests win for implementation details. External docs at `docs.uniwind.dev` describe intended public behavior and should be updated when public behavior changes.

## Engineering Constraints

- Runtime performance matters. Prefer build-time CSS processing and narrow runtime invalidation over broad recomputation.
- Preserve user style precedence when adding component wrappers.
- Keep native and web behavior aligned unless platform constraints require divergence.
- Any new runtime dependency should map to `StyleDependency` and invalidate only affected subscribers.
- Theme-aware changes must account for global theme, adaptive system theme, and `ScopedTheme`.
- CSS variables must keep lazy getter semantics on native because values may depend on current runtime state.
- Apps may compile Uniwind's source with React Compiler, for example a workspace-linked copy. Hooks that read runtime state during render, such as `useStyle` and `useUniwind`'s snapshot, opt out with `'use no memo'`; otherwise the compiler caches the read and returns stale values.
- Avoid introducing compatibility paths without known consumers or persisted behavior.
- Add tests for native, web, and types when changing public API or cross-platform behavior.
