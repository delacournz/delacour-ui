---
paths:
  - "apps/playground/src/design-system/**"
  - "apps/playground/app.config.ts"
  - "packages/design-system/src/house*"
  - "apps/playground/src/components/theme/theme-footer.tsx"
  - "apps/playground/src/app/theme/**"
---

# The playground's customizer: data and output

A design-system customizer modelled on <https://ui.shadcn.com/create>: eight
orthogonal axes the user combines themselves, on the `/theme` screen, reached by
the trigger floating over every screen, and persisted across
restarts. It exists because a component library is
judged on whether it holds up under someone else's brand, and until there was a
second palette in this app nothing here proved the tokens were doing the work.

| Axis | Writes |
| --- | --- |
| Style — Vega … Rhea, and the house `vela` (a strip) | the geometry: `--radius` and the button/input/icon/chrome scales |
| Base Color — 8 neutrals (a strip) | the full ramp, light and dark |
| Theme — the base colour + 18 accents (a strip) | `--primary`, `--chart-1..5`, `--sidebar-primary`, and their foregrounds |
| Chart Color — the same list (a strip) | `--chart-1..5` only |
| Heading, Font — 26 families | `--font-heading`, `--font-sans` |
| Icon Library | nothing — see below |
| Radius (a strip) | `--radius` — which is every corner, a button's included |

Light, dark and `system` are **not** one of the eight. Uniwind owns the theme and
the store persists the choice beside the configuration, because Uniwind does not
persist its own. `/theme` reaches it through the same `ThemeToggle` every other
screen carries.

Composition is shadcn's, and the order IS the precedence: a base colour's ramp,
an accent spread over it, the chart hues overwritten, then the style's geometry,
then radius last so that axis can square a style's corner without replacing the
rest of its numbers. `design-system/resolve.ts` is the whole algorithm.

## Two defaults

There are two configurations this app calls "default", and they are deliberately
not the same one:

| | Config | Where |
| --- | --- | --- |
| **The house** | `HOUSE_CONFIG` from `@delacour/design-system/house` — the Devl material: graphite, JetBrains Mono throughout, headings included, a medium corner, the `vela` geometry | what a fresh install opens in, dark; what a broken or partial store falls back to; what `/preview` pins for every documentation capture; the first tile of the preset strip |
| **The library** | `DEFAULT_CONFIG` — Vega, neutral, the platform font | what `delacour init` ships to a consumer; the second tile of the preset strip, so that look is one tap away |

The app is the studio's own site continued onto a phone, so it opens in the
studio's look: `store.pure.ts`'s `parseStoredConfig` lands on `HOUSE_CONFIG` for
an empty store, an unparseable one and a partial one alike, and
`parseStoredMode` opens dark when nothing is stored. The documentation captures
are in the same preset: `preview.tsx` calls `applyConfig(HOUSE_CONFIG)` before it
photographs anything, because the docs site is painted from that preset and a
capture in another theme would sit on the page as a component from somewhere
else. `bun run previews` has to be rerun after that change; `preview-route.test.ts`
holds the route to the house so the two cannot drift apart again. It sits outside
`src/app` because Expo Router registers every file there as a route, a test
included — the first run put a `bun:test` import on the phone's red screen.

**A stored amber config is migrated once.** Amber was the default before the Devl house, so a
config equal to `DELACOUR_AMBER_CONFIG` on a build that has never run the migration is moved to the
house (`migrateStoredConfig`, flagged in MMKV by `house-devl-migrated`). After that amber is a preset
shortcut and a deliberate choice is kept. A customised config never matches.

The splash follows the house: `app.config.ts`'s two `backgroundColor`s are the
sRGB of the house `--background` in each mode, and `app.config.test.ts` resolves
`HOUSE_CONFIG` to check them. The adaptive icon's `#18181B` is the brand card
colour and is not a theme token; it stays.

**Reset is the preset strip.** `resetConfig("house" | "amber" | "library")` replaces every
axis with one of the three, and the strip at the top of the Design tab is the only
control that calls it — a tile that shows which preset is applied says more than
a ghost button at the foot of the scroll ever did. The pure halves — the
fallbacks, the two targets, the equality the strip marks selection with — live in
`src/design-system/store.pure.ts`, so `bun test` reaches them without React
Native; `store.ts` is what is left once MMKV and Uniwind are added.

## Injected at runtime, not registered as Uniwind themes

`Uniwind.updateCSSVariables` writes `UniwindStore.vars[theme]` — the same map
style resolution reads — so a change repaints everything on screen, including
what `BottomSheet` renders into a portal outside the React tree. `light`, `dark`
and `system` stay the only themes Uniwind knows about, so `metro.config.js`
needs no `extraThemes` and `src/uniwind-types.d.ts` never changes.

Uniwind's own custom themes are the obvious tool and the wrong one: they are
flat, so a registered `neutral-blue-dark` would set `hasAdaptiveThemes` false
and hand `Appearance` the wrong colour scheme, and `useNavigationTheme` derives
`dark` from the theme name. There are also 8 × 19 × 9 combinations, and every
registered theme must declare every variable at build time.

## Two departures from shadcn, both deliberate

- **An accent does not carry `secondary`.** shadcn's hardcode it to a zinc grey
  whatever the base colour, so stone + blue gives a stone page with a zinc
  secondary. Invisible on a web card; obvious on `Button variant="secondary"`
  and on a `ListGroup`. Dropping it lets the base colour's own secondary stand,
  and `design-system.test.ts` fails if a re-transcription brings it back.
- **Icon Library offers one library.** `react-native-ui` rule 5 is "Central Icons
  only", and rule 7's single `withUniwind` wrapper is already spent on the
  Central Icons proxy. The row is kept and opens a sheet holding that one
  option and the reason there is only one, so the omission is stated on the
  device rather than silently missing. It was an inert row until the axes
  became sheets; an unpressable row among seven pressable ones read as a bug,
  and its explanation only existed in a comment.

## The data is data, and it lives in a package now

`@delacour/design-system` holds the axes, the resolver, the preset codec and the CSS emitters —
plain objects importing nothing from React Native, which is what lets `design-system.test.ts` load
them. It asserts that every name any axis writes is one `theme.css` actually declares; a token the
library renamed, or a web-only token the transcription dragged along, is otherwise invisible: it
sits in the store forever and no component reads it.

It moved out of this app because `apps/web` needs the same answers to render `/theme`. What stays
here is `src/design-system/store.ts` — MMKV plus `Uniwind.updateCSSVariables` — and
`preset-url.ts`, which builds the link the footer opens. The package's own
[AGENTS.md](../../../packages/design-system/AGENTS.md) carries the rest, including why geometry is
numbers here and units in the CSS, and why a preset code can never be renumbered.

**Geometry is numbers, never `"44px"` strings.** Uniwind's `createVarGetter` parses colours with
culori and passes everything else through unchanged, so a length reaches React Native as a string
and `height`, `borderRadius` and `fontSize` ignore it with no error. Values in the CSS escape this
because the bundler converts their units at build time; a runtime override does not.

**Vega is the identity element.** It restates the library's own numbers, so selecting it leaves the
app exactly as `react-native-ui` ships — asserted against `theme.css` rather than against a copy.

## Generate CSS

`/theme`'s footer is the way a theme leaves the phone. It encodes the seven axes as a
twelve-character code and opens `https://ui.delacour.co.nz/theme?preset=<code>`, where the docs site
resolves the same tokens and renders a `theme.css` with a copy button, plus a `globals.css` tab
for the web — the half of the job a phone cannot do. Until it existed the customizer answered "does the library survive this brand?"
and then threw the theme away.

**It is mounted in `app/theme/_layout.tsx`, so it sits under both tabs.** `Screen.Footer` measures
its height into the screen context and *both* tabs' scroll areas read it, so one footer reserves its
own room in both with nothing said in either tab file. One per tab would be two writers on one
shared value, racing across a pager swipe.

**It is a later sibling than the bottom `Screen.ScrollShadow`, and that is what makes it legible.**
Paint order is source order, and an `overlay` footer draws no background of its own — so the scroll
fade *is* the footer's backing. The library anchors the fade at the footer's top edge (content,
padding and the safe-area inset) and paints solid beneath an overlay footer down to the screen
edge, so `_layout.tsx` mounts a bare `<Screen.ScrollShadow edges="bottom" />`. It once took a
playground wrapper (`ThemeTabsShadow`) that shifted the fade down by the footer's content height and
passed `coverBottom={footerOccupancy(…)}`, because the library anchored at the content height alone
and rows ran crisp through the home indicator; that fix now lives in the library. The mirror of the
bar's own `coverTop` at the other end.

**Each tab's scroll area passes `isActive={useIsFocused()}`.** Both pages' scroll areas sit in the
one `Screen` and publish its `contentHeight` and `layoutHeight` at rest, so without the flag the
page off screen overwrote the visible one whenever an axis change re-measured it — a fitting
Preview page switched the Design page's fade off behind `Generate CSS`. Only the focused tab
publishes, and a tab swiped to publishes what it measured at once.

**Reset did not move into it.** A reset is the undo of one tab's decisions where the footer is the
outcome of the whole screen, and an unconfirmed destructive action should not sit permanently under
the thumb beside the one people came for — least of all on the Preview tab, where it would act on
eight decisions you cannot see. It lives in the preset strip at the head of the Design tab instead;
see [Two defaults](#two-defaults).

It opens in the in-app browser, like every other link here — see [Web pages](links.md#web-pages). It was
`Linking.openURL` until 2026-10-10, on the argument that the page is one you want left open on a
desktop; the in-app browser's own share and open-in-Safari buttons are what carry it there now.

**A dev build opens the local documentation site**, so working on that page means the button reaches
the page you are working on rather than the deployed one. `design-system/docs-origin.ts` picks
between three sources, in falling precedence: `EXPO_PUBLIC_THEME_SITE_URL` if it is set, then the
local dev server in a dev build, then production.

**The local origin is derived from Metro, never assumed to be `localhost`.** `bun ios` runs
`expo run:ios --device`, and a phone cannot reach the laptop's loopback — nor can an Android
emulator, whose `localhost` is the emulator itself. What all of them can reach is the host Metro
already reached *them* on, which Expo publishes as `Constants.expoConfig.hostUri`:
`localhost:8088` on a simulator, `192.168.x.x:8088` on a device, `10.0.2.2:8088` on an Android
emulator. `devOriginFrom` keeps the host and swaps the port, so the link works from all three with
nothing configured. It parses its own result before returning it — whatever the runtime publishes
ends up in a URL a browser has to open.

That derivation lives in `preset-url.ts` rather than beside the `expo-constants` import, so
`bun test` can reach the whole matrix; `docs-origin.ts` is the only file in the folder that touches
the Expo runtime and it holds nothing but the wiring. `WEB_DEV_PORT` is 3000, and the test reads
`apps/web/vite.config.ts` to check it still is — the same text-reading move that pins the production
origin against `apps/web/src/lib/shared.ts`.

A dev build whose web server is not running gets a browser error rather than the deployed site.
That is the right failure: silently opening production while you edit the page is how you convince
yourself a change did not work.

## Fonts are embedded, not loaded at runtime

`app.config.ts` derives the `expo-font` plugin config from
`design-system/fonts.ts`, so the picker and the plugin cannot disagree about
which families exist. Runtime loading is not an option because of Android:
`expo-font`'s module calls `setTypeface(family, Typeface.NORMAL, face)` with the
style hardcoded, which writes the four-slot asset cache rather than the
numeric-weight one — 500 and 600 would render as Regular and 700 as a synthetic
system bold. The plugin generates a `res/font` XML with `app:fontWeight` per
face instead.

The family string must match the name embedded in the TTF; a mismatch falls back
to the system font with no error. Every face was verified against their name
tables. Adding a family means a `prebuild` and a native rebuild, and costs about
19 MiB of iOS install for the current 26.

`app.config.ts` imports that catalogue with an explicit `.ts` extension, because
Expo loads the config through Node's CJS resolver — hence
`allowImportingTsExtensions` in `tsconfig.json`.

## MMKV, because the read has to be synchronous

`restoreDesignSystem()` runs at **module scope** in `_layout.tsx`, so the stored
configuration is in place for the first paint. An async store would render one
frame of the library's own look and then repaint, on every cold start. The
light/dark mode is stored beside it because Uniwind does not persist its own,
and `ThemeToggle` writes through the same store so the navbar flip is remembered
exactly as the sheet's is.
