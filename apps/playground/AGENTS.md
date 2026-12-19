# @delacour/playground — react-native-ui's Harness and Gallery

An Expo app whose only job is to render `@delacour/react-native-ui` on a device. It is
not a product and has no users. Every screen exists to make one component's
behaviour visible, and step 5 of
[Adding a component](../../packages/react-native-ui/AGENTS.md#adding-a-component)
requires a route here for anything new.

## Stack

- **Expo 57** with **expo-router** — file-based routing, `expo-dev-client`
- **Uniwind** — the same styling layer the library uses, configured in Metro
- **`@delacour/react-native-ui`** as a workspace source dependency, not a build
- **Central Icons** — the icon set, same as the library
- **EAS Observe** (`expo-observe`) — startup, per-route and error metrics from real installs; see [Observe](#observe)
- **`expo-insights`** — cold-start counts on EAS Insights; see [Insights](#insights)

## Commands

```bash
bun dev                    # warden dev ios: leased simulator + cached dev build + Metro, app opened on it
bun dev:android            # the same on a leased Android emulator
bun run metro              # Metro alone (expo start --dev-client --clear, port 8088) — physical devices
bun ios                    # ensure-prebuild, then expo run:ios --device --port 8088 — a physical iPhone
bun android                # ensure-prebuild, then expo run:android --device --port 8088 — a physical phone
bun run prebuild           # expo prebuild — regenerate ios/ and android/
bun run icons              # rasterise the app icon from @delacour/brand
bun run check              # Biome
bun run typecheck          # bun check --no-script — everything but the warden specs
bun run typecheck:e2e      # bun check on the warden specs and warden.config.ts; needs warden linked
bun run gen-demos          # regenerate src/demos/registry.ts
```

`@delacour/warden` and `@delacour/warden-e2e` are ordinary devDependencies, installed from npm
like everything else: `warden.config.ts` takes its types from `@delacour/warden/config`, the specs
under `e2e/` import `@delacour/warden-e2e`, and `previews` cannot run without either. Both are
pinned to the **same exact version**, because the e2e package declares the CLI as an exact peer —
its preload handshakes with the `warden` that started the specs — so a bump is always the pair.
There is no `@delacour/warden-core` on npm: warden bundles it into both packages. And there is
deliberately no `link:` or optional fallback, because an install that silently skips the e2e stack
passes CI with specs nobody can run.
`tsconfig.json` still excludes the files that import them, and `tsconfig.e2e.json` checks those,
so `typecheck` stays independent of a simulator-bearing machine's setup.

EAS, all wrapped in `dotenv -e .env` so `EXPO_TOKEN` is picked up:

```bash
bun run eas:build:native:dev              # dev clients + iOS simulator, reusing by fingerprint
bun run eas:build:native:prod -F version=1.2.3   # production natives, then submit
bun run eas:release:prod -F version=1.2.3        # OTA if the fingerprint already has a binary, else build + submit
bun run eas:submit:prod                   # submit natives already built out of band
bun run eas:sync-build-numbers            # level iOS and Android to max+1
bun run eas -- <anything>                 # raw eas CLI with .env loaded
```

**Never launch against Expo Go.** The app depends on native modules Expo Go does
not carry — Reanimated worklets, Gesture Handler, keyboard-controller, Pulsar
haptics. `scripts/ensure-prebuild.ts` guards `dev`, `ios` and `android`: if
`ios/` or `android/` is missing it stops and tells you to run `bun expo prebuild`.
Both directories are gitignored, so a fresh clone always prebuilds once.

**On a simulator, always `bun dev` (`warden dev`).** It claims a simulator, installs the dev
build cached for this worktree's native fingerprint, starts Metro on a port it leases and
relaunches the app with `--initialUrl` pointing at it, so the app boots straight into this
worktree's bundle. Never start Metro yourself and then tap the icon or relaunch the app
bare: expo-dev-client's `launchMode: "most-recent"` reopens whatever Metro the simulator
last used — usually another worktree's, on a port that is gone — and a dead one leaves you
on the dev launcher's home. To relaunch by hand, pass the Metro URL `bun dev` printed:
`warden ui open nz.co.delacour.ui.playground --relaunch --metro http://127.0.0.1:<port>`.
Metro started by warden gets `WARDEN_WORKTREE`, which `app.config.ts` appends to the name,
so the launcher lists "Delacour UI · <worktree>" rather than a row of identical names.

**Port 8088, not 8081, off warden.** `metro`, `ios` and `android` pin it, so a Metro left
running from another project does not silently serve this one.

## Directory structure

```
src/
├── app/                          expo-router routes
│   ├── _layout.tsx               DelacourProvider + NavigationTheme + the global.css import
│   ├── index.tsx                 the hub — the mark, the large title, a card each for Components and Blocks, and About
│   ├── components/               index.tsx — the docs' groups, one row each; [group].tsx — one group's galleries
│   ├── blocks.tsx                every block, one row each
│   ├── preview.tsx               the chrome-free capture frame — see Demos below
│   ├── e2e/announce.tsx          the a11y suite's fixture, one announcement pattern per `?case=` — see Accessibility suite
│   ├── +native-intent.ts         rewrites an incoming playground link — see Deep links
│   ├── theme/                    the customizer, as two swipeable tabs — see Customizer
│   ├── (blocks)/                 the key screens — see Blocks
│   └── (components)/             one route per component, grouped without a path segment
├── blocks/                       the blocks' fixtures and pure logic, with their tests — see Blocks
├── components-index.ts           the component rows, groups, group slugs and summaries, pure — held to apps/web by its test
├── demos/                        one file per demo — see demos/AGENTS.md
├── lib/deep-link.ts             the rewrite itself, pure and tested
├── lib/privacy-url.ts           the home screen's privacy-policy link, held to the site's route
├── lib/hub-cards.ts             the hub's two cards — titles, counts, glows — pure and tested
├── lib/open-web-page.ts         the one way a link reaches the web — the in-app browser; see Web pages
├── lib/web-page.ts              its order of attempts and double-tap guard, pure and tested
├── components/
│   ├── demo-gallery.tsx          DemoGallery — renders a gallery from a demo group
│   ├── block-screen.tsx          BlockScreen — the frame every block shares
│   ├── block-section.tsx         BlockSection — a kicker over a tray
│   ├── hub-card.tsx              HubCard — one of the hub's two etched doors, with a Skia glow
│   ├── component-icons.ts        a glyph per component slug and per docs group, typed by key
│   ├── demo-pager/               the paged gallery — one demo per screen
│   ├── folder-index.tsx          FolderIndex — the one shape every folder route's index takes
│   ├── gallery-screen.tsx        GalleryScreen — a scrolling frame, for a hand-written page
│   ├── section.tsx               Section — a labelled block within one
│   ├── theme/                    the floating trigger, the strips and the three remaining sheets
│   ├── theme-toggle.tsx          ThemeToggle — the navbar's light/dark action
│   └── delacour-mark/            the brand mark in react-native-svg, from @delacour/brand
├── design-system/                the store, its pure half, and the link out — see Customizer
├── hooks/use-transient-loading.ts
├── styles/global.css             the Tailwind + Uniwind + library entry
├── tokens.ts                     the spacing and motion the app's own chrome shares — see Tokens
└── uniwind-types.d.ts            generated by Uniwind's Metro plugin — do not edit
```

## Routes

`(components)` is a **route group**: the parentheses keep it out of the URL, so
the file `(components)/button.tsx` is the route `/button`.

`/theme`, `/preview`, `/e2e/announce`, `/components`, `/components/<group>` and `/blocks` are the only routes that
are not a component's gallery or a block — the last three are the lists the hub opens, and
`/e2e/announce` is the [accessibility suite](#accessibility-suite)'s fixture, reached only by deep link. `components/`
has no parentheses, so unlike `(components)/` it is a real path segment. Neither has a `Stack.Screen` of its own: `_layout.tsx` is a
`<Stack>` with no children, so expo-router registers both from their filenames and
`/theme` pushes as an ordinary card. Its one setting is the anchor — see
[Deep links](#deep-links).

A component's gallery takes one of two shapes, and which one depends on whether
it fits on a page:

- **A single file** — `(components)/button.tsx` → `/button`. Most components.
- **A folder with an `index.tsx` and one file per facet** —
  `(components)/tabs/{index,variants,sizes,swipe,scrolling,composition}.tsx` →
  `/tabs` plus `/tabs/variants` and the rest. The `index.tsx` renders
  `FolderIndex` — a list of the facets, one row each — from a `DEMOS` array and
  nothing else. `screen/`, `tabs/`, `input/`, `field/`, `bottom-sheet/` and
  `chart/` use this shape, because a component with five independent
  behaviours on one scroll is a page nobody reads to the bottom of. Six routes
  once wrote that screen by hand and had drifted in their subtitles, their
  prose and their chrome; one component is what stops that coming back.

Start with a single file. Split it the moment the page needs a second heading
that is really a second subject.

## Demos, galleries and the preview route

**A gallery is not written by hand any more — it is rendered from a demo group.**
Each demo is one file under [`src/demos/`](src/demos/AGENTS.md) exporting a
`Demo` component and a `meta` object, and the route is a six-line shell:

```tsx
export default function SwitchGallery(): ReactElement {
	return <DemoGallery demos={switchDemos} title="Switch" />;
}
```

That indirection buys three things from one file: the gallery page, a
chrome-free frame the capture pipeline photographs for the documentation site,
and — because the file's own source is the published snippet — a code sample
that cannot drift from the component it shows.

### The gallery is a pager

**One demo per screen, centred, and nothing else on it.** `DemoGallery` renders
`DemoPager`, which gives every gallery a static navbar, a sticky header, and a
full-viewport page per demo under `pagingEnabled`. Thirty-four routes share it
and not one of them names it — they all still render the same six-line
`DemoGallery` shell, which is why the whole surface could change without a route
being edited.

All of the chrome sits **above** the pages and **outside** the scroll area: the
header is the pager's sibling, so it takes its own space in the flow and never
moves. One row carries the demo's name on the left and its position on the right,
and the rail draws that row's bottom edge — a sticky header needs a rule to hold
it off the content and a gallery needs a position indicator, so one mark does
both.

**The navbar carries one action: `ThemeToggle`.** A single tap flips the whole
app between light and dark, so a component can be checked in both palettes
without leaving the demo. It is a two-state toggle on purpose, and now the
only theme control in the app: `/theme` carries the same action in its own
navbar rather than a separate three-state row, so `system` has no control
anywhere. The store still persists it, but a fresh install opens **dark** — see
[Two defaults](#two-defaults). `GalleryScreen` carries the same action, so the
one hand-written gallery does not behave differently from the thirty-four paged
ones.

**The rail reports position and takes no gesture.** Horizontal is what makes it
legible — stacked vertically it put three points between eighteen ticks and
closed up into a solid bar, where across the width the same eighteen are about
twenty points each and read as separate marks. It is still a two-point rule, and
a poor target however wide its segments are, so moving between demos is the
pager's swipe and picking one out by name is the index sheet's, opened by tapping
the demo's name. One control per job — the only thing floating over a demo is
the customiser's trigger, which is deliberate.

**`meta.caption` and `meta.note` are not drawn here.** They are still authored
and still published — `scripts/previews/demo-source.ts` cuts them out of the
source for the documentation site — but a paragraph of prose above a control was
outweighing the control, and a component alone on a page says more about itself
than the paragraph did.

`meta.align` decides whether a page shrink-wraps its demo (`center`) or gives it
the full content width (`stretch`, the default, and what every demo is authored
against). Set `center` on a demo that is one small cluster of controls: alone on
a page, a lone switch pinned to the left gutter reads as a mistake. Leave a
container — `Accordion`, `ListGroup`, `Field.Group`, `Tabs`, anything whose point
is that it fills its parent — on `stretch`, because shrink-wrapping collapses it
to its narrowest row.

`GalleryScreen` and `Section` are still here, and still a scrolling frame, for a
page that genuinely needs hand-writing — `delacour-mark.tsx` is the one that
does. The six folder index routes render `FolderIndex`: they are `ListGroup`
navigation, not demos. It passes `LIST_GAP` to its `Screen.ScrollArea` for the
same reason every screen here does, and the reason is load-bearing rather than
stylistic: `Screen.ScrollArea` zeroes the gutter's vertical half and its first
child is a top inset spacer that resolves to **zero height** under a `static`
navbar, so the container's `gap` is the only thing holding the first row off the
navbar's hairline. Drop it and the content sits flush against the bar. The eight `screen/*` routes and `input/form` are hand-written,
whose demos **are** screens and must not be nested inside another one.

### The engine demos

Two demo groups render an engine on its own, with nothing from the themed library in front of it,
so the documentation can show each standing alone:

| Group | Engine | Route |
| --- | --- | --- |
| `src/demos/charts/` | `@delacour/react-native-charts` — `CartesianChart`, `PolarChart` and their marks, hard-coded colours, a `useSystemFont` font | `(components)/chart/engine.tsx` |
| `src/demos/bottom-sheet-engine/` | `@delacour/react-native-bottom-sheet` — the headless sheet with `StyleSheet` colours, a hand-drawn handle pill and RN `Pressable`s | `(components)/bottom-sheet/engine.tsx` |

Nothing in either folder imports `@delacour/react-native-ui`, and `demos.test.ts` fails by name
when one does, with a floor under each filter (12 chart demos, 8 sheet demos) so a broken prefix
cannot pass on an empty set. The keys are `charts` and `bottom-sheet-engine`, not `chart` and
`bottom-sheet`, on purpose: each is a section of its own with its own hero, its captures land under
`public/previews/<key>/**` beside the skinned component's, and the chart-shape rules in that test
(at most two roots per demo) are about the themed component and do not apply. The routes sit under
the component's own folder rather than at the top level, because
`apps/web/src/lib/components.test.ts` asserts that `(components)/` equals the library's component
list. The import allowlist in `scripts/previews/demo-source.ts` admits both engines, Skia,
Reanimated, gesture-handler, keyboard-controller and safe-area-context for the same reason: a
reader of an engine's docs takes those directly.

The sheet engine's demos are grouped by what the engine owns — `anatomy`, `keyboard`, `footer`,
`scrollables`, `portal`, `detached`, `steps` — and seven of them opt into capture, one for each
engine docs page that shows a clip: `anatomy/two-snap-points` (the overview),
`keyboard/interactive-with-sticky-footer`, `footer/sticky-on-a-short-sheet`,
`scrollables/scroll-view-two-snap-points`, `portal/two-sheets-stacked`, `detached/floating-card`
(the hero) and `steps/three-step-form`. A captured engine demo is a `device` frame, because the
sheet teleports out of the measured stage, so its root fills and centres the trigger the way
`bottom-sheet/anatomy/the-whole-composition` does; a trigger left at the top of a device frame sits
under the Dynamic Island.

The themed `bottom-sheet/` gallery has seven facets — `anatomy`, `sizing`, `scrolling`, `footer`,
`form`, `steps`, `hosting` — plus the `engine` row. `steps` is `BottomSheet.Steps` over a
`defineSheetMachine`; `hosting` is a sheet inside a React Native `Modal`, teleported to a
`BottomSheet.Host` written as the modal's outermost view.

### Adding a demo

1. Write `src/demos/<component>/<name>.tsx` — the contract, the import
   allowlist and the capture options are in
   [`src/demos/AGENTS.md`](src/demos/AGENTS.md).
2. Add it to that folder's `index.ts` **in the position it should be read**.
   Order is editorial and lives in the barrel; completeness is mechanical and
   lives in the generated `registry.ts`.
3. `bun dev` (it opens the app on a simulator), then open the component's gallery and interact with it. That is
   still the whole point of this app — `bun test` in the library cannot render
   anything.

### Adding a component's first gallery

As above, plus: create `src/app/(components)/{name}.tsx` as the shell, **add a
row to `src/components-index.ts`** — `slug`, `title`, `description` and the
docs' `group` — and **a glyph for the slug to `COMPONENT_ICONS` in `src/components/component-icons.ts`**,
from `@delacour/react-native-ui/icons/central`. The row is pure so `bun test` can hold
it to `apps/web/src/lib/components.ts`; the glyph is keyed by slug so a row
without one is a type error. A gallery with no row is a page only a URL
reaches, and nobody types URLs on a phone.

## Blocks

`src/app/(blocks)/` holds eight key screens composed **only** from `@delacour/react-native-ui`: a
route group like `(components)`, so `settings.tsx` is `/settings`. They are the answer to "does the
house hold up on a whole screen", which no single-component gallery can say.

| Route | What it is |
| --- | --- |
| `/shell` | A navbar over a tab's content and a tab bar in a sticky `Screen.Footer` — `Tabs` with no panels, glyph over label |
| `/settings` | Kicker over tray groups: a profile row, switch `Item`s, navigation `ListGroup.Item`s, an etched sign-out |
| `/sign-in` | Etched fields in an etched `Card`, validation from `blocks/sign-in.ts`, the primary etched button in the footer |
| `/otp` | Six etched `Input`s behaving as one field; the rules are `blocks/otp.ts` |
| `/dashboard` | `Kpi` tiles and sparkline, and a `Chart` area-and-line in a tray |
| `/members` | Search, a `Tabs` role filter, `Item`s with etched status `Badge`s, an `EmptyState` when nothing matches |
| `/invoices` | An outstanding `Kpi`, a status filter, amounts and etched badges |
| `/empty-states` | `EmptyState` as first run, caught up, no results and offline |

Fixtures are module-level consts in `src/blocks/` and any logic (filters, formatters, validation, the
OTP rules) is pure and tested there — never under `src/app`, where a test file becomes a route. The
`/blocks` list (`src/app/blocks.tsx`) is `blocks/block-index.ts`, and `block-index.test.ts` holds every slug
to a route file. A block is not a component, so it has no demo, no docs page and no row in
`components-index.ts`, and `demos.test.ts` and the web component tests do not see it.

`BlockScreen` is the shared frame (back button carrying the title, `ThemeToggle`, a scroll area at
`LIST_GAP`, an optional sticky footer) and `BlockSection` the kicker-over-tray grouping. Both are
playground chrome, not library components.

**Gaps found, none filled:** the library has no one-time-code input (`/otp` composes six `Input`s
and moves focus itself) and no icon-over-label tab bar (`/shell` styles `Tabs.Trigger` as a column
with a class). Either earning a component is a decision for the library, not for a block.

## The home screen

`src/app/index.tsx` is a hub, not a list. The `DelacourMark` leads a static `Screen.Navbar` whose one
action is `ThemeToggle`, "Delacour UI" opens the content as a large title — 34 over 41, semibold, in
the heading face (JetBrains Mono) — and under it are two full-width `HubCard`s, **Components** and **Blocks**,
then the About group.

**A card is a door, not a preview.** `HubCard` (`src/components/hub-card.tsx`) is a library
`Pressable` around a `Surface material="etched"`: an etched `Badge` with the count at the top, the
title and a line at the bottom, and an outbound-arrow disc in the bottom corner. The whole card is
the target and is announced as one button whose label carries the count. Its data is
`src/lib/hub-cards.ts`, and `hub-cards.test.ts` holds each count to the index its list draws
(`componentCount()`, `BLOCKS.length`) and each href to a route file.

**The glow is Skia.** A `RadialGradient` from one corner — Components bottom-right in the brand
amber (`DELACOUR_STROKE_COLOUR`, the mark's own stroke), Blocks top-left in the `primary` token —
read with `useThemeColor`, which passes a literal through, and faded with `transparentOf`. The
amber is fixed on purpose: it ties the card to the mark above it; `primary` follows the preset and
light/dark. `primary` is near-black in light and
near-white in dark, so it blooms at half the alpha of the chromatic one; at the same strength the
light card read as a smudge.

`/components` (`src/app/components/index.tsx`) is one tray with a row per docs group: the group's
glyph from `GROUP_ICONS`, its name, and `groupSummary` — the first three titles and a count of the
rest — so eight rows say what is inside without forty on one scroll. Each row pushes
`/components/<slug>` (`[group].tsx`), where `slug` is the group name in kebab-case
(`data-display`) and `componentGroup(slug)` finds it; an unknown slug redirects back to
`/components`. The group screen is one tray of that group's galleries, alphabetical. Both screens,
and `/blocks`, are framed by `BlockScreen`. The dev-only **Development** group (DelacourMark) sits
under the groups tray. `Utilities` has no row: no indexed component is filed under it, and
`groupedComponents` drops an empty group.

**The heading face comes from `font-heading`.** `--font-heading` is declared by
the library's `theme.css` only inside its platform `@variant` blocks, so
Tailwind minted no `font-heading` utility and `Text.Display`, `Title` and
`Header` drew in the body face. `styles/global.css` now declares
`@theme { --font-heading: system-ui }` once, which mints the utility; the
store's `applyConfig` overwrites the variable from the Heading axis, so it
follows the axis. Verified on device: the title draws in the heading face over the body
face (both JetBrains Mono in the house). The customiser's `FontPreview` and the preset tiles still set
`fontFamily` inline, which is harmless. It is the one typeset lockup the
brand has, since the mark's geometry is binding and there is no wordmark; every
other title stays inline, in the body face a navigation bar expects. The
`/components` rows are grouped under the documentation site's group names, in its order, so
a component found on the site is found in the same place here. An **About** group closes the hub
with one row, **Privacy policy**, which opens `https://ui.delacour.co.nz/privacy` in the in-app browser —
see [Web pages](#web-pages). App Review wants the link inside the app, not only on the listing. It always opens production,
even from a dev build, and `src/lib/privacy-url.test.ts` holds its path to the site's
`privacyRoute` and to a route file that exists.

**The grouping is a copy, and a test keeps it honest.** The eight names and the
slug→group map could not move into `@delacour/design-system` (app-free by rule)
or into `react-native-ui` (it ships to consumers), so `src/components-index.ts`
duplicates them and `components-index.test.ts` imports
`apps/web/src/lib/components.ts` by relative path — the same cross-workspace move
`global.css` makes with its `@source` — and asserts the groups, the slugs and each
slug's group match. `provider` is the one docs component without a screen, and
the test excludes it through the web's own `COMPONENTS_WITHOUT_SCREENS`.

**The large title does not collapse.** A large title that shrinks into the bar
on scroll needs a native navigation header, and this app mounts the library's
own `Screen.Navbar` instead so the navbar on show is the one consumers get; the
bar carries the mark and the actions and no title, the way a top-level bar reads
before its large title collapses. A static bar is HIG-acceptable for a tool;
`DESIGN.md` records the trade.

The pager carries the title on the back button rather than above the content, so
a page begins at the top of the viewport. Both pieces of its chrome are
`placement="static"`, and that is load-bearing rather than stylistic: an overlay
navbar is reserved by a spacer *inside* the scroll content, which would land
every page after the first behind it. Static chrome takes its space in the flow,
so the scroll area's own frame is the clear band and a page is exactly one
viewport.

It is still a `Screen.ScrollArea`, which still exercises the tap-versus-scroll
gesture conflict — the thing most likely to break in a component built on the
Gesture API, and now under a *snapping* parent rather than a plain one. Verified
on device: `Slider`'s vertical drag and `Tabs`' horizontal swipe both win against
the pager, and neither pages the screen.

`keyboardAware` is deliberately **not** passed. That mode scrolls the focused
field clear of the keyboard, which a paging scroll view then snaps straight back
to the nearest page boundary; `DemoPage` translates the stage by half the
keyboard's height instead, which re-centres it in the band that is left and
moves nothing the pager measures.

### `src/app/preview.tsx`

The capture frame: one demo, centred, no navbar, no status bar, no safe-area
padding. Reached only by deep link, and never linked to from the app.

```
dlc-ui-playground://preview?component=switch&demo=colours&theme=dark
```

Three things in it are load-bearing, and each has a failure attached:

- **It is a flat route with search params, not a catch-all.** Re-opening the
  same route with different params makes React Navigation `navigate`, which
  merges them in place. A capture run visits every demo in both themes; a
  catch-all would push that many screens and play a card transition on each.
- **The one-pixel sentinel** publishes `preview-ready:<id>:<theme>` as an
  accessibility label, and only once the requested theme is the live one. It is
  the capture script's gate. Without it a deep link that silently failed to
  navigate photographs the *previous* demo under the next demo's filename, and
  the first place anyone notices is the published documentation.
- **The theme is set in a layout effect.** In render, `Uniwind.setTheme` updates
  a store the whole tree subscribes to and React reports "cannot update a
  component while rendering a different component" — which puts a LogBox banner
  along the bottom of every captured frame. In a plain effect it lands after the
  first paint, which is too late. A layout effect is between the two.

## Deep links

Two URL shapes reach this app, and they are handled in opposite ways.

| Shape | Example | What happens |
| --- | --- | --- |
| Custom scheme | `dlc-ui-playground://preview?component=switch&demo=colours&theme=dark` | Passed through untouched; Expo Router resolves it |
| Universal link | `https://ui.delacour.co.nz/playground/components/tabs/variants` | Rewritten to `/tabs/variants` |

The second is what the **Scan to preview** QR on every documentation page encodes. `app.config.ts`
declares the association — `ios.associatedDomains` and two `autoVerify` Android intent filters — and
`apps/web` serves the two `.well-known` files the operating systems fetch to check the claim.

`src/app/+native-intent.ts` does the rewrite, and does almost nothing itself: it hands the path to
`src/lib/deep-link.ts` along with a predicate answering *does this app have this route?*. The
split is what makes the rewrite testable. The predicate is `isKnownRoute` in the same pure file;
`+native-intent` only feeds it the ids from the generated demo
registry, which imports every demo, which imports React Native — Flow-typed source Bun's transpiler
cannot parse, so a test could never import it. The pure half has no such problem, and
`src/lib/deep-link.test.ts` covers every rule.

**Only `https:` is rewritten.** That is the load-bearing line. The capture pipeline drives
`dlc-ui-playground://preview?…` through this same function on every single capture, and rewriting it
would break `bun run previews` in a way whose first symptom is a wall of identical screenshots.

**The engine galleries are named, not derived.** `isKnownRoute` answers from the demo registry by
prefix, and the engines' demos are keyed `bottom-sheet-engine/…` and `charts/…` while their routes
are `/bottom-sheet/engine` and `/chart/engine` — so no demo id starts with either. `deep-link.ts`
lists both in `ENGINE_ROUTES`. The engine's own docs pages link to `/bottom-sheet/engine`, and
`apps/web/src/lib/components.test.ts` fails when a route the site links to is missing from that
list. A binary whose bundle predates the entry opens home for that link.

A slug with no screen — `provider`, a typo, a truncated scan — opens the home screen. An unmatched
route in a release build is a blank screen and a console warning nobody sees.

### Home is always beneath a deep link

`_layout.tsx` exports `unstable_settings = { anchor: "index" }`. Without it, a link that
cold-starts the app builds a stack holding only the linked screen, so its back button does nothing.
A warm start never showed this because home was already mounted. With the anchor, Expo Router
mounts `index` first and pushes the link on top, so both starts give home → linked screen.

The anchor is home, not the component's own index. A link to `/chart/line` backs out to home rather
than to `/chart`, because the `(components)` folders have no layouts of their own to anchor. The
`dlc-ui-playground://preview?…` capture links are cold starts too, so home mounts beneath `/preview`
on the first capture of a run; it is covered, and it never reaches a frame.

### One intent filter per host

`ui.delacour.co.nz` and `ui.staging.delacour.co.nz` each get their own filter rather than sharing
one with two `data` entries. Android verifies a filter as a unit: a staging domain that failed to
serve `/.well-known/assetlinks.json` would take production's verification down with it.

### Deploy the site before you install the build

iOS fetches `apple-app-site-association` when the app is installed, through Apple's CDN, and caches
the result. Install a build before the file is live and you have a binary that intercepts nothing
until it is reinstalled — with no error anywhere to say why.

Note too that adding these entitlements **changes the fingerprint**, so this is a real build on both
platforms rather than an OTA. See [Fingerprints are the whole economy](#fingerprints-are-the-whole-economy).

## Web pages

**Every link that opens a web page opens it inside the app**, through `openWebPage` in
`src/lib/open-web-page.ts`. There are two today — **Privacy policy** on the home screen and
**Generate CSS** in `/theme`'s footer — and a third goes through the same function rather than
calling `Linking.openURL` or `expo-web-browser` itself.

`expo-web-browser`'s `openBrowserAsync` presents `SFSafariViewController` on iOS and a Custom Tab on
Android. `src/lib/web-page.ts` is the pure half, covered by `web-page.test.ts`, and holds the two
rules that are not obvious:

- **The system browser is the fallback, not the alternative.** The in-app call rejects on an Android
  image with no Custom Tabs provider and on any scheme that is not `http(s)`; the URL then goes to
  `Linking.openURL`, and only when that rejects too does an alert put the URL on screen.
- **One page at a time.** iOS resolves the call only when the sheet is dismissed and rejects a second
  presentation while one is up, so an unguarded double tap opened the page in the app *and* fell
  through to Safari behind it. A press made while a page is opening is dropped.

**A universal link to this app's own hosts does not bounce back into the app.** Neither
`SFSafariViewController` nor a Custom Tab hands its initial load to an app link, so
`ui.delacour.co.nz/…` renders as a page; only `/playground/components/*` is claimed in any case.

No config plugin is listed for it: the plugin only sets Android's `experimentalLauncherActivity`,
which nothing here uses. **Adding the module moved the fingerprint**, so the first release push after
it builds and submits rather than shipping an OTA update, and a clone needs a `prebuild` and a native
rebuild. An older dev client does not degrade to the fallback: `expo-web-browser` calls
`requireNativeModule` at import, so a binary built before it red-screens on the home screen.

## Capturing preview media

`bun run previews` (from the repo root) drives a warden-leased simulator, photographs every demo
that opts into capture in both themes, and writes the media and manifest the documentation site
reads:

```bash
bun run previews                           # everything, incremental
bun run previews -- -- --only switch       # one component, or one demo (`switch/sizes`); comma-separated
bun run previews -- -- --force             # ignore the source hashes
bun run previews -- -- --count 3           # three simulators, the specs shared out between them
bun run previews -- -- --dry-run           # print the plan and the warden command, run nothing
bun run previews -- -- --headless          # no simulator windows
```

**Two `--`, and the second is not a typo.** The root script is `turbo previews --filter=…`, so the
first `--` gets the flags past `bun run` and the second gets them past turbo. With one, turbo reads
`--only switch` as its own and fails with `Could not find task "switch"`. From inside this workspace
`bun scripts/capture-previews.ts --only switch` takes them directly.

**Three pieces, and the script is only the first.**

| Piece | What it owns |
| --- | --- |
| `scripts/capture-previews.ts` | The plan, the `warden e2e` call, and the manifest — never a finger on the screen |
| `warden.config.ts` | The `previews` suite: the `playground` project warden builds and caches by native fingerprint, `specsDir: e2e/previews`, the `iphone-17-pro` profile, Metro with the dev-menu-off launch args, one device per spec, idle devices shut down |
| `e2e/previews/<component>.e2e.ts` | One spec per component. `capture("id")` is a still; `capture("id", async (f) => { … })` is a clip whose body runs while the screen records. `capture.ts` is the helper every spec shares; `geometry.ts` and `video.ts` are its pure arithmetic and the recorder |

A run goes: the script hashes every captured demo and writes the stale ones to `.previews/plan.json`;
`warden e2e previews --specs <components> --count N` claims the simulators, builds or reuses the app,
starts Metro and runs the specs; each `capture()` reads the plan and `test.skipIf`s a demo not in it;
per theme it opens the deep link, waits for the preview route's sentinel to attach, reads the
measured bounds off its label, settles, then screenshots or records, pads, crops and encodes, and
writes a fragment to `.previews/fragments/<id>.json`; the script reads the fragments back, merges
them with the unchanged entries, renders `manifest.ts`, prunes and checks the budget. A demo with no
fragment, or one whose hash no longer matches, fails the run by name and keeps its previous entry;
the evidence is in warden's batch directory, which the script prints.

**What the flow helper gives a body.** `f.tap(id)`, `f.tapText`, `f.tapAt(nx, ny)`,
`f.longPress(id, ms)`, `f.swipe(from, by, { durationMs, momentum })`, `f.type(id, text)`,
`f.press(id, key, times)`, `f.visible`, `f.hidden`, `f.containsText`, `f.gesture(events)` and
`f.wait(ms)` — plus the raw `screen`, `device` and `app` fixtures and the window size for anything
else. Coordinates are fractions of the screen, as the old flows wrote them. `momentum: false` is a
timed path that eases into its end point and rests there, so nothing flings; `gesture` replays a
down–move–up route with the flow's own pauses. Both are timed paths, and today warden's
`screen.gesture.path` cannot carry one: it attaches a `durationMs` of its own and the driver refuses
the pair. The helper offers the timed route once per process and, on that refusal, replays every
route untimed — the same span at constant speed, with the holds dropped. A momentum-free drag
survives that well enough; a chart's scrub does not, because the 500 ms hold is what arms it, and
without it the drag is a plain pan that the navigation stack reads as a back-swipe. So the tooltip
clips in `chart`, `charts` and `kpi` are wrong until warden passes a timed path (or `holdMs`) through
its screen API; the fallback retires itself the day it does, and `previews:verify`'s contact sheets
are where to see it happen. A demo that types passes `{ types: true }` and is relaunched after each
theme, because a process that has typed answers the next accessibility read late or not at all.

**A capture types on the on-screen keyboard, never through a hardware one.** warden's `type` and
`press` send USB HID key events, and iOS treats the first one as a hardware keyboard attached: from
then on it parks the software keyboard off screen for every focus, so clips showed fields with no
keyboard and sheets sized for one that never came. `f.type` and `f.press` therefore tap the keys
themselves — `keystrokes.ts` plans the taps (shift for a capital, the numbers plane for a digit or
symbol, `delete` for Backspace, the return key by whatever the field names it), and a key the soft
keyboard does not have (Tab, arrows, Escape) is an error rather than a silent HID press. The first
capture on a device also sets `com.apple.keyboard.preferences AutomaticMinimizationEnabled` to `NO`
and relaunches once, because a simulator typed into over HID before — by an older run, by hand —
remembers it (`HardwareKeyboardLastSeen`). A field that focuses with no keyboard on screen fails the
spec by name instead of recording.

**A key is tapped at its centre (`pressKey`), never with `locator.tap()`.** Before it taps, a locator
checks that the keyboard is not covering its target, and warden-e2e 0.20 exempts only the keyboard
element itself, not the keys inside it. So every key read as covered, the locator dismissed the
keyboard with a hardware key event, and the tap found nothing: every typing demo failed on its first
key with `matched no elements within 30000 ms`. `screen.tapAt` makes no such check. Go back to
`locator.tap()` once warden's `coverOf` exempts the keyboard's descendants.

**Rules for a body.** Target `testID`s, not coordinates — a tap that finds nothing now fails the spec
rather than passing with a warning. End where you began: the media loops, so a body that toggles a
switch on and stops jump-cuts at the seam. Keep it under about three seconds. `demos.test.ts` holds a
demo's `capture.flow: true` and its block's body together, so a still cannot grow a body by accident
and a clip cannot lose one.

**Running a spec by hand.** `cd apps/playground && warden e2e previews --specs switch` runs one
component's spec with no plan, which captures every demo in it; the fragments land in `.previews/`
and `bun run previews` picks them up on its next run only if their hashes still match. Never start
Metro or export `WARDEN_*` yourself — `warden e2e` is the only supported way in, and a bare
`bun test --preload @delacour/warden-e2e/preload` run without that environment refuses to start.

**`bun run previews:verify` is the whole check, with nobody at the keyboard.** It recaptures a
selection with `--force` (`accordion,chart,input/variants/at-rest,bottom-sheet` by default — a
still-heavy component, the gesture-heavy one, a typing demo and a portal), compares every PNG the
selection owns pixel for pixel against the copy on `--base` (`origin/develop`), reads every clip's
duration against its baseline's and tiles a contact sheet of it, then writes
`.previews/verify/report.md` and exits 1 on a failed capture, a missing or resized file, or a still
that moved more than `--max-diff` percent (2) of its pixels, counting a pixel only when it is more than
`--fuzz` percent (10) off — two renders differ by antialiasing on every glyph, and under 10% that noise
is a handful of pixels while a real change is thousands. `--no-capture` judges the tree as it is;
`--only`, `--count` and `--headless` pass through. Run it after any change to the capture pipeline
and read the report, not the terminal.

```bash
bun run previews:verify                                   # from the root, through turbo
bun run previews:verify -- -- --only switch --headless    # the same two -- as previews
```

Two things the first runs taught, both now built in: Pulsar plays every haptic as a sound on a
simulator and AudioToolbox aborts the process when the simulator has no audio output — a headless one
has none — so `preview.tsx` mutes it before a demo mounts; and a deep link that reaches
expo-dev-launcher while the bundle is still loading cancels the load and leaves the launcher's home
up, so the first capture in a process waits for the home screen's navbar before it opens a link.

**Waiting on warden.** Three things the helper works around, each behind a check that retires it
when warden ships the piece: a timed path through `screen.gesture.path` (above); a recorder, for
which the clip is `xcrun simctl io recordVideo` on the leased device and so shows no touch indicator;
and the `from`/`to` form of `screen.swipe` having no `momentum` switch, which is why a momentum-free
drag is written as a path at all. Check warden's log before blaming a clip.

**The converter stays.** `scripts/previews/convert-flows.ts` turned the retired YAML fragments into
these specs — `bun scripts/previews/convert-flows.ts --flows <dir> [--only switch] [--flip]` — and is
kept because the aggregate's flows are converted with it next.

**It writes into another workspace** — `apps/web/public/previews/**` and
`apps/web/src/previews/manifest.ts`. Both are generated; neither is edited by hand. The script
lives here because everything it reads lives here: the demos, the scheme, the bundle id, the
prebuild guard and the native project.

**A device frame is full-bleed, and no demo opts into that.** `src/app/preview.tsx` gives a
`capture.frame: "device"` demo the whole window with no gutter, because the script crops the whole
screen for one and a shrink-wrapped screen is never the intent. All three device demos had left
`align` unset and published a screen collapsed to the width of its narrowest row; the stage decides
from the frame now, so there is nothing left to forget.

**There are two long edges.** `MAX_EDGE` is 720 for a stage capture — roughly 2x the width the docs
draw it at — and `DEVICE_MAX_EDGE` is 1440 for a device one, because the landing hero draws a whole
phone 300 CSS px wide and 720 on the long edge left only 332 across it. A demo's hash carries its
own frame's edge, so moving one cap re-captures only the demos it governs.

**Captures are in the house, and the house is the Devl material.** `preview.tsx` applies
`HOUSE_CONFIG` before the sentinel can report ready, so every frame is graphite, JetBrains Mono, headings
included. The faces are embedded in the native build (see Fonts are embedded), so they are present at
first paint and there is nothing to await. Moving the captures off the library default changes every
demo's pixels, not its hash: rerun with `--force` once, with the user's approval.

**A run is incremental.** Each demo's source, meta, capture block and the encode settings hash
together, and an unchanged demo whose files are present is skipped. That is what keeps committed
media from becoming permanent churn in a repository that cannot delta-compress it — a run after
touching one component rewrites that component and nothing else.

**The media's `?v=` cache-buster is its own bytes, not that hash.** Vite copies `public/` with no
content hashing of its own and `/previews/**` is cached for a day, so the query string is the only
thing that tells a browser a file changed. It used to be the source hash, and a `--force` recapture
after a library change — the demo untouched, the pictures new — kept every URL, so a returning reader
was served the old picture. `mediaVersion` in `scripts/previews/config.ts` hashes every file a demo
publishes, both themes, and the spec writes it into the fragment once the files are on disk.

The script fails the run if the media directory passes its size budget, naming the largest files.
Raise `BUDGET_BYTES` in `scripts/previews/config.ts` deliberately or not at all.

The stage `src/app/preview.tsx` renders is **not** in a demo's hash — only its source, meta, block
and edge are. So a change to the harness alone re-captures nothing, and has to be published with
`--force`.

**Neither is the component.** A demo imports `@delacour/react-native-ui/button`; the hash reads the
demo's text, not what that import resolves to. Edit `button.variants.ts` and an incremental run
skips every Button demo — so a library or engine change is recaptured with
`--only <components> --force`, and `bun run previews:affected` (from the root) names the components,
importers included. The root `AGENTS.md` makes this a requirement of the branch, under Conventions.

### Static and animated

A demo with no `capture.flow` is a screenshot. One with `flow: true` is recorded: the helper pads,
runs the body, pads again, then crops and encodes the clip and takes its poster from the clip's own
first frame. The recording is `xcrun simctl io recordVideo` on the leased device until warden grows a
recorder of its own, which is why a clip shows no touch indicator.

### The build warden runs

The suite builds the app itself (`app: true` in `warden.config.ts`) — a development-simulator build,
keyed by native fingerprint and reused until a native dependency moves — and serves it from a Metro
it owns. A dev client draws expo-dev-menu's floating "Tools" button over the top-right of every
screen, `/preview` included, and a `device` frame would keep it; the suite's `metro.launchArgs`
turn that button, the onboarding sheet and the dev menu off at launch. What a dev client still is:
Hermes without optimisation, Reanimated at debug speed and a LogBox that can open on a warning.
Publishing from a Release variant is the follow-up.

### If a capture looks wrong

| Symptom | Cause |
| --- | --- |
| Rows collapsed, text missing | The demo is a container and needs `capture.align: "stretch"` — unless it is a `device` frame, which is full-bleed already and cannot be fixed this way |
| Empty box | The demo mounts into a portal; it needs `capture.frame: "device"` |
| A control caught mid-animation | The settle gate ended early — the demo probably animates for longer than it looks |
| A clock-driven demo caught mid-tick, every time | The default 500 ms settle window closes most of a second after a tick, so the capture lands on the next one. Set `capture.settleMs` lower — `countdown` uses 150 |
| The clip jump-cuts at the loop | Its body does not return the UI to where it started |
| A clip of a motionless screen | Every step found its target and the demo did not move: the `testID` is on a wrapper, not the part that answers the touch |
| `preview-ready` never attached | The deep link did not land — the id in `capture()` is not a demo, or the app warden launched is not this worktree's; read `screen-at-failure.txt` in the batch directory |

## Accessibility suite

`warden e2e a11y` checks what the library tells a screen reader, on both platforms. Today that is
announcements: each `useAnnounce` / `useAnnouncement` pattern is spoken, once per platform, and
never as an announcement **and** a live region on Android. `Support.Status` is the one case on
Android's default live-region channel.

```bash
cd apps/playground
bunx warden e2e a11y --platform ios --all --headless
bunx warden e2e a11y --platform android --all --headless
A11Y_TALKBACK=1 bunx warden e2e a11y --platform android --all   # adds the TalkBack row, see below
```

`bunx` runs the workspace's pinned `warden`, which the specs' preload must match exactly; a global
`warden` of another version makes the preload exit 2. **Signoff and CI do not run it**: it needs a
Mac with simulators and emulators. Run it after changing an announcement, and in the device pass.

| Piece | What it owns |
| --- | --- |
| `warden.config.ts` → `e2e.a11y` | The suite: `specsDir: e2e/a11y`, `app: { kind: "simulator" }`, and `a11y: { minSeverity: "error" }` — the key that launches iOS with warden's injected library, which records `UIAccessibilityPostNotification` |
| `src/app/e2e/announce.tsx` | The fixture route. `dlc-ui-playground://e2e/announce?case=<id>` renders one pattern and its triggers |
| `src/lib/announce-fixture.ts` | The case ids and every fixture string, shared by the route and the spec |
| `e2e/a11y/announce.e2e.ts` | One `describe` per pattern |
| `e2e/a11y/helpers/announced.ts` | `announcedTimes` (count both event kinds since a cursor, after the announcer's window), `openCase`, `fireOnce` |

**The build is the `simulator` kind, not the dev client.** It is a Release build with this
worktree's JS repacked in and no Metro, which is enough because the fixture is a deep link. The
debug dev client (about 174 MB) fails with `INSUFFICIENT_STORAGE` on warden's Pixel AVDs. After a
change under `packages/react-native-ui`, run `bunx warden repack <platform> --force` first: the
repack's JS key does not always see a workspace package move.

**The fixture is a plain route, never a gallery page.** The pager pre-mounts its pages, and an
Alert or a `Field.Error` on a page nobody is looking at announces on mount (entering `/alert` gave
22 announcements). Here nothing speaks until a trigger is pressed. A spec opens its case from a
fresh launch, waits for `announce-ready:<case>`, takes a cursor with `device.announcements()`, and
then fires the trigger. Every trigger is an `accessible` `Pressable` with a role, a label and a
`testID`, because a `testID` reaches the uiautomator tree only on an accessibility element. Each
also shows a `fired:<n>` counter, so a spec can tell "tapped twice" from "announced twice". Every
string is unique to its case, so a match cannot come from another component.

**Counting follows `lib/announce.ts`.** Within a 500 ms window per key, the first message is spoken
at once and only the latest is spoken when the window closes. A burst inside one window is
therefore exactly two events: the `burst` case calls `useAnnounce` ten times in one JS turn. A hold
of `d` ms gives at most `1 + ceil(d/500)`, first value first and final value last: the `stepper`
case long-presses Increment. Taps through the driver are too slow (about 0.4 s each on Android) to
make a burst.

**What a green run proves.**
- iOS: the app *posted* the notification. VoiceOver does not run in the simulator.
- Android: warden-uiad saw the event. That is not TalkBack's speech.

**What the tree reads differently per platform**, each pinned in the spec:
- Android names the spinner "Loading, busy": React Native folds the busy state into the content
  description.
- Android's `header` role reads as a `group`: warden's uiautomator dump (`Uia.java`) has no read of
  `isHeading`. `Screen.Error`'s heading role is asserted on iOS only.
- Android's live-region change is not counted yet: warden-uiad records one only for
  `CONTENT_CHANGE_TYPE_TEXT`, and `Support.Status` changes its content description. Its Android leg
  asserts the new name and that no announcement doubles it; iOS counts the announcement.
- An open dialog (Feedback) hides the page behind it on both platforms, its `fired` counter
  included. That spec uses the dialog's own Send button as proof the tap landed.

The `TalkBack ground truth` row is opt-in (`A11Y_TALKBACK=1`, Android only). `screenReader.spoken()`
is built from focus moves (`source: "simulated"`) unless TalkBack's verbose log is on, and then it
never holds an announcement, so the row fails by name when every line is simulated. Until warden
reads TalkBack's speech, it belongs to the manual VoiceOver and TalkBack pass before a release.

## `_layout.tsx` is `DelacourProvider`'s only test

`DelacourProvider` has no gallery and no row on the index, because every route in
this app renders downstream of it — a stronger check than a readout page could
be. It is **mounted with no props on purpose**: the defaults are what a consuming
app gets, so a regression in one of them shows up here first.

Three things in that file are load-bearing:

- **The `global.css` import must stay the first statement, and must stay in
  `_layout.tsx`.** Importing it from the registered entry (`index.ts`) breaks
  Uniwind's hot reload and forces a full reload on every edit.
- **`NavigationTheme`** hands the navigator the library's tokens. Without it
  React Navigation's pale default paints the slab visible between cards during a
  push — see [Theming](../../packages/react-native-ui/AGENTS.md#theming).
- **`SystemBackground`** paints the native root view beneath the whole React
  tree. `app.config.ts` carries only one static `backgroundColor` and cannot
  follow a theme the user changes at runtime; this can, keyed on the same token.

Which routes prove which layer: `/pressable` for the gesture root,
`/screen/navbar` for the insets, `/screen/form` for the keyboard.

## Customizer

A design-system customizer modelled on <https://ui.shadcn.com/create>: eight
orthogonal axes the user combines themselves, on the `/theme` screen, reached by
the trigger floating over every screen, and persisted across
restarts. It exists because a component library is
judged on whether it holds up under someone else's brand, and until there was a
second palette in this app nothing here proved the tokens were doing the work.

| Axis | Writes |
| --- | --- |
| Style — Vega … Rhea (a strip) | the geometry: `--radius` and the button/input/icon/chrome scales |
| Base Color — 7 neutrals (a strip) | the full ramp, light and dark |
| Theme — the base colour + 17 accents (a strip) | `--primary`, `--chart-1..5`, `--sidebar-primary`, and their foregrounds |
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

### Two defaults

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

### Injected at runtime, not registered as Uniwind themes

`Uniwind.updateCSSVariables` writes `UniwindStore.vars[theme]` — the same map
style resolution reads — so a change repaints everything on screen, including
what `BottomSheet` renders into a portal outside the React tree. `light`, `dark`
and `system` stay the only themes Uniwind knows about, so `metro.config.js`
needs no `extraThemes` and `src/uniwind-types.d.ts` never changes.

Uniwind's own custom themes are the obvious tool and the wrong one: they are
flat, so a registered `neutral-blue-dark` would set `hasAdaptiveThemes` false
and hand `Appearance` the wrong colour scheme, and `useNavigationTheme` derives
`dark` from the theme name. There are also 7 × 18 × 8 combinations, and every
registered theme must declare every variable at build time.

### Two departures from shadcn, both deliberate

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

### The data is data, and it lives in a package now

`@delacour/design-system` holds the axes, the resolver, the preset codec and the CSS emitters —
plain objects importing nothing from React Native, which is what lets `design-system.test.ts` load
them. It asserts that every name any axis writes is one `theme.css` actually declares; a token the
library renamed, or a web-only token the transcription dragged along, is otherwise invisible: it
sits in the store forever and no component reads it.

It moved out of this app because `apps/web` needs the same answers to render `/theme`. What stays
here is `src/design-system/store.ts` — MMKV plus `Uniwind.updateCSSVariables` — and
`preset-url.ts`, which builds the link the footer opens. The package's own
[AGENTS.md](../../packages/design-system/AGENTS.md) carries the rest, including why geometry is
numbers here and units in the CSS, and why a preset code can never be renumbered.

**Geometry is numbers, never `"44px"` strings.** Uniwind's `createVarGetter` parses colours with
culori and passes everything else through unchanged, so a length reaches React Native as a string
and `height`, `borderRadius` and `fontSize` ignore it with no error. Values in the CSS escape this
because the bundler converts their units at build time; a runtime override does not.

**Vega is the identity element.** It restates the library's own numbers, so selecting it leaves the
app exactly as `react-native-ui` ships — asserted against `theme.css` rather than against a copy.

### Generate CSS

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

It opens in the in-app browser, like every other link here — see [Web pages](#web-pages). It was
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

### Fonts are embedded, not loaded at runtime

`app.config.ts` derives the `expo-font` plugin config from
`design-system/fonts.ts`, so the picker and the plugin cannot disagree about
which families exist. Runtime loading is not an option because of Android:
`expo-font`'s module calls `setTypeface(family, Typeface.NORMAL, face)` with the
style hardcoded, which writes the four-slot asset cache rather than the
numeric-weight one — 500 and 600 would render as Regular and 700 as a synthetic
system bold. The plugin generates a `res/font` XML with `app:fontWeight` per
face instead.

The family string must match the name embedded in the TTF; a mismatch falls back
to the system font with no error. All 97 faces were verified against their name
tables. Adding a family means a `prebuild` and a native rebuild, and costs about
19 MiB of iOS install for the current 26.

`app.config.ts` imports that catalogue with an explicit `.ts` extension, because
Expo loads the config through Node's CJS resolver — hence
`allowImportingTsExtensions` in `tsconfig.json`.

### MMKV, because the read has to be synchronous

`restoreDesignSystem()` runs at **module scope** in `_layout.tsx`, so the stored
configuration is in place for the first paint. An async store would render one
frame of the library's own look and then repaint, on every cold start. The
light/dark mode is stored beside it because Uniwind does not persist its own,
and `ThemeToggle` writes through the same store so the navbar flip is remembered
exactly as the sheet's is.

### Five axes are strips, not sheets

Style, Radius, Base Color, Theme and Chart Color sit inline as horizontal
scrollers (`axis-strip.tsx` is the shared shell), and the preset strip above
them is a sixth built on the same shell. The split is not arbitrary:
these five are the axes whose options are judged **against each other**, and a
sheet is the wrong instrument for a comparison — it shows one screenful at a
time with the app it is restyling hidden behind its own scrim, so every
comparison costs an open and a close. Inline, a tap repaints everything under
the strip, including the preview, and the axis can be walked end to end with
nothing opening.

**Radius sits directly under Style** because its `default` has no number of its
own and resolves to whatever Style chose. The first tile of that strip only
means anything against the row above it.

**A named radius reaches the buttons too**, and it takes no special case to. A
button used to read `--radius-button-*`, a token pinned at half its height and
outside the generic ramp, so it was the one control this axis could not move:
Sera sets a flat 0, and picking Small rounded every surface and left the buttons
square. `Button` is `rounded-lg` now — the ramp's 1.0 step, the way shadcn's is —
so `--radius` alone drives it, and a style names no button corner at all.

**Each strip's tile draws what its axis actually varies**, which is why no two
share a specimen:

| Axis | Tile | Why not the others' |
| --- | --- | --- |
| Presets | a miniature of the app: a `card` surface at the preset's corner, `Aa` in its heading face, a `primary` pill and a `muted-foreground` bar | a preset writes all seven axes, so nothing smaller than a whole surface says what it changes. Its options are `PRESET_SHORTCUTS`, shared with the documentation site's presets row |
| Style | the surface corner at its `radius`, and a control at its `spacing-button-sm` / `radius-button-sm`, **at life size** | these eight differ in geometry alone, so a swatch would say nothing |
| Radius | an outlined box at the candidate corner, and nothing inside it | the axis is one number and the corner is all it varies; anything else in the tile would describe another axis's work |
| Base Color | a `card` surface edged in `border`, carrying a `foreground` bar and a `muted-foreground` one | seven neutrals are seven near-blacks in dark; seven discs would be one disc repeated. Tint needs area, and two foreground weights to be comparable |
| Theme | one disc of `primary` | an accent writes one hue; drawing a surface for it would be drawing the base ramp underneath, which this axis does not touch |
| Chart Color | five bars at `chart-1`…`chart-5`, on a fixed silhouette | it offers Theme's identical list but writes only the five chart slots. A disc would show a colour it does not set, hide the four it does, and make the two strips indistinguishable stacked |

Chart Color's bar heights are **fixed across palettes**. Varying them would read
as data and invite a comparison between two things that carry none.

**A strip opens scrolled to the applied option**, aligned once on
`onContentSizeChange` — the offset is meaningless before the content is measured
— and never again, since re-aligning on every tap would yank the row out from
under the finger that just chose something. A sheet always showed you the
current row; a strip starting at zero hides it behind eighteen accents, which is
strictly worse than the control it replaced.

Style is the only strip with a caption, because it is the only axis whose
options carry a description. Eight captions at the size a strip affords is a
wall of type, and only one is ever being read.

**A selected tile's border is painted inline wherever the tile's other edges
are.** A `border-primary` class beside an inline `borderColor` loses: the inline
value wins even when it is `undefined`, and the ring silently never appears.
Style and Radius have no inline border and use the class; Base Color and Chart
Color paint both states inline. One writer per property.

Heading, Font and Icon Library keep their sheets. They are lists rather than
comparisons — twenty-six families read by name, and one library that exists to
state an omission.

### One sheet per axis

The axis list is a screen, and three of the eight axes open a `BottomSheet` of
their own — `heading.bottom-sheet.tsx`, `font.bottom-sheet.tsx` and
`icon-library.bottom-sheet.tsx`, all built on `AxisSheet`. The five strips above
are the rest. That
shape is what the route buys. While the list lived *in* a sheet the options had
to be a second pane of the same sheet, because nesting a second `BottomSheet`
inside the first stacks two scrims and two gesture handlers over the same
content and the inner one's dismissal races the outer's. With the list behind
them, eight sheets are plain siblings.

Two seams are shared and neither is an axis-shaped `if`, which is what the
single `theme || chartColor` pane had to be:

| Shared | By | What it shares |
| --- | --- | --- |
| `usePaletteOptions` | Theme, Chart Color | the computation — eighteen palettes, each fully resolved |
| `FontOptionList` | Font, Heading | the layout — grouped families, `System` and `Inherit` each behind a flag |

**Which sheet is open is one nullable key on `/theme`, not eight booleans**, so
"only one at a time" is structural rather than something eight handlers have to
agree about. **All eight stay mounted**, with `isOpen` deciding which presents:
rendering only the open one unmounts the sheet the instant the key goes
`null`, and it vanishes instead of sliding down. It is affordable because a
closed sheet renders nothing until presented, because the two font lists resolve no
tokens at all, and because `useAxisPreview` memoises on `[config, mode]` — an
identity that only changes when `setAxis` or `resetConfig` replaces it.

**Choosing dismisses**, where the old sheet returned to its axis list. That rule
existed because the list was the sheet's other pane; it is a screen now, sitting
permanently behind, so the next axis is one tap away either way — and dismissing
is what lets you watch the summary row you just changed repaint.

### The preview is the answer, the axes are only the question

`/theme` is two tabs, and the second one is the whole point: buttons in every
variant, two card surfaces, a `ListGroup` of switch rows, a checkbox group, a
radio group, and a short form carrying one field in its invalid state.
`app/theme/preview.tsx`.

It is there because seven summary rows and a swatch cannot answer the question
this screen exists to ask. A palette is a list of names until something is drawn
with it, and the states a palette actually falls over on — a pressed button, a
focused field, `destructive` on type rather than on a filled button — are states
no summary row ever enters. Every control in it is live for that reason rather
than a static mock.

One thing in it is set rather than defaulted: `color="primary"` on the switches
and the checkbox group. Both default to a neutral, which is right for a real
settings screen and useless here — a preview whose selection controls never take
the accent is a preview of the base ramp. `Radio` already defaults to `primary`.

### Two tabs, on `expo-router/js-top-tabs`

`app/theme/_layout.tsx` is a top-tab navigator: the axes are `index`, the
preview is `preview`, and a swipe crosses between them. The axes alone fill a
viewport and a half, so the preview used to sit below the fold — never beside
the control that changed it, and reachable only by scrolling past every decision
to get to the consequence.

**`expo-router/js-top-tabs`, not `@react-navigation/material-top-tabs`.** SDK 56
vendored the navigator into expo-router and pre-wrapped it in
`withLayoutContext`, so the files beside the layout become the tabs and each
keeps a real URL. Installing the React Navigation package instead is not merely
redundant, it **breaks the bundler**: expo-router refuses to build when
`@react-navigation/*` resolves, and `bun remove` leaves the directories on disk
for Metro to keep finding — they have to be deleted.

It is not, however, dependency-free. The vendored navigator still reaches
`react-native-tab-view`, which on iOS and Android reaches
`react-native-pager-view` — a **native module**, so it is pinned in
`metro.config.js` with the others and adding it cost a `prebuild` and a native
rebuild. Only the navigator is vendored; the pager is not.

The bar is the library's own `Tabs`, passed as `tabBar`, so what is on screen is
the component this app exists to show off while the navigator keeps the pager,
the routes and the URL. It takes `isSwipeable={false}` because the pager already
owns the horizontal gesture — left on, two things claim the same drag.

**The capsule is the one part that is not the library's, and it cannot be.**
`Tabs.Indicator` moves off a Reanimated shared value; the only thing that knows
where this pager is *mid-drag* is the navigator's `position`, a React Native
`AnimatedAddition` driven by the native driver. `addListener` on a derived
native node never fires on Fabric — verified on device, from both the tab bar's
`position` and `useTabAnimation()`'s, with an attach log firing and not one value
callback through a full swipe — so no hook can bridge it into Reanimated. There
is no callback to wrap.

What the value *can* still do is drive a style natively, so the capsule is a
React Native `Animated.View` interpolated from it, painting the same
`absolute inset-y-0 rounded-full bg-elevated` the `primary` variant does. Its
width is measured from the first trigger rather than divided out of the row, so
it stays correct if the tabs are ever not equal.

The trigger labels still crossfade on the settle rather than through the drag:
that colour is animated off `Tabs`' own internal position, which only a
Reanimated value could track.

**The bar floats over the pager rather than sitting above it.** It is
absolutely positioned, so a page scrolls *under* it and the only opaque part is
the pill's own track. In the flow it took a band off the top of every page and
read as a second toolbar bolted under the first; over the content it reads as a
control belonging to the screen. What that costs is the room it occupies, so it
measures its own height — a token-driven control plus its padding, all of which
moves with the Style axis — and each tab opens with a `ThemeTabBarSpacer` that
gives the room back. `ThemeTabBarProvider` carries that height between two
things the navigator renders as siblings, since the bar cannot wrap the screens.

The spacer is a view at the head of the scroll content rather than padding on
the container, which is how `Screen.ScrollArea` already reserves the navbar —
and necessary, because that container's padding is a class, so a
`contentContainerStyle` passed alongside would be a second writer on one property.

Both tabs fade at either end, and the two ends are drawn in different places.
The bottom is a `Screen.ScrollShadow` sibling of the navigator. The top is one
the **bar itself renders**, as its first child, anchored to the bar rather than
the screen: paint order is source order, and nothing outside the navigator can
slot between the pages it renders and the bar it renders over them, so a sibling
fade washed over the pill instead of sliding under it.

Its `coverTop` is the bar's measured height, so the band is solid across the bar
and only begins dissolving below it — the bar is a pill on an otherwise
transparent row, so a fade that started beneath it left rows crisp as they slid
past either side and then cut them.

**The bar is mounted as an element, never passed as the callback.** The
navigator *calls* `tabBar(props)` rather than rendering `<TabBar />`, so a
function handed straight to it runs its hooks inside the caller's render — they
join that component's hook list, and the first render where the caller's count
differs throws "rendered more hooks than during the previous render" from
somewhere in the pager, with a stack that never mentions the file.

The navigator's own `MaterialTopTabBarProps` is declared `any & { … }`, and an
intersection with `any` collapses to `any`, so the layout restates the three
fields it reads. That local type is narrower than the exported one and the only
version of it that checks.

### The trigger floats, on every screen

`ThemeTrigger` is a `Button size="icon-lg" variant="secondary"` floating in the
bottom-right corner, mounted once in `_layout.tsx` above the `Stack` so every
route carries it without each one remembering to.

It was briefly a navbar action on the home screen and the six folder indexes
instead. That is the wrong trade: reaching the customiser from the screen you
are looking at is the whole point of this app, and confining the action to the
screens that navigate put it two taps and a context switch away from the
thirty-four galleries where a look actually gets judged. Floating, it is one tap
from anywhere.

**The cost is real and accepted.** The bottom-right corner is where a `screen/*`
demo draws its footer, so on those eight routes the trigger sits over the thing
being demonstrated. Every screen reaching the customiser is worth eight screens
being partly covered while it does.

**Two routes are gated off by pathname, and one of them is not cosmetic.**
`/preview` is where `bun run previews` deep-links for every demo in both themes:
anything floating at capture time is baked into all 120 published media files
and shipped on the documentation site, so dropping that check silently poisons
`apps/web/public/previews/**`. `/theme` is gated because pushing the screen you
are already on stacks duplicate cards behind you. The check is a `usePathname`
read rather than a prop precisely because the button mounts above the `Stack`
that owns the route.

`ThemeToggle` stays in the navbar at `icon-md` — 44pt, the platform's minimum
target, where `icon-sm` is 36. Light and dark is a one-tap flip that belongs in
the chrome; the customiser is a screen, and its way in is the floating button.

`preview.tsx` forces `HOUSE_CONFIG` in the same layout effect that sets
the theme — a configuration survives a restart, so without that a capture run
would publish whichever look was last selected. It calls `applyConfig`, not
`setAxis`, so the stored choice is untouched.

## Tokens

`src/tokens.ts` holds the spacing and motion the app's own chrome shares:
`LIST_GAP` (the `gap-6` between the blocks on a scroll area, and
`LIST_GAP_POINTS` for the one spacer that has to give it back in a style),
`SECTION_GAP` (a heading and the group under it), `SPECIMEN_HEIGHT` (the box
every theme strip draws its tile in) and `FADE` (the label crossfade, out
before in, opacity only). Each was a literal copied into several files —
eleven `gap-6`, four `SPECIMEN_HEIGHT = 56`, two crossfade pairs — and
`tokens.test.ts` fails by file name when one is written out again.

The demos are exempt. They are published source, and a reader copying one into
their app should not need a file their app does not have.

The library's own spacing stays in `theme.css` and reaches a component as a
class; nothing here restates a library token.

## Styling

`src/styles/global.css` imports Tailwind, Uniwind and the library's styles, then
declares two `@source` scans:

```css
@source "../**/*.{ts,tsx}";
@source "../../../../packages/react-native-ui/src";
```

**The second must be the real workspace path, never a `node_modules` one.** Bun
symlinks workspace packages and Tailwind's scanner cannot follow symlinks, so the
library's classes would be silently dropped from production builds — a bundle
that looks right in dev and unstyled when shipped.

**And it must exist.** Tailwind treats a `@source` it cannot open as an empty
one — no error, no warning, no rules. When `packages/native-ui` was renamed to
`packages/react-native-ui` the directive lagged one commit behind, and TestFlight
build 5 shipped from that commit with 211 fewer rules: every gutter, safe-area
and padding class that only the library uses. `src/styles/sources.test.ts`
resolves each directive's static prefix and fails by name if the directory is
missing, so the next rename fails `bun test` instead of a release.

## Metro

`metro.config.js` does two things no default config does, and each has a
failure attached:

- **`resolveRequest` pins fourteen packages to the root copy** — the native
  modules plus `react` and `culori`. Bun materialises a second copy of some under
  this app, and two registrations of a native module break at runtime. Each
  request for one is resolved as if it came from the workspace root.
  `extraNodeModules` cannot do this: Metro consults it only after every
  `node_modules` lookup has failed, so it never beats a copy that exists.

The workspace-root reach `react-native-ui` needs as source — `watchFolders`,
`nodeModulesPaths` — is Expo's own monorepo default. Do not set them, or
`resolver.disableHierarchicalLookup`, by hand: the `expo-doctor` step in the EAS
workflows fails on any mismatch with `expo/metro-config`.
- **`withUniwindConfig` must stay the outermost wrapper**, taking `global.css`
  as its entry and generating `src/uniwind-types.d.ts`.

`tsconfig.json` pins `react-native` to the root copy for the same reason, in
TypeScript's terms — see [packages/tsconfig](../../packages/tsconfig/AGENTS.md).

## EAS

The EAS project is `@delacour/delacour-ui`, and `owner`, `slug` and
`extra.eas.projectId` in `app.config.ts` are what bind this app to it. The
project id is written by hand because `eas init` refuses to edit a dynamic
config, so losing it makes the next `eas` command offer to create a second
project — which is exactly how this app briefly ended up pointing at a stray
`delacour-ui-playground`. `slug` must keep matching the project on expo.dev.

Four workflows live in `.eas/workflows`, and `eas.json` carries the build
profiles they name. Do not rename a profile: the YAML matches them by string.

| Workflow | Trigger | Does |
| --- | --- | --- |
| `build:native:dev` | manual | Fingerprints, then builds only what has no matching binary — Android dev client, iOS dev client, iOS simulator (`cicd`) |
| `build:native:prod` | manual | Builds both platforms unconditionally, submits and tags both — the forced full rebuild |
| `release:prod` | push to `release/playground/x.y.z`, or manual | Parses the version, then reuses a matching binary and ships an OTA update; builds and submits when the fingerprint is new, or when the push is marked `[native]`. Tags every binary and update it ships |
| `submit:native:prod` | manual | Submits store binaries that already exist, builds nothing |

**A push to `release/playground/x.y.z` is usually not a build.** `release:prod`
fingerprints first: a push that changes no native dependency reuses the existing
production binary and ships an OTA update to the `production` channel. Only a
push that moves the fingerprint builds and submits. So pushing again to the same
release branch is cheap — it is the same economy
[Fingerprints are the whole economy](#fingerprints-are-the-whole-economy)
describes.

**The channel has to be linked, and the workflow checks.** A binary on channel
`production` only receives updates from a branch pointed at that channel, and
nothing links the two: the channel is created by the first build, `eas update`
publishes to the branch, and the server answers an unlinked channel with `There
are no branches linked to the channel for the current request`. That is why
TestFlight build 5 kept its embedded bundle on 2026-09-22 while the fix sat
published on the branch. `check_update_channel` runs
`scripts/eas-check-channel.ts` before either publish job, and fails the run with
the one-line fix — `eas channel:edit production --branch production` — rather
than publishing to nowhere.

**A custom job starts from nothing.** Unlike the pre-packaged `type:` jobs, a job
with only `steps` gets no source, no `node_modules` and no `eas` on the PATH. The
first version of `check_update_channel` had none of the three and failed on
`Module not found "scripts/eas-check-channel.ts"`. It now opens with
`uses: eas/checkout` and `uses: eas/install_node_modules` — the second because
`eas channel:view` evaluates `app.config.ts`, which imports
`@delacour/design-system` — and the script runs `bunx eas-cli@latest`, which is
what Expo's own `update` job does. `EXPO_TOKEN` *is* set in a custom job, to the
workflow's robot token, so nothing needs passing. Any custom job added later
needs `eas/checkout` at least, and `eas-workflows.test.ts` fails by job name
when one runs a `scripts/` file without it — `eas workflow:validate` passed the
broken job, so it cannot be the guard. `install_node_modules` is only for a
script that imports something or evaluates the config; the tag jobs below do
neither and skip it.

**To force a full native build anyway, put `[native]` in the head commit
message.** Under squash merge that is the pull request title. `release:prod`
reads `github.commit_message`, and a marked push skips the OTA jobs and runs
`Build` and `Submit` on both platforms even though the fingerprint already has a
binary — a fresh compile of everything, on TestFlight and the Play track in one
run. The manual form is `-F force_native=true`:

```bash
bun run eas:release:prod -F version=1.2.3 -F force_native=true
```

Prefer this over `build:native:prod` when the push is already happening: it is
one run, the version still comes from the branch, and the same fingerprint
economy resumes on the next unmarked push. The marker is case-sensitive and
lives only in the head commit — a `[native]` three commits back does nothing.

It is the only push trigger in this repo. `build:native:prod` used to carry one
on `release/app/*` and no longer does: two workflows triggering on one branch
double-build.

**`release/playground` must never exist as a branch itself.** Git refs are files,
so a branch at that exact name makes every `release/playground/*` ref
uncreatable — `cannot lock ref … 'refs/heads/release/playground' exists`. It did
exist briefly, and had to be deleted from origin before the first versioned
release branch could be cut.

### `NPM_TOKEN` is an EAS secret

EAS runs `bun install --frozen-lockfile` at the repository root, so the build installs every
workspace — including `apps/web`'s `@delacournz/otel-start`, which lives on GitHub Packages and
not npm. Without the token the build dies before anything native runs:

```
error: GET https://npm.pkg.github.com/download/@delacournz/otel-start/0.1.0/… - 401
```

`NPM_TOKEN` is therefore a project env var on expo.dev, visibility **secret**, in `development`,
`preview` **and** `production`. All three, because only the `production` profile names its
environment; the rest take EAS's default for their shape, and a profile that lands in an
environment without the token fails the same way. Installing only the playground's workspaces
was considered and rejected: EAS owns the install command, and a filtered install against a
hoisted, frozen lockfile breaks the single copies `metro.config.js` pins.

It is the same classic `read:packages` PAT, owned by a machine user, that CI and Railway use — see
`bunfig.toml`. Rotate it in all three places at once:

```bash
cd apps/playground && bunx eas-cli@latest env:create --scope project --name NPM_TOKEN \
  --value <token> --visibility secret --environment development --environment preview \
  --environment production --force
```

### `working_directory` is deliberately absent

The skill this was scaffolded from tells monorepos to set
`defaults.run.working_directory` to the app's path. **That is wrong here**, and
the failure is not subtle:

```
Working directory "/home/expo/workingdir/build/apps/playground/apps/playground"
does not exist
```

`eas workflow:run` computes the app's path relative to the VCS root and uploads
it as the run's base directory, and the builder has already `cd`-ed there by the
time a step runs. A relative `working_directory` resolves *from* that base, so
naming the app path again nests it twice. Every job in every file therefore runs
from `apps/playground` with no `working_directory` at all — which is also why the
per-step `working_directory: .` overrides the skill ships were removed rather
than kept.

### Version comes from the branch, or from an input

`release:prod` reads the version out of the `release/playground/x.y.z` branch name
and exports it as `APP_VERSION`, which `app.config.ts` reads into `expo.version`.
A manual `eas workflow:run` has no `github.ref_name`, so both production
workflows also accept a `version` input and prefer it:

```bash
bun run eas:release:prod -F version=1.2.3
```

A release is therefore a **new branch**, and pushing again to an existing one
ships another OTA update at that same version — `appVersionSource: "remote"`
gives each push a distinct, incrementing build number, which is what TestFlight
actually distinguishes them by.

`extract_version` fails the run when neither source yields an `x.y.z`, before
anything builds, so a typo'd `-F version=1.2` or a push from the wrong branch
costs thirty seconds rather than two native builds and two store submissions.

**An absent EAS context renders as the literal string `undefined`.** This is the
one that will cost you an hour: `${{ inputs.version }}` on a push event and
`${{ github.ref_name }}` on an `eas workflow:run` are not empty — they are those
nine characters, which `[ -n "$VAR" ]` reads as a value. Both are normalised with
a `case` before anything tests them. The first real triggered run died on exactly
this, with `Invalid version format: 'undefined'`.

That is also why **`app.config.ts` checks the version's shape rather than its
presence**: `??` alone would let `undefined` through and stamp a binary with
`version: "undefined"`. The regex there is the same one the workflow uses.

Neither path sets the build *number*. `appVersionSource: "remote"` keeps that on
EAS, so run `bun run eas:sync-build-numbers` once before the first production
build — otherwise `autoIncrement` starts from nothing and the two platforms
drift. That script drives the interactive CLI through `expect`; macOS ships it,
a Linux runner needs `apt-get install -y expect`.

### Fingerprints are the whole economy

`runtimeVersion.policy` is `fingerprint`, which is the same hash the `get-build`
jobs match on. A commit that touches no native dependency reuses its existing
binary and ships as an OTA update instead of rebuilding; a commit that adds a
native module gets a new hash and a real build. Pinning a literal
`runtimeVersion` would decouple the two and serve updates to binaries that
cannot run them.

### Git tags

Every production binary and every OTA update is tagged on GitHub, on the commit
it came from, by `scripts/eas-tag.ts`:

| Tag | Is |
| --- | --- |
| `playground/build/ios/1.0.0+5` | the iOS binary 1.0.0, build 5 |
| `playground/update/ios/1.0.0+5/acfbadee` | an OTA update landing on that binary — the first eight characters of its update group |

Each is annotated with the expo.dev page for the build or the update group and
its runtime version, so `git show` on a tag answers "what is on TestFlight, and
from where". `git tag -l 'playground/update/ios/1.0.0+5/*'` lists every update a
binary has received.

`release:prod` runs four tag jobs and `build:native:prod` two, and each is gated
by `needs` alone: a skipped build or publish skips its tag, so a `[native]` run
tags only builds and an ordinary push only updates. Tag jobs run after the build
or the publish, never after the submit — `Submit Android Build` is red until the
service account key exists, and the Android binary is no less built for it.

**An update is named for the binary it lands on.** It has no version of its own —
it runs on whatever binary shares its fingerprint — so the version and build
number come from `get_*_build`, and the update group is what keeps two pushes to
one release branch apart. The jobs this replaced keyed update tags on the
*build* id, and the second OTA onto a binary would have collided with the first.
Those jobs were scaffolded commented out, called a `tag-build.ts` and a
`tag-update.ts` that never existed, and pushed nothing: `PUSH_GIT_TAG` was read
by nobody.

**It writes through the GitHub API, not `git push`.** The checkout has a `.git`
but no credentials for it, and a manual `eas workflow:run` uploads a local tree
whose remote is not GitHub at all. The API needs only a token and a commit GitHub
already has. The job's outputs reach the script as `env`, never spliced into
`run`, so `updates_json` — a commit message and all — never meets a shell parser.

**A tag is never moved.** One that already exists on the same commit is success,
so re-running a job cannot turn a finished release red; one on a different
commit fails the job. A manual run from a commit that was never pushed fails
too, with GitHub's `422` and the fix — push first.

`eas-workflows.test.ts` holds the YAML to the script: every production build job
and every publish job has exactly one tag job, each sets every variable
`REQUIRED_ENV` names for its kind, and none reads the other platform's outputs.

### Insights

`expo-insights` reports each cold start to EAS Insights — expo.dev → the project → **Insights →
App usage**. There is no config plugin and nothing to import: autolinking registers the native
module, and its `OnCreate` sends one `GET https://i.expo.dev/v1/c/<projectId>` per process. The
query carries the EAS client id, the app version, the platform and the OS version, and nothing
else — no screens, no events, no user. The client id is the per-install UUID `expo-eas-client`
generates, the same one `expo-updates` already sends as `EAS-Client-ID`.

It is a preview feature: free while it lasts, and Expo reserves the right to break it.

**Only a native build carries it.** Adding the package moved the fingerprint, so the next
`release:prod` push builds and submits by itself — no `[native]` needed. An OTA update cannot
deliver a native module, so a binary built before it reports nothing, however current its bundle.

**It reads `extra.eas.projectId`, and fails silently without it.** The module logs `Unable to get
the project ID` and sends nothing — no build error, no crash, an Insights tab that simply stays
empty. `app.config.test.ts` asserts the id is there and matches `updates.url`.

**Every build reports, dev client included.** The payload has no channel and no build profile, so
simulator sessions, warden runs and `bun run previews` land on the same chart as TestFlight and
the stores. The app version is the only field that separates them, and a local build stamps
`1.0.0` — read small numbers with that in mind.

**There is no consent prompt, by decision rather than omission.** The ping leaves from native code
before any JavaScript runs, and the module has no API to hold or cancel it, so an opt-in cannot gate
it. The app discloses it instead — on the privacy policy and on both stores' privacy forms, below.
[Observe](#observe) is disclosed the same way, though it is not in the same position: its
`dispatchingEnabled` option stops it at runtime, so an in-app switch or an opt-in could gate it.
None is wired today. Anything that needs consent later — custom events, identified users, replay —
needs its own SDK and a prompt.

**The privacy manifest says what the three Expo modules send.** `ios.privacyManifests` in
`app.config.ts` declares Product Interaction, Device ID, Crash Data, Performance Data and Other
Diagnostic Data — the launch ping and the screens Observe records, the install id all three modules
share, the crash message the update check carries and Observe's error reports, Observe's startup and
render timings, and the battery, thermal, network and frame readings it attaches — none linked,
none tracking. `app.config.test.ts` holds those declarations, and
`apps/web/src/lib/privacy.test.ts` holds the public policy to the same modules, down to the fields
the launch ping sends.

**An empty `NSPrivacyAccessedAPITypes` after prebuild is not a bug.** Expo's plugin writes the
collected types into `ios/DelacourUI/PrivacyInfo.xcprivacy`; the required-reason API entries
(UserDefaults, FileTimestamp, SystemBootTime) are aggregated from every pod's own manifest by React
Native's `pod install`. `expo prebuild --no-install` therefore shows the array empty. EAS always
installs pods, so a release build carries both — check the file after `pod install`, not before.

### What is not wired

- **`EXPO_TOKEN`.** `.env.example` is committed, `.env` is gitignored, and the
  `eas` script loads it. Generate a token per account under Expo → access
  tokens; without one the CLI falls back to whatever `eas login` session is on
  the machine.
- **The GitHub trigger.** `release:prod`'s `on.push` only fires once the EAS
  GitHub app is installed against `delacournz/delacour-ui`. Set that project's
  base directory to `apps/playground` so a triggered run resolves the same way
  `eas workflow:run` does. **Both are done** — the app is installed and the
  trigger has fired on a real push. The `eas:*` scripts remain the way to run
  anything by hand.
- **Android submission.** `submit.base.android` targets the `internal` track as
  a `draft`, and needs a Google Service Account key on the EAS project before it
  can push anything. iOS is ready: `ascAppId` and `appleTeamId` are set. Until
  the key exists, the first push that moves the fingerprint goes green on iOS and
  red on `Submit Android Build` — the build itself still succeeds.
- **`GITHUB_TAG_TOKEN`.** The tag jobs need a fine-grained GitHub token on
  `delacournz/delacour-ui` with **Contents** read and write, stored as an EAS
  secret in the `production` environment — the one a custom job loads by
  default, and each tag job names it explicitly:

  ```bash
  bun run eas -- env:create production --name GITHUB_TAG_TOKEN --value <token> --visibility secret
  ```

  Until it exists every tag job fails with that command in its log. The build,
  submit and publish jobs do not depend on a tag job, so the release itself
  still ships — the run is red only because it went untagged. A fine-grained
  token expires; a `401` in a tag job is usually that.
- **Store privacy declarations.** Both stores ask outside the code, and their answers have to
  agree with `ios.privacyManifests` and with [`/privacy`](https://ui.delacour.co.nz/privacy). App
  Store Connect → App Privacy: **Usage Data → Product Interaction** (Analytics), **Identifiers →
  Device ID** (Analytics, App Functionality), **Diagnostics → Crash Data** (Analytics, App
  Functionality), **Diagnostics → Performance Data** (Analytics) and **Diagnostics → Other
  Diagnostic Data** (Analytics), none linked to the user and none used for tracking, with the
  privacy policy URL set to `https://ui.delacour.co.nz/privacy`. Play Console → Data safety: **App
  activity → App interactions** (Analytics), **Device or other IDs** (Analytics, App
  functionality), and **App info and performance → Crash logs, Diagnostics and Other app
  performance data** (Analytics, App functionality), encrypted in transit, with the same URL.
- **CI on the release branch.** `.github/workflows/ci.yml` runs on a push to
  `release/playground/*`, so a push to a release branch is
  typechecked, linted, tested and built. Those checks are advisory here: GitHub
  and EAS run independently, so a red check does not hold the release back. It
  only tells you a push shipped something broken.

## Observe

`expo-observe` reports to the **Observe** tab of the EAS project: cold and warm
launch, time to first render, time to interactive, bundle load, update download
times, a render time per route (`cold_ttr` on first visit, `warm_ttr` after),
and JavaScript errors and native crashes. With `expo-insights`' launch ping (see
[Insights](#insights)) it is one of the app's two telemetry sources, and nothing
either sends identifies a person — installs are anonymous ids. Both are disclosed
on [`/privacy`](https://ui.delacour.co.nz/privacy), and `apps/web`'s
`privacy.test.ts` fails if either is installed without a disclosure naming it.

Three pieces, all in [`src/app/_layout.tsx`](src/app/_layout.tsx):

- **`Observe.configure(observeConfig(…))` at module scope.** The expo-router
  integration is read once, when `ObserveRoot` first renders, and changing it
  after mount throws — so it cannot be an effect. The config itself is
  [`src/lib/observe.ts`](src/lib/observe.ts), kept pure so `bun test` can reach
  it.
- **`export default ObserveRoot.wrap(RootLayout)`.** Marks time to first render.
  It renders a bare fragment, so it moves no layout.
- **`Observe.markInteractive()` in `RootLayout`'s effect.** It runs after every
  descendant's effect, so after the first screen has mounted — and nothing in
  this app loads after that, so it is the app's time to interactive. It is the
  raw call, not `useObserve()`'s, and deliberately not per screen: the hook
  attributes TTI to the route it is called in and has to be rendered inside
  that screen. A marker in the root `Stack`'s `screenLayout` was tried and
  recorded every screen's TTI against `/`, because a `screenLayout` renders
  outside the `SceneView` that provides a screen's own route path. With nothing
  to load, a per-route TTI would only have been the render time plus ~10 ms.

**The expo-router integration is opt-in**, and it is the part that answers
"what gets opened" — without it there are launch metrics and nothing per route.
Each metric is keyed by the route's segments, groups included —
`/(components)/chart/line` — with its params: `/preview`'s `component`, `demo`
and `theme` are the only ones any route reads, so nothing is filtered.

**Debug builds dispatch nothing.** A dev client's numbers are Metro and
unoptimised JS, and would drag the release percentiles. To prove the wiring from
a dev client, set `EXPO_PUBLIC_OBSERVE_IN_DEBUG=1` in `.env` and restart Metro;
it has no effect on a release build. Only the `production` profile builds
release binaries on EAS, so in practice the dashboard is TestFlight and store
installs — and any local `expo run:ios --configuration Release`, which is
indistinguishable from them.

**Source maps upload with every production build** (`uploadSourceMaps` in
`eas.json`), which is what turns a minified JS stack into file and line on the
dashboard. That key needs EAS CLI 22 or newer — older CLIs reject `eas.json`
outright — hence the `cli.version` floor. Two gaps, both upstream: an OTA
update's source maps are not uploaded, so an error from an update-delivered
bundle shows minified positions; and native crashes are not symbolicated.

**Adding it moved the fingerprint.** `expo-observe` is a native module, so the
first release push after it builds and submits rather than shipping an OTA
update — no `[native]` needed.

```bash
bun run eas -- observe:metrics-summary   # startup percentiles
bun run eas -- observe:routes            # per-route render and TTI
bun run eas -- observe:session           # one session's full timeline
```

Ingestion can be paused per project from the dashboard with no app change.

## Conventions

- **`biome.jsonc` turns `useFilenamingConvention` off for `src/app/**`**, because
  Expo Router derives route names from filenames and `_layout`, `[id]` and
  `+not-found` are not kebab-case. Everything outside `src/app` is kebab-case.
- **This app extends `expo/tsconfig.base`**, not `@delacour/tsconfig`. Expo's
  base carries the resolver settings its Metro pipeline expects.
- **No comments inside JSX.** The explanation goes in the component's doc comment
  or above the `return`.
- The app icon **and the splash logo** are generated — edit
  [`packages/brand`](../../packages/brand/AGENTS.md)'s `assets/icon-source.svg`
  and its matching constants, then run `bun run icons`, never the PNGs. The docs
  site draws its favicons from the same source, so a change there is a change to
  both. `ios/` and `android/` are gitignored, so an `app.config.ts` change
  reaches a device only through `prebuild` and a rebuild.
- **`expo-splash-screen` must always be given an `image`.** Its Android plugin
  writes `windowSplashScreenAnimatedIcon → @drawable/splashscreen_logo` into
  `styles.xml` unconditionally but writes that drawable only when it has art, so
  a splash configured with colours alone prebuilds to a theme pointing at a
  resource that does not exist. `MainActivity` carries the theme, so AAPT2
  compiles the reference and every Android release build dies at
  `:app:processReleaseResources`. iOS gets the same dangling `SplashScreenLogo`
  in its storyboard and merely tolerates it, which is why this was red on one
  platform only. `splash-icon.png` and `splash-icon-dark.png` are the art, and
  `app.config.test.ts` is the guard: it asserts the image is declared, that the
  two themes name **different files**, and that both background colours are the
  sRGB of the house preset's `--background` — see [Two defaults](#two-defaults).
  It also fails if `generate-icons.ts`
  puts either file back on its `STALE` list — the deletion that would otherwise
  re-break the build with no edit to blame.
- **The two splash PNGs hold identical bytes, and are still two files.** The
  glyph is an amber stroke on transparent and reads on both `#ffffff` and
  `#131313`, so dark needs no other art — but `image` and `dark.image` pointing
  at one file is a single decision wearing two names, and a later change to the
  light splash would move the dark one with it. The same argument
  `generate-icons.ts` already makes for `icon-dark.png`.
- **The background colours are checked against the tokens, not trusted.** Light
  was `#ffffff` against a `--background` of `#fafafa` under the old amber house
  for as long as nothing compared them, so every light cold start stepped a
  shade darker at first paint. The comment claimed a mirror; only the test makes it one.
- **`react-native-bootsplash` was evaluated and rejected** — do not re-research
  it. It gates dark-mode assets behind a paid licence key (~$40, Gumroad), which
  this splash would have to give up. Its headline advantage over
  `expo-splash-screen` is a cross-platform fade, and this app never calls the
  splash JS API at all — Expo Router auto-hides, `setOptions({ fade: true })`
  being iOS-only costs nothing here. It uses the same Android 12+ platform
  SplashScreen API this does (`values-v31/styles.xml`), so there is no
  double-splash argument either way.
