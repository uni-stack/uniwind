# Class support on NitroUI

Contents:

1. Translated at build time or at runtime
2. Dropped, and what to do instead
3. Variants
4. Where each class ends up

Uniwind compiles the same Tailwind classes as on React Native, then maps them to NitroUI's props. Nothing here is a type error: unsupported classes are reported in the development log, once per style key, with the class string that produced them.

## 1. Translated

Leave these as they are.

| Classes | NitroUI | Notes |
| --- | --- | --- |
| `bg-<color>` | `background` | |
| `bg-linear-*`, `from-*`, `via-*`, `to-*` | Gradient `background` | Drawn on `View` only. Other components get the `bg-<color>` under the gradient, or no background |
| `rounded-*` | `cornerRadius` | |
| `rounded-t-*`, `rounded-tl-*`, `rounded-s-*`, ... | `cornerRadius` + `maskedCorners` | One radius per view: different radii collapse to the largest. Corners with radius 0 stay square. Percent radii (`rounded-[50%]`) are dropped with a warning |
| `border-continuous` | `cornerCurve` | |
| `border`, `border-<n>`, `border-<color>` | `borderWidth`, `borderColor` | All four sides only. A border style class without a color gets black |
| `translate-*` | `translateX`, `translateY` | In points only. Percent translates (`-translate-x-1/2`) are dropped |
| `scale-*`, `rotate-*` | `scale`, `scaleX`, `scaleY`, `rotate` | Rotation in degrees |
| `font-thin` ... `font-black` | `fontWeight` | NitroUI has four weights: below 500 is `regular`, then `medium`, `semibold`, and `bold` from 700 |
| `text-left` / `text-right` | `textAlign: 'start'` / `'end'` | |
| `leading-*` | `lineHeight` | Relative and percent line heights multiply the font size (NitroUI's default 17 without `text-<size>`) |
| `line-clamp-*`, `truncate`, `whitespace-nowrap` | `numberOfLines` | `truncate` and `whitespace-nowrap` become one line |
| `text-clip` | `ellipsizeMode: 'clip'` | |
| `object-cover`, `object-contain`, `object-fill`, `object-none`, `object-scale-down` | `Image` `resizeMode` | `fill` is `stretch`, `none` is `center`, `scale-down` is `contain` |
| `accent-*` | `tintColor` | On `Image` in `className`. On other components only through `withUniwind` color props |
| `ms-*`, `me-*`, `ps-*`, `pe-*`, `start-*`, `end-*` | `marginLeft`, `paddingRight`, `left`, ... | Left-to-right, NitroUI has no RTL |
| `inset-*`, `inset-x-*`, `inset-y-*` | `top`, `right`, `bottom`, `left` | |
| `basis-auto` | `flex: 0` | Undoes a default `flex` (on `ScrollView`, `List`) |
| `w-auto`, `h-auto`, `max-w-none` | removed | Auto is NitroUI's default |
| `shadow-*`, `shadow-<color>` | `boxShadow` | Dropped below Android API 31 |
| `drop-shadow-*` | `Image` drop shadow `filter` | Drawn on `Image` only. Dropped below Android API 31 |
| `pt-safe`, `pb-safe-offset-*`, `ps-safe-or-*`, ... | Safe-area padding and margins | The insets of the screen the component is on (closest view controller), not of the window |

Flex, sizes, min/max sizes, margins, paddings, gaps, positions, `overflow-hidden`, `overflow-visible`, `opacity-*`, `text-<color>` and `text-<size>` map one to one.

## 2. Dropped, and what to do instead

These are ignored with a development warning. Decide per class.

| Classes | What to do |
| --- | --- |
| `hidden` (`display: none`) | The view stays visible. Render it conditionally: `{isOpen && <View ... />}` |
| `invisible` | No equivalent. Render conditionally, or `opacity-0` if it must keep its space |
| `z-*` | Order the views: later siblings draw on top |
| `font-sans`, `font-mono`, custom `--font-*` families | No font family from `className`. Remove the class and tell the user; fonts are a NitroUI concern |
| `tracking-*`, `italic`, `underline`, `line-through`, `uppercase`, `lowercase`, `capitalize` | No equivalent. Remove, and tell the user what is lost. Transform the string itself for casing |
| `border-t-*`, `border-x-*`, ... (per-side widths and colors) | One border per view. For a single edge, draw a thin child `View` |
| `border-dashed`, `border-dotted` | Solid only. Remove |
| `basis-*` (other than `basis-auto`) | Use `flex-*`, or `w-*` / `h-*` |
| `content-*` (align content) | No equivalent. Remove |
| `overflow-auto`, `overflow-scroll` | No equivalent. Use `overflow-hidden` or `overflow-visible`, or a `ScrollView` for scrolling |
| `skew-*` | No equivalent. Remove |
| `blur-*`, `grayscale`, `brightness-*`, other filters | Only `drop-shadow-*`, on `Image`. Remove the rest |
| `pointer-events-none` | NitroUI's `isUserInteractionEnabled={false}` prop on the view |
| `bg-linear-*` on anything but `View` | Wrap the component in a `View` that has the gradient |
| `drop-shadow-*` on anything but `Image` | Use `shadow-*` on a `View`, or move it to the `Image` |
| Unresolved `calc()` lengths (`w-[calc(100%-20px)]`) | Dropped. Use a percent, a fixed size, or flex |
| `platform-color(...)` | Always resolves to its fallback. Use a theme variable |

## 3. Variants

| Variant | On NitroUI |
| --- | --- |
| `dark:`, `light:`, custom theme variants, `ScopedTheme` | Work |
| `sm:`, `md:`, ..., `portrait:`, `landscape:` | Work. The window is the size of the app's first root view |
| `ios:`, `android:` | Work, resolved at build time |
| `active:` | Works on every component that accepts `className`: Uniwind attaches a long press recognizer with no minimum duration. It is attached only when the class string contains `active:`, and it can take touches from other recognizers on the same view |
| `focus:` | Never matches: NitroUI's `TextInput` reports no focus changes. Remove it and tell the user |
| `disabled:` | Never matches. Put the condition in the class string (`${disabled ? 'opacity-50' : ''}`) |
| `rtl:`, `ltr:` | Match only inside `<LayoutDirection rtl>`, which scopes the variants but doesn't flip the views. The app is always left-to-right |
| `data-[...]` | Read from the component's `data-*` props, as on React Native |

## 4. Where each class ends up

Uniwind splits a class string into NitroUI's props. This matters when something seems ignored:

- **Layout** (NitroUI's `layout` prop, on every component): flex, sizes, margins, paddings, gaps, position and offsets, `overflow`, `borderWidth`, `aspectRatio`.
- **Style** (NitroUI's `style` prop): `background`, `borderColor`, `opacity`, corner radius and curve, translate/scale/rotate, `boxShadow`, `tintColor`. A gradient background only on `View`, a drop shadow `filter` only on `Image`.
- **Text props** (only on `Text`): `color`, `fontSize`, `fontWeight`, `lineHeight`, `textAlign`, `numberOfLines`, `ellipsizeMode`. On `TextInput` and every other component these classes do nothing.
- **Image props** (only on `Image`): `resizeMode`.

An explicit `layout` or `style` prop is merged over the className, and explicit `Text` props win over the className.
