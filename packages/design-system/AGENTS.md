# @delacour/design-system — The Axes, the Resolver and the CSS

The data behind `apps/playground`'s `/theme` customizer, plus everything that
turns a choice into text: a resolver, a preset codec and the CSS emitters.

It exists because two apps need the same answer. The playground composes a theme
on a device; `apps/web` composes the same axes at `/theme` and renders their CSS.
While the axes lived under `apps/playground/src/`, only one of them could.

## What is in here

| Module | Import | What it is |
| --- | --- | --- |
| `base-colors.ts` | `@delacour/design-system/base-colors` | `BASE_COLORS` — 8 neutral ramps, light and dark: shadcn's seven (`neutral` adjusted for contrast) plus the house `graphite` |
| `themes.ts` | `…/themes` | `ACCENT_THEMES` — 17 shadcn accents plus the house `delacour`, ~9 tokens each |
| `styles.ts` | `…/styles` | `STYLES` — 9 geometry bundles: shadcn's eight, Vega … Rhea, plus the house `vela` |
| `radii.ts` | `…/radii` | `RADII` — five corners, `default` deferring to the style |
| `fonts.ts` | `…/fonts` | `FONTS` — 26 families, each carrying its TTF-embedded name |
| `config.ts` | `…/config` | `DesignSystemConfig`, `DEFAULT_CONFIG`, `normalizeConfig`, `withAxis` |
| `resolve.ts` | `…/resolve` | `resolveTokens` — the composition, and the whole algorithm |
| `preset.ts` | `…/preset` | `encodePreset` / `decodePreset` — a config as a short shareable code |
| `emit.ts` | `…/emit` | `resolveTokens`' output as CSS someone can paste |
| `convert.ts` | `…/convert` | a web `globals.css` into this library's `theme.css` — what `delacour theme` runs |
| `house.ts` | `…/house` | `HOUSE_CONFIG` and `HOUSE_PRESET_CODE` — the studio's own preset, plus `PRESET_SHORTCUTS` both customisers offer |
| `contrast.ts` | `…/contrast` | `contrastRatio` — WCAG 2 contrast between two `oklch()` literals, dependency-free, for the ramp tests |
| `contrast-audit.ts` | `…/contrast-audit` | `auditContrast` / `contrastFailures` — every token pair the library draws, checked against WCAG 2.2 AA for one resolved theme |

No `"."` barrel, deliberately. `apps/playground/app.config.ts` reads only
`FONTS`, and Expo loads that file through Node's CJS resolver — a barrel would
make every `expo prebuild`, `expo start` and `expo config` transpile and evaluate
all nineteen hundred lines of oklch data to get at one array.

## Nothing in here imports React Native

That is the rule the whole package is built to keep, and it is not stylistic.
React Native ships Flow-typed source Bun's transpiler cannot parse, so a single
`react-native` import anywhere in this graph would take the entire resolve matrix
out of `bun test` — and that matrix is the only thing standing between a renamed
token and a customizer that writes a name no component reads.

`design-system.test.ts` is what it buys: it reads
`packages/react-native-ui/src/styles/theme.css` **as source text** and asserts every
name any axis writes is one the library actually declares. It reads the CSS by
relative path rather than depending on `@delacour/react-native-ui` — the move
`apps/web`'s `tokens-page.test.ts` and `app.css.test.ts` already make, and what
keeps the dependency arrow pointing one way.

The React Native half stays in the app:
`apps/playground/src/design-system/store.ts` is MMKV plus
`Uniwind.updateCSSVariables`, and it is the one file there that touches either.

## Geometry is numbers here and units in the CSS

`STYLES` carries `radius: 10`, not `"10px"`. Uniwind's `createVarGetter` parses
colours with culori and passes everything else through unchanged, so a length
reaches React Native as a string and `height`, `borderRadius` and `fontSize`
ignore it with no error at all. Values in `tokens.css` escape this because the
bundler converts their units at build time; a runtime override does not.

So the numbers are the canonical form and `emit.ts` adds the units on the way
out: `--radius` in `rem` (÷ 16, so Vega's `10` is the `0.625rem` `tokens.css`
already ships), every other geometry token in `px`.

## The copied file carries the scales, not just the palette

`emitShadcnCss` writes four blocks: `:root`, `.dark`, then `@theme` and
`@theme inline`. The palette comes first because it is what a reader scans for
and the only part that differs between two of these files; the scales come after.

**The baseline is not decoration.** The Style axis writes button heights, field
heights, the icon scale and the screen gutter, so a copied palette on its own
arrives with none of the geometry that made the theme look the way it did — every
`h-button-md` and `size-icon-md` resolves to nothing. The `@theme` block is the
*resolved* geometry, so Rhea's file carries Rhea's numbers.

`--radius` is declared once, in `@theme`, where `tokens.css` declares it. Two
copies in one file would be a later-wins race between blocks, and the loser would
be whichever one the reader edited.

`--text-xs` … `--text-3xl` and the `@theme inline` corner ramp are **restated**
in `emit.ts` rather than resolved, because no axis varies them. `emit.test.ts`
reads `tokens.css` and fails if the copies drift — and asserts outright that
Vega's whole `@theme` block equals the shipped one, since Vega is the identity
style.

`emitNativeCss` is the other half, and since `/theme` shows it first it is the
one most readers copy. `emit.test.ts` holds the default preset's native output
equal to `packages/react-native-ui/src/styles/theme.css` — every `@variant` block and
the alias names, declaration for declaration, comments aside. That is the
one-file contract: what `init` ships and what the page emits with no preset are
the same theme, so "reset" on the page and a fresh `init` cannot disagree. Two
things had to move for it to hold. The shipped chart ramp is shadcn's neutral
greys, which is what `shadcn init` writes today. And `DEFAULT_CONFIG.font` is
`system` — `SYSTEM_FONT` in `config.ts`, a sentinel like `inherit` rather than a
`FONTS` entry, resolving to no family so the converter fills in each platform's
own sans. A default naming Geist read as Geist only in an app that had loaded
it, and as the system font, silently, everywhere else. Its ordinal was
appended; the golden codes minted under Geist still decode to Geist.

**`parseTheme` routes geometry into `native`, wherever it was declared.** A
reader may still run the web file through `delacour theme`, so
geometry arriving in `@theme` or `:root` has to come back out in
`@variant native`. Left in the palette, Uniwind inlines it at build time and
`h-button-md` stops being something a consuming app can retune at runtime — which
is the whole reason that block exists.

## A preset code is a promise

`encodePreset` produces a short opaque string that ends up in a URL someone
bookmarks, pastes into a chat, or reads off a phone. **A code must never come to
mean a different theme.**

That is why the wire format is built on **declared ordinals** — an explicit
`name → number` table per axis in `preset.ts` — and never on array position.
`STYLES` and `ACCENT_THEMES` are in shadcn's own editorial order, and reordering
them is a plausible change; if a code's meaning rode on that order, every link
ever shared would silently repoint.

The rules that follow, each enforced by `preset.test.ts`:

- **Ordinals are append-only.** Never renumber, never reuse a retired number.
- **A format change bumps the version byte**, and the golden-code table in the
  test is replaced rather than re-baselined. A failure there means every shared
  preset has been invalidated, which is a decision, not a rebase.
- **A trailing checksum byte** means a truncated or mistyped code is rejected
  rather than silently decoding to some other theme.
- **Decoding falls back per axis.** An ordinal this build does not know costs
  that one axis, not the other six — the same reasoning `normalizeConfig`
  applies to persisted state, with more force, because a link outlives the build
  that wrote it by longer.

`decodePreset` validates **every** axis itself. It cannot lean on
`normalizeConfig`, which only checks `theme` and `chartColor` against the base
colour and lets a stale `style`, `font` or `radius` through untouched.

Base64url is hand-rolled against RFC 4648 §5 rather than reaching for
`btoa`/`atob`: this module has to load under Bun's test runner, Metro, Vite's SSR
and Node's CJS config loader, and it stays dependency-free so it can.

## `withAxis` is the move both customizers make

Changing one axis is not a spread, because one axis invalidates another:
`palettesForBaseColor` hides the other base colours from the Theme and Chart
Color lists, so moving Base Color from `stone` to `zinc` leaves `theme: "stone"`
naming a palette that axis no longer offers.

`withAxis(config, key, value)` is that one change plus `normalizeConfig`, and it
is here rather than in either app because both make the move — the playground's
`setAxis` writes it to MMKV, and `apps/web`'s `axisOptions` encodes it into the
`href` of every option link. Two copies of this rule is exactly the drift the
package exists to prevent.

## Composition is shadcn's, and the order IS the precedence

`resolveTokens` is the whole algorithm: a base colour's full ramp, an accent
spread over it, the chart hues overwritten, then the style's geometry, then
radius last so that axis can square a style's corner without replacing the rest
of its numbers. There is no merge strategy beyond object spread.

Two departures from shadcn, both deliberate, both asserted:

- **An accent carries no `secondary`.** shadcn hardcodes it to a zinc grey
  whatever the base colour, so stone + blue gives a stone page with a zinc
  secondary — invisible on a web card, obvious on `Button variant="secondary"`.
- **Geometry is a real axis.** shadcn's styles are stylesheets and write no
  variables at all; here a style is a bundle of numbers, so it composes with the
  palette in the same pass.

**Vega is the identity element.** It restates the library's own numbers, so
selecting it leaves an app exactly as `react-native-ui` ships — asserted against
`theme.css` rather than against a copy.

## `convert.ts` lives here, not in the CLI

It is `delacour theme`'s entire implementation, and it is pure — a string in, a
string out, with no imports from outside this package. It moved for two reasons: `packages/cli` has
no `exports` map (only `bin` and `files: ["dist"]`), so nothing outside it could
import the module; and `emit.ts` needs it to produce the native `theme.css`
shape, which would otherwise be a second implementation of a shipped command.

The CLI still owns the I/O in `commands/theme.ts`, and bundles this file into its
`dist` — `tsdown.config.ts` sets `deps: { alwaysBundle: [/.*/] }`, so a workspace
dependency inlines exactly as `commander` and `zod` already do.

## The house preset is not the default

`graphite` and `vela` are the two axis values the house added, each appended after shadcn's own
(base ordinal 7, palette ordinal 25, style ordinal 8). `graphite` is neutral's hue with a lifted dark
page (`L 0.188`, card a step up, sidebar a step down), alpha `border` and `input` in **both** modes,
opaque fills (alpha compounds where the library stacks fills), and a categorical chart ramp — five
hues, not a sequential one, so `contrast.test.ts` holds only `chart-1` to 3:1 in both modes and keeps
the darkening rule for the amber ramp. `vela` is 32/36/44 controls over a 12/13/15 type scale: dense
enough for a mono UI, with 36 as the smallest comfortable touch height.

`house.ts` names the studio's own look — the `graphite` base (which is also its own accent and
chart ramp), JetBrains Mono for the UI and the headings alike, a `medium` 10pt corner and the dense
`vela` geometry — and pins its code, `AQgHGRkTEwPe`. The previous studio look (zinc, the `delacour`
amber, Inter under Outfit, `small`) survives as `DELACOUR_AMBER_CONFIG`, the second preset
shortcut, still at `AQACGBgCCgLk`, so every link that was shared to it still opens it. `apps/web` paints itself from it and `apps/playground` opens in
it; that is the product's pitch proven on our own surfaces. It lives here rather than in either app
because both read it, and because the CLI must not: `delacour init` ships `DEFAULT_CONFIG`, the
neutral identity theme that `theme.css` declares, and `house.test.ts` fails if the two ever meet.

The `delacour` accent exists for the same reason. shadcn's `amber` puts amber-800 at the dark
`primary`, a brown that reads muddy on a zinc page; the brand hex `#FBBF24` only appears there as
`chart-2`, and Tailwind's current amber steps are an orange beside the mark. So the house accent is
appended as the eighteenth, ordinal 24, with every value converted from the site's own hex: `#fbbf24`
at the dark `primary`, `#d97706` in the light. Appended, never inserted — see the preset section.

Its chart ramp is the site's amber-300 … amber-700 in the dark only. In the light that ramp's first
step was 1.4:1 against a white card — a single-series line or bar in `chart-1` was a highlight, not a
series — and no amber lighter than about `L 0.67` clears WCAG's 3:1 non-text minimum on white. So the
light ramp starts at amber-600, the light `primary`, and walks Tailwind's steps down to amber-950.
`contrast.test.ts` holds `chart-1` at 3:1 against both the page and the card and the ramp in
descending lightness; `contrast.ts` is the pure oklch → sRGB → WCAG helper it reads through.

## The default is held to AA; everything else is audited

`contrast-audit.ts` names every pair the library draws — each surface with its
`-foreground`, `muted-foreground` on the four surfaces captions sit on,
`destructive` as error text, and the non-text `input` (a control's edge) and
`ring` (focus) — and `auditContrast` reports each one's ratio in both modes.
Text is held to 4.5:1, non-text to 3:1. `border` is deliberately not a pair: a
divider between surfaces is decoration under SC 1.4.11.

It reads a resolved palette the way the emitted `theme.css` will. Tokens the
resolver never writes (`success`, `info`, the `-soft` pairs) come from
`extensionDefaults`, the same table `convertTheme` fills gaps from, and every
`var()` and `color-mix(in oklch, …)` is evaluated to a literal; translucent
values are composited over the surface beneath them. It stays dependency-free
for the same reason `contrast.ts` does. `culori` is a **dev** dependency only:
the tests cross-check every opaque ratio and the `color-mix` maths against it,
which is also how Uniwind parses colours at runtime.

`contrast-audit.test.ts` fails on any pair the **default** or the **house**
preset misses, naming each one. That is why `neutral` and `graphite` are no
longer shadcn's ramps verbatim (see the comment above `BASE_COLORS`). Every
other base × accent combination is only required to be readable by the audit;
`apps/web`'s `/theme` shows its failures to the reader instead of failing a
build over a palette shadcn ships.

## Commands

```bash
bun test          # the resolve matrix, the codec, the emitters, the converter
bun run typecheck
bun run check
```
