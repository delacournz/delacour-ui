# web — The documentation site

A TanStack Start + Fumadocs app. Marketing landing page at `/`, docs under `/docs`, the native
library namespaced at `/docs/native/*` and the chart engine at `/docs/charts/*` — one namespace
per library, so a third can be added without a URL migration.

Documents `@delacour/react-native-ui`, the `delacour` CLI that copies its components into a
consumer's repository, and `@delacour/react-native-charts`, the headless engine the library's
`Chart` skins. It does **not** import or render any of them: the previews are captured media.

## Where the detail lives

| Working on | Read |
| --- | --- |
| A docs page, its frontmatter, install tabs or MDX components | [docs-pages.md](../../.agents/rules/web/docs-pages.md) |
| The docs layout, sidebar and search | [docs-shell.md](../../.agents/rules/web/docs-shell.md) |
| The landing page and `/compare` | [marketing-pages.md](../../.agents/rules/web/marketing-pages.md) |
| `/theme` | [theme-page.md](../../.agents/rules/web/theme-page.md) |
| Preview media on the site, and why nothing is live | [preview-media.md](../../.agents/rules/web/preview-media.md) |
| `/playground` and the association files | [scan-to-preview.md](../../.agents/rules/web/scan-to-preview.md) |
| Social cards, metadata, sitemap and icons | [seo-and-branding.md](../../.agents/rules/web/seo-and-branding.md) |
| Server handlers, headers, rate limits, `llms.txt` and tracing | [server.md](../../.agents/rules/web/server.md) |
| Analytics events and the consent banner | [analytics.md](../../.agents/rules/web/analytics.md) |
| `/privacy` | [privacy.md](../../.agents/rules/web/privacy.md) |
| Generated release notes | [release-notes.md](../../.agents/rules/web/release-notes.md) |

## Stack

- **TanStack Start** (Vite 8, Nitro) — SSR, file routes, server functions
- **Fumadocs** — `fumadocs-core` + `fumadocs-ui` (aliased to `@fumadocs/base-ui`) + `fumadocs-mdx`
- **Tailwind CSS v4**, painted from `@delacour/react-native-ui`'s own token scale
- **ZBSearch** (Fumadocs' default) for `/api/search`

## Commands

```bash
bun run dev          # vite dev on :3000
bun run build        # → .output/server/index.mjs
bun run start        # bun --preload @delacournz/otel-start/preload .output/server/index.mjs
bun run check        # Biome lint + format
bun run typecheck    # bun check --no-script
bun run icons        # regenerate the browser icon set from @delacour/brand
bun run gen-theme    # regenerate house.css + house-meta.ts from the house preset
bun run screenshots  # recapture the pull request screenshot set (needs the site running)
bun run og-assets    # regenerate src/og/heroes.ts and cut src/og/frames/ (needs ffmpeg)
bun run og-cards     # render every page's social card to node_modules/.temp/og, to look at
```

## One container, every page

`src/components/section.tsx` exports one class, and every section on every page outside the docs
opens with it:

```tsx
<Reveal className={`${PAGE_SECTION} py-section`}>   // mx-auto w-full min-w-0 max-w-page px-6
```

`--container-page` is 72rem and it is the only content width the site has. Before this the same
scroll alternated a 36rem column (the token pitch, the principles, the theme teaser, install) with
a 72rem grid (the showcase, the component index, the footer), `/compare/heroui` sat at a third
width of its own, and `/theme` at a fourth — so the left margin moved four times on the way down
and the page read as several pages stapled together. One container is the fix; a fifth width is
the bug.

`--container-reading` (36rem) survives, but **it is never a container.** It is the cap on a line of
prose inside one — `SectionHeading` puts it on its lede, the hero puts it on its headline and lede,
the compare page puts it on its closing paragraphs — so text keeps a measure while its section
keeps the page's edges. Everything that is not a line of prose (a grid of tiles, a table, a code
block, a list of principles) spans the container, which is why the sections that used to be one
narrow column are now two-, three- or four-up grids.

Two things bite when a section is widened:

- **`w-full min-w-0` is not decoration.** `HomeLayout` renders its children into a flex *column*,
  and a flex item's `min-width: auto` is its min-content — so a section holding one code fence
  widened the whole page by 332px at 390px wide, with nothing visibly wrong on a desktop. A grid
  *track* is `auto` for the same reason: the two install-command cells each need their own
  `min-w-0`, or the command inside sets the page's width. Measure `document.documentElement
  .scrollWidth` against `innerWidth` at 390px before pushing a new section.
- **A `DynamicCodeBlock` scrolls inside itself rather than wrapping.** Put two of them side by side
  in a column narrower than their longest line and the line is cut with nothing visibly wrong —
  which is why the token pitch's two theme files stay stacked at full width even here, and why
  `MAX_SAMPLE_LINE` exists on the compare page.

The `/docs` routes are the exception, and not really one: they are Fumadocs' notebook layout —
sidebar, content, table of contents, full bleed — which owns its own widths.

## Styling: only `tokens.css` is web-safe

`packages/react-native-ui/src/styles/` splits three ways:

| File | Web-safe? |
| --- | --- |
| `tokens.css` | **Yes.** Pure Tailwind v4 `@theme` — radii, type steps, `--spacing-icon-*`. Imported. |
| `theme.css` | **No.** Its palette lives under `@variant light` / `dark` / `ios` / `android`; `light`, `ios` and `android` are Uniwind variants that do not exist outside React Native. |
| `base.css` / the `./styles` barrel | **No.** Pulls in `@import "uniwind"`. |

So `src/styles/app.css` imports `tokens.css` and then `src/styles/house.css` — the palette, the
three faces and the corner, **generated** from the house preset rather than written:

```bash
bun run gen-theme       # after any change to HOUSE_CONFIG in @delacour/design-system/house
```

`scripts/gen-theme.ts` reads `HOUSE_CONFIG`, resolves it with `resolveTokens` / `resolveFonts`,
and maps the library's token names onto Fumadocs' `--color-fd-*` slots (the `MAPPING` table in the
script). The docs site is therefore themed by the customiser it sells: `/theme?preset=AQgHGRkTEwPe`
is this site's own palette. The values are verbatim `oklch()`, the notation the design system
authors, so a browser reads them natively and nothing is converted on the way to the CSS.

The same script writes `src/lib/house-meta.ts` — the two page backgrounds as hex, for the
`theme-color` metas and the web manifest, which cannot read `oklch()`. `src/styles/app.css.test.ts`
holds both generated files equal to a fresh render, the way `emit.test.ts` holds the emitter to
`tokens.css`, and holds `app.css` to declaring no `--color-fd-*` literal of its own.

Two things the script does not map, on purpose. `resolveTokens` carries no `success` / `warning` /
`info` — `convertTheme` derives those on the way into a native `theme.css` — so Fumadocs' own values
for the three stand. And `--color-fd-card` maps to `card` outright: the neutral base's `card` and
`background` were the same white, which is why the old transcription substituted `tertiary`. The house
`graphite` base also has a white card on a white page in light.

What the axes cannot express, `app.css` mixes from the tokens they can — `--hairline`,
`--hover-fill`, `--frost`, `--wash`, `--glow`, `--selection` are each a `color-mix()` of a `--color-fd-*` variable, never a hex. The
same file adds the line heights `tokens.css` omits (React Native sets `lineHeight` per component;
the web inherits), the display steps above `3xl`, the vertical rhythm (`py-section`,
`gap-section-gap`, `max-w-reading`) and the radius scale every card takes (`rounded-card`,
`rounded-tile`, `rounded-control`), all derived from the house `--radius`.

The library default is untouched by any of this. `DEFAULT_CONFIG` and `theme.css` stay the neutral
identity theme a fresh `delacour init` ships; the house is what *this site* wears.

## `@delacournz/ui` and `@delacournz/apogee`: installed, not used

`delacournz/delacour-monorepo` publishes its two React DOM design systems to GitHub Packages,
through the same `@delacournz` scope and `NPM_TOKEN` as [Tracing](../../.agents/rules/web/server.md#tracing)'s otel family. Both are
dependencies of this app and of nothing else — they are Base UI + Tailwind v4, so React Native, Expo
and the CLI never take them.

| Package | What it is | CSS entry |
| --- | --- | --- |
| `@delacournz/ui` | The "site" design system — Base UI + shadcn base-lyra. `/<component>`, `/lib/<name>`, `/hooks/<name>`, `/icons/<name>`, `/tokens` | `@import "@delacournz/ui/styles";` |
| `@delacournz/apogee` | The "app" design system — coss on Base UI, Orbit palettes, Phosphor icons. `/<component>`, `/kit/<name>`, `/x/<name>`, `/themes/<name>`, `/theme-provider` | `@import "@delacournz/apogee/styles.css";` |

- **Nothing imports them yet.** No component, no CSS. Moving the site onto either is a migration,
  planned separately; until then the house theme above — `tokens.css`, the generated `house.css`
  and `@delacour/design-system` — stays the source of truth, and nothing here is renamed or removed.
- **Never load both in one document.** They define the same shadcn token names (`--primary`,
  `.dark`, …) with different values; whichever stylesheet lands last wins every shared token.
- **The CSS entry is the whole setup.** Each declares its own `@source` for its `dist/`, so one
  `@import` in a Tailwind v4 stylesheet is enough — no `@source` line of our own.
- **Peers are `react` / `react-dom` ^19.2 and `tailwindcss` ^4**, all already here.
- **CI installs them only with the grant.** Each package must give this repository read access
  under **Manage Actions access** on its GitHub Packages settings page, like the otel family does
  (see [Tracing](../../.agents/rules/web/server.md#tracing)); without it every CI install fails with a 401.

## Gotchas

### Prerendering is off

`tanstackStart()` takes no `prerender` option here. With it on, the crawler times out against its
own server and emits 0 pages, failing the build. Railway runs a live process, so nothing needs it.
Turn it back on only alongside a static host, and expect to debug the crawler.

### Biome and router filenames

`__root.tsx`, `$.tsx`, `{$}[.]md.ts` and `llms[.]txt.ts` all violate the repo-wide
`style.useFilenamingConvention: "error"`. `biome.jsonc` turns that rule off for `src/routes/**`,
the same way `apps/playground` does for `src/app/**`. `src/routeTree.gen.ts` is generated,
gitignored, and excluded from Biome.

### `typecheck` depends on `codegen`, and must keep doing so

`tsc` cannot check this app until `src/routeTree.gen.ts` exists, and that file is written by the
TanStack Start Vite plugin during `buildStart` — so on a clean checkout it is absent and **every
route fails to typecheck**. `turbo.jsonc` therefore gives `@delacour/web#typecheck` an edge to
`@delacour/web#codegen`, which is `vite build`.

Do not remove that edge as redundant because the file happens to be on your disk: it is there
because you ran `dev` or `build` at some point, and CI never has. It costs about two seconds of
wall clock, since turbo runs it alongside the other packages' typechecks.

`@tanstack/router-generator`'s `Generator` is **not** a lighter substitute. It writes the route
tree but omits the `declare module "@tanstack/react-start"` block carrying `Register`, which is
what gives the routes their types — without it every `createFileRoute("/docs/$")` fails with
*Argument of type '"/docs/$"' is not assignable to parameter of type 'undefined'*.

### `react` and `react-dom` come from the catalog

Both are `"catalog:"` (19.3.0), pinned alongside React Native's copy. `bunfig.toml` sets
`linker = "hoisted"`, so a version that drifts from the catalog materialises a second React and
breaks hooks. Hydration warnings in the console are the first symptom.

## Pull request screenshots

A pull request that changes what the site looks like carries screenshots of its own head. The
`pr-screenshots` skill is the procedure.
