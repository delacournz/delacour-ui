---
paths:
  - "apps/web/content/docs/**"
  - "apps/web/source.config.ts"
  - "apps/web/src/content*.test.ts"
  - "apps/web/src/components/{mdx,install,agent-prompt}.tsx"
  - "apps/web/src/registry/**"
  - "apps/web/scripts/gen-install-manifest.ts"
  - "apps/web/src/lib/{source,components,number-words,remark-component-count}*"
---

# Writing a docs page

## Adding a page

1. Drop an `.mdx` file in the right folder under `content/docs/native/`.
2. Add its filename to that folder's `meta.json` `pages` array, at the right position. A page
   missing from `pages` still resolves by URL but does not appear in the sidebar.
3. Sidebar section headings are separators — `"---Section Name---"` entries in `pages`.
4. Frontmatter takes `title`, `description` and `icon` (any Lucide name — resolved by
   `lucideIconsPlugin()` in `src/lib/source.ts`).

`getting-started/index.mdx` is the **Quick start** — the page `/docs`, the navbar and the landing
hero all land on. It is commands and one complete `App.tsx`, with the reasoning linked rather than
inlined; `content.test.ts` asserts the `<Steps>`, at least four `<InstallTabs>`, and that the
fence's first statement is the CSS import. Philosophy goes in `design-principles.mdx`. The same
test holds `getting-started/meta.json` and the folder to the sidebar contract the charts pages
already have.

**Installation is a folder** — `getting-started/installation/`: `index.mdx` (requirements, the
Expo / React Native fork, optional peers), then `expo.mdx` and `react-native.mdx`, each one
`<Steps>` a reader follows top to bottom. `content.test.ts` holds each step page to
`<LibraryInstall />`, `withUniwindConfig`, and a root file whose first statement is the CSS import.
Reasoning goes on the page it belongs to (Provider, the CLI docs), not into the steps.

Peer lists are derived, not typed: `<LibraryInstall />` renders `peers` from
`src/registry/install.ts`, the union of every component's closure, and `install.test.ts` pins it
to `packages/react-native-ui/package.json`. Do not hand-write an `expo install` list of the library's
peers anywhere on the site.

### A CLI page

`content/docs/native/cli/` documents `packages/cli`, not the library. It is a root folder of the
**native** namespace rather than a `/docs/cli` namespace of its own, because the CLI is how this
library is delivered rather than a second library. A top-level namespace is what a second
*library* gets — `charts` is one — and it costs a link in `src/lib/layout.shared.tsx`.

The layout tab strip is one list across both namespaces, and `content/docs/meta.json` plus
`native/meta.json` decide its order. Without the root file the namespaces sort alphabetically and
Charts lands first; with it, `native/meta.json` lists `"../charts"` between `components` and `cli`,
which is where a reader who has just found the components expects the charts to be. A third
namespace goes into the root `pages` list and, if it belongs among the native tabs, into
`native/meta.json` by relative path the same way.

`commands.mdx` carries each command's `--help` **verbatim**, in a ```txt block under a bold
**Options** label, rather than a `<TypeTable>` restating it. The output is the source of truth and a
transcription of it is a second copy that drifts — which is what had already happened to `init`'s
`--package-name` and `--package-path`. Regenerate a block with
`bun --filter delacour run build && node packages/cli/dist/index.js <command> --help`, and replace
the printed `--cwd` default (an absolute path) with *the current directory*. Nothing checks this
automatically.

### A component page

Add it to `content/docs/native/components/`, list it under the right `---Group---` in that folder's
`meta.json`, and add an entry to `src/lib/components.ts` — that list drives the index grid and the
landing page's component strip, so `components/index.mdx` needs nothing (it is `<PreviewGrid />`).

Its opening sentence needs nothing either. It reads *Twenty components, each on its own import
subpath*, and the word is `<ComponentCount />`, which `src/lib/remark-component-count.ts` replaces
with `COMPONENTS.length` spelled through `numberToWords` in `src/lib/number-words.ts`. The word was
typed into the prose once, and a test pinned it to the list's length; every branch that added a
component then edited that line and that test, and the two branches conflicted on merge. Now the
count is the list's, so the file it lives in is the file that changed anyway.

It is a remark plugin, not a registered React component, because the docs are read four ways —
the page, its `.md` twin, `llms-full.txt` and the search index — and only the page runs React.
Fumadocs stringifies the processed markdown *after* the user's remark plugins, so a node replaced
there reaches every reader as the word; a component would have left agents reading
`<ComponentCount /> components`. The plugin is wired in `source.config.ts` as a **global**
`mdxOptions`, which Fumadocs merges into its defaults — a collection-level `mdxOptions` on the
`defineDocs` call in `src/lib/source.ts` would replace them. `number-words.ts` stops at 999 and
throws past it; a helper for thousands would be untested weight. `remark-component-count.test.ts`
checks the page opens with the element and that the sentence it renders counts the list.

Every component page follows one shape, and `src/content.test.ts` fails the build if it does not:

```mdx
<Preview id="<hero>" title={null} />                the hero, before the first heading

## Installation                                     must be the first `##`
<ComponentInstall name="<slug>" />                  must name this page's own slug

## Usage                                            must be the second `##`
one ```tsx title="app/index.tsx" fence — a complete file

## <Example>                                        flat sections, one sentence each
...
## API Reference                                    must be the last `##`
### <Part>  <TypeTable … />
```

The order is shadcn/ui's, and the value of it is entirely in it being the *same* order every time.
There is deliberately **no `## Examples` wrapper** — each example is a sibling `##`, which is what
keeps the right rail one flat list.

**Usage is one file a reader pastes.** Imports, any `useState` the example needs, fixture data as a
module-level `const`, and `export default function` — nothing referenced that is not declared. It
imports from the CLI's alias (`@/components/ui/<slug>`, `@/lib/icons/…`, `@/hooks/…`), never from
the package, because the CLI is the path the Quick start takes and the Package tab already shows
the package import. `content.test.ts` asserts all of that as text, and forbids `{…}` anywhere on a
page — a JSX expression holding an ellipsis does not parse. A bare `…` child in a later fragment
(`<Tabs variant="primary">…</Tabs>`) is fine; those fragments illustrate one prop beside a preview
and are not meant to be pasted whole.

A component with no captured preview (`overlay`, `provider`) opens at `## Installation` rather
than carrying a placeholder.

Reasoning prose belongs in `packages/react-native-ui/src/components/<name>/AGENTS.md`, not here. A page
section is a heading, at most one sentence, and the example. A `<Callout>` survives only if it warns
a *reader* about a failure with no error message; a callout explaining a maintainer's reasoning does
not.

### An engine page

Two headless engines are documented as products of their own, each under its own namespace, its
own `root: true` folder and its own link in `src/lib/layout.shared.tsx`:

| Folder | Package | Namespace | Reference pages |
| --- | --- | --- | --- |
| `content/docs/charts/` | `@delacour/react-native-charts` | `/docs/charts` | `line`, `area`, `bar`, `scatter`, `candlestick`, `pie` |
| `content/docs/bottom-sheet/` | `@delacour/react-native-bottom-sheet` | `/docs/bottom-sheet` | `composition`, `scrollables`, `portal-and-host`, `steps` |

Both are listed in `content/docs/native/meta.json` as `"../charts"` and `"../bottom-sheet"`, which
is what puts their tabs in the layout's strip after Components and in that order. Each `meta.json`
is the one `root: true` folder in its namespace, so the strip shows a single tab per engine; the
sidebar sections are its `---Group---` separators.

The pages are not component pages: there is no registry to install from, so no
`<ComponentInstall>` (the engine's `installation` page uses `<InstallTabs>` with the package and
its native peers spelled out), and the shape assertions in `src/content.test.ts` do not apply.
What that test does hold them to is the sidebar contract — every page listed in `meta.json`,
nothing listed that is not on disk — and, for the reference pages in the table, the same closing
`## API Reference` the component pages end on. The table there is `PRODUCTS`; a third engine is a
row in it and a folder here.

A bottom sheet page that has a clip opens with it, `<Preview id="bottom-sheet-engine/…" title={null} />`
before the first line of prose — a sheet is motion, and a reader deciding on one wants to see it move
before reading how. `portal-and-host` is the exception: its clip is two stacked sheets, so it sits
under `## The registry`, where stacking is explained. `snap-points`, `gestures`, `composition`,
`installation`, `animation` and `core` have none, and a preview may not be reused across pages.

**A page that states a height or an inset draws it.** The bottom sheet pages carry a layout diagram
in a ```txt block wherever the prose is arithmetic — the band and the footer's padding on `footer`,
the lift on `keyboard`, height space on `snap-points`, the card's margins on `detached`, the layers
on `composition` — with the formula in a block of its own underneath. Three rules, each from a
render that went wrong:

- **ASCII only: `+`, `-`, `|`, `=`, `^`, `v`.** The site's JetBrains Mono comes from Google Fonts
  without the box-drawing block, so `┌─│` fall back to a system face with a different advance and
  every vertical rule drifts a little further right along the line.
- **Keep a space between a dash and a bar.** The face has ligatures on, and `-|` and `|-` are drawn
  as one tee glyph; `<--` becoming an arrow is the same feature and is welcome.
- **Draw what the source does, not what the prose says.** The footer diagram was drawn from
  `bottom-sheet-footer.tsx` and contradicted the page, which described an inner and an outer view
  the component does not have; the page was wrong.

Previews come from a demo group in `apps/playground/src/demos/` that renders the engine directly —
`charts/` and `bottom-sheet-engine/` — importing from the engine and never from
`@delacour/react-native-ui`. Their component keys are `charts` and `bottom-sheet-engine`,
deliberately not `chart` and `bottom-sheet`, so their captures land under
`public/previews/<key>/**` beside the skinned component's and `previews.test.ts`'s no-reuse rule
keeps the sets apart. Code beside a preview is hand-written at the call site, with literal hex
colours, plain `style` objects and (for charts) `useSystemFont` for the font, because that is what
a reader of the package types.

The skinned component's page — `native/components/chart.mdx`, `native/components/bottom-sheet.mdx`
— documents the skin's props and links to the engine's pages for the behaviour rather than
repeating them, and closes with a `<Callout type="info">` naming the engine.

Reasoning prose belongs in the engine's `AGENTS.md` and the per-folder `AGENTS.md` under its
`src/`; a page links there rather than repeating it.

## The install block is derived

`<ComponentInstall name="button" />` renders two blocks: the package import
(`import { Button } from "@delacour/react-native-ui/button"`), then *or copy the source* with
`delacour add button`. There is **no Manual tab** — it listed dozens of files across several folders
and asked the reader to repoint every relative import by hand, which is exactly what `add` does in
one line. Do not bring it back. The docs toolbar's **Open Source** button, beside **Open**, links
the component's folder on GitHub via `componentSourceUrl`, read off the same manifest.

Every fact is read from `src/registry/install.ts`, which
`scripts/gen-install-manifest.ts` derives from `registry/r/*.json`, which the registry builder
derives from `packages/react-native-ui/src`. Nothing is transcribed, so nothing can be wrong about which
packages a component needs or which files it is made of.

```bash
bun run gen-install     # after any change to registry/ or src/lib/components.ts
```

| Thing | Where | Generated by |
| --- | --- | --- |
| `src/components/install.tsx` | here | hand-written |
| `src/registry/install.ts` | here, **generated** | `bun run gen-install` |
| `registry/r/*.json` | repo root, **generated** | `bun --filter delacour run registry:build` |

CI rebuilds both and fails on a diff, in the same job. `install.ts` is excluded from Biome in
`biome.jsonc` the way `manifest.ts` and `routeTree.gen.ts` are.

Three things are load-bearing:

- **It is a generated module, not a JSON import.** `registry/` lives outside this app's Vite root,
  so importing it would need a `server.fs.allow` entry; and a literal type makes
  `<ComponentInstall name="buton" />` a compile error rather than a runtime 500 a reader finds.
- **The source path is the registry's own, unmapped** — **Open Source** links its folder. An item names the library file
  it is — `packages/react-native-ui/src/components/button/button.tsx` — so linking at the real thing is a
  copy, not a translation. This used to reverse a flattened `files/ui/button/button.tsx` through
  five rules with one exception; there is nothing to reverse now. The generator still throws on a
  path that is not on disk, and `src/registry/install.test.ts` asserts every emitted path exists.
- **`InstallTabs` keeps `expo install` separate from `add`.** That is not a spelling variant:
  `bun add react-native-reanimated` fetches the newest release, which on an older SDK fails at the
  linker. Do not replace this with `fumadocs-docgen`'s ```package-install fence — it cannot express
  the difference. (That fence appeared once on an installation page and rendered as an
  unhighlighted block, because `fumadocs-docgen` is not installed. It is gone.)

## `<AgentPrompt>` hands the reader's own agent the setup

`src/components/agent-prompt.tsx` is a copy button over `SETUP_PROMPT`, used on the Quick start. The
prompt never describes the library: it points at `delacour add`, `delacour doctor` and this site's
Markdown, because an agent left to its own memory invents package versions and a component API that
looks right. The text is a plain exported string so a test can pin it, and
`packages/cli/test/docs-commands.test.ts` checks every command inside it against the real CLI.

## MDX components must be registered

`defaultMdxComponents` carries only `Callout`, `Card` and `Cards`. Everything else —
`Tabs`/`Tab`, `TypeTable`, `Steps`/`Step`, `Accordion(s)`, `Files`/`File`/`Folder`, `AgentPrompt` — is registered
by hand in `src/components/mdx.tsx`. An MDX file naming an unregistered component fails the render
with *"Expected component X to be defined"* rather than degrading.

That file also overrides `a`, for an unrelated reason — see [A link to `/llms.txt` has to be a
plain anchor](server.md#a-link-to-llmstxt-has-to-be-a-plain-anchor).

<!-- Do not reach for AutoTypeTable. -->
`fumadocs-typescript`'s `AutoTypeTable` is **React Server Components only** and cannot run on
TanStack Start. Prop tables are hand-written `<TypeTable>` blocks. Source them from the component's
own `index.ts` — prop types are colocated with their component (`ButtonProps` is in `button.tsx`),
not in `*.types.ts`, which holds only shapes shared by two or more modules in the folder.

## Known content gaps

- **Two components have no preview.** `provider` and `overlay` have no captured demo, so their
  cards on the components index show a placeholder and their pages open at `## Installation`.
  Every other component page opens on one, and an engine page does where a clip exists. `apps/playground/src/demos/demos.test.ts` fails by name
  for a library component with no demo, so that list stays honest on its own.
- **Every component page now carries a hand-written `<TypeTable>`.** The "prop tables in progress"
  and "reference docs in progress" callouts are gone; do not reintroduce one without the gap it
  names being real, because a callout that over-reports what is missing is worse than none.
  Source props from the component's own file — `ButtonProps` is in `button.tsx`, not in
  `*.types.ts`, which holds only shapes shared by two or more modules. Where a shape *is* shared
  (`ScreenInsetProps`, `ScreenPlacementProps`, `ScreenScrollableProps`), document it once and let
  the part tables stay short.
- Component prose lives per component at `packages/react-native-ui/src/components/<name>/AGENTS.md`,
  indexed from the package's own `AGENTS.md`. `packages/react-native-ui/src/docs.test.ts` fails the build
  on a component missing either, so that index is a reliable place to start when writing a page
  here — and it is where prose trimmed from a page belongs.
