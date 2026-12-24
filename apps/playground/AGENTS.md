# @delacour/playground — react-native-ui's Harness and Gallery

An Expo app whose only job is to render `@delacour/react-native-ui` on a device. It is the library's
harness and gallery, not a product, though builds of it do ship to the stores. Every screen makes one
component's behaviour visible, and
[Adding a component](../../packages/react-native-ui/AGENTS.md#adding-a-component) requires a route here
for anything new.

## Where the detail lives

| Working on | Read |
| --- | --- |
| A demo file, its imports or its `capture` options | [`src/demos/AGENTS.md`](src/demos/AGENTS.md) |
| Gallery chrome, the demo pager, chart and engine demos | [gallery.md](../../.agents/rules/playground/gallery.md) |
| The home screen, the component index, blocks | [hub-and-blocks.md](../../.agents/rules/playground/hub-and-blocks.md) |
| `bun run previews`, the warden specs, a wrong capture | [preview-capture.md](../../.agents/rules/playground/preview-capture.md) |
| Deep links and links out to the site | [links.md](../../.agents/rules/playground/links.md) |
| `/theme`: its strips, sheets and tabs | [customizer.md](../../.agents/rules/playground/customizer.md) |
| The customizer's stored state, defaults, fonts and Generate CSS | [customizer-store.md](../../.agents/rules/playground/customizer-store.md) |
| EAS workflows, updates, Observe and Insights | [eas.md](../../.agents/rules/playground/eas.md) |

## Stack

- **Expo 58** with **expo-router** — file-based routing, `expo-dev-client`
- **Uniwind** — the same styling layer the library uses, configured in Metro
- **`@delacour/react-native-ui`** as a workspace source dependency, not a build
- **Central Icons** — the icon set, same as the library
- **EAS Observe** (`expo-observe`) — startup, per-route and error metrics from real installs; see [Observe](../../.agents/rules/playground/eas.md#observe)
- **`expo-insights`** — cold-start counts on EAS Insights; see [Insights](../../.agents/rules/playground/eas.md#insights)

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

## Routes

`(components)` is a **route group**: the parentheses keep it out of the URL, so
the file `(components)/button.tsx` is the route `/button`.

`/theme`, `/preview`, `/components`, `/components/<group>` and `/blocks` are the only routes that
are not a component's gallery or a block — the last three are the lists the hub opens. `components/`
has no parentheses, so unlike `(components)/` it is a real path segment. None has a `Stack.Screen`
of its own: `_layout.tsx` is a `<Stack>` with no children, so expo-router registers every route from
its filename and `/theme` pushes as an ordinary card. Its one setting is the anchor — see
[Deep links](../../.agents/rules/playground/links.md#deep-links).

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

**A gallery is not written by hand; it is rendered from a demo group.**
Each demo is one file under [`src/demos/`](src/demos/AGENTS.md) exporting a
`Demo` component and a `meta` object, and the route is a six-line shell:

```tsx
export default function SwitchGallery(): ReactElement {
	return <DemoGallery demos={switchDemos} title="Switch" />;
}
```

That indirection buys two things from one file: the gallery page, and a
chrome-free frame the capture pipeline photographs for the documentation site.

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

## Capturing preview media

`bun run previews` drives an iOS simulator through warden, so it needs a Mac with Xcode. The
`recapture-previews` skill is the procedure; the pipeline, the capture hash and the symptom table for a
wrong picture are in [preview-capture.md](../../.agents/rules/playground/preview-capture.md).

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

## Tokens

`src/tokens.ts` holds the spacing and motion the app's own chrome shares:
`LIST_GAP` (the `gap-6` between the blocks on a scroll area, and
`LIST_GAP_POINTS` for the one spacer that has to give it back in a style),
`SECTION_GAP` (a heading and the group under it), `SPECIMEN_HEIGHT` (the box
every theme strip draws its tile in) and `FADE` (the label crossfade, out
before in, opacity only). Each was a literal copied into several files —
eleven `gap-6`, four `SPECIMEN_HEIGHT = 56`, two crossfade pairs — and
`tokens.test.ts` fails by file name when one is written out again.

The demos are exempt. They are written the way a consumer would write them, and
a consumer does not have this file.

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
- **`withUniwindConfig` must stay the outermost wrapper**, taking `global.css`
  as its entry and generating `src/uniwind-types.d.ts`.

The workspace-root reach `react-native-ui` needs as source — `watchFolders`,
`nodeModulesPaths` — is Expo's own monorepo default. Do not set them, or
`resolver.disableHierarchicalLookup`, by hand: `expo-doctor` fails on any
mismatch with `expo/metro-config`. No workflow runs it, so run it yourself after a
change to `metro.config.js`.

`tsconfig.json` pins `react-native` to the root copy for the same reason, in
TypeScript's terms — see [packages/tsconfig](../../packages/tsconfig/AGENTS.md).

## EAS

The playground ships through EAS, not CI. A push to `release/playground/x.y.z` runs `release:prod`: an
OTA update when the fingerprint already has a binary, a build and submit when it does not. Workflows,
secrets, git tags and metrics: [eas.md](../../.agents/rules/playground/eas.md).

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
  sRGB of the house preset's `--background` — see [Two defaults](../../.agents/rules/playground/customizer-store.md#two-defaults).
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
