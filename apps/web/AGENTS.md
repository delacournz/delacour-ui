# web — The documentation site

A TanStack Start + Fumadocs app. Marketing landing page at `/`, docs under `/docs`, the native
library namespaced at `/docs/native/*` and the chart engine at `/docs/charts/*` — one namespace
per library, so a third can be added without a URL migration.

Documents `@delacour/react-native-ui`, the `delacour` CLI that copies its components into a
consumer's repository, and `@delacour/react-native-charts`, the headless engine the library's
`Chart` skins. It does **not** import or render any of them — see **Why there are no live
previews**.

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
bun run typecheck    # tsc --noEmit
bun run icons        # regenerate the browser icon set from @delacour/brand
bun run gen-theme    # regenerate house.css + house-meta.ts from the house preset
bun run screenshots  # recapture the pull request screenshot set (needs the site running)
bun run og-assets    # regenerate src/og/heroes.ts and cut src/og/frames/ (needs ffmpeg)
bun run og-cards     # render every page's social card to node_modules/.temp/og, to look at
```

## Directory structure

```
content/docs/native/
├── meta.json              the /docs/native namespace
├── getting-started/       root folder → navbar tab
├── components/            root folder → navbar tab
├── cli/                   root folder → navbar tab
└── releases/              root folder → navbar tab; *.md generated — see "Release notes"
content/docs/charts/       the /docs/charts namespace — one root folder, one navbar tab

src/
├── components/mdx.tsx     the MDX component registry
├── components/delacour-icon.tsx  the brand mark, inline
├── components/install.tsx <ComponentInstall>, <InstallTabs>, <LibraryInstall>, componentSourceUrl
├── components/docs-toolbar.tsx  copy / Open / Open Source / scan, under each title
├── components/agent-prompt.tsx  <AgentPrompt> — the copyable setup prompt
├── components/playground/    the QR trigger and the install buttons
├── registry/install.ts    here, **generated** — see "The install block is derived"
├── lib/source.ts          defineDocs + loader, baseUrl "/docs"
├── lib/shared.ts          appName, docsRoute, gitConfig, markdown URL encode/decode
├── lib/seo.ts             PRODUCTS, docsHead() (title, canonical, .md alternate, TechArticle + BreadcrumbList JSON-LD), pageHead(), homeHead()
├── lib/sitemap.ts         MARKETING_PATHS, sitemapXml()
├── lib/structured-data.ts ORGANIZATION (root JSON-LD), PUBLISHER, componentsItemList(), LLMS_PREAMBLE
├── lib/security-headers.ts  HSTS, nosniff, frame, referrer and permissions headers, added in start.ts
├── lib/components.ts      COMPONENTS, PLAYGROUND_SLUGS — every component, once
├── lib/number-words.ts    numberToWords — 0–99 as English, for <ComponentCount />
├── lib/remark-component-count.ts  the remark plugin that spells <ComponentCount /> — wired in source.config.ts
├── lib/comparison.ts      the HeroUI comparison, as sourced data — see "/compare/heroui is data"
├── lib/compare/           the two-way comparisons and the /compare hub — see "/compare and the two-way pages"
├── lib/faq.ts             the landing FAQ and its FAQPage JSON-LD
├── lib/privacy.ts         the privacy policy, as data — see "/privacy is held to the code"
├── lib/analytics/         PostHog, Google Analytics and consent — see "Analytics"
├── lib/native-app.ts      the playground app, and the two association bodies
├── lib/layout.shared.tsx  baseOptions() — navbar title, links, GitHub URL; homeOptions() — the same with three links
├── lib/theme-preset.ts    /theme's URL contract — decode, the axis options, the summary
├── lib/google-fonts.ts    the two Google Fonts requests the Font axis needs
├── routes/
│   ├── __root.tsx         RootProvider + <html>
│   ├── index.tsx          the landing page
│   ├── compare/heroui.tsx /compare/heroui — renders lib/comparison.ts
│   ├── compare/index.tsx  /compare — the hub
│   ├── compare/$slug.tsx  /compare/<slug> — renders lib/compare/<slug>.ts
│   ├── privacy.tsx        /privacy — renders lib/privacy.ts
│   ├── docs/index.tsx     /docs → /docs/native/getting-started
│   ├── docs/$.tsx         the docs catch-all
│   ├── docs/{$}[.]md.ts   <page>.md — see "The .md routes 404 in dev"
│   ├── theme.tsx          /theme — the customizer, and the CSS it produces
│   ├── playground/components/{$}.tsx  the deep link's web fallback
│   ├── [.]well-known/     apple-app-site-association, assetlinks.json
│   ├── api/search.ts
│   ├── api/components.ts  every component as a schema.org ItemList, for AI systems
│   ├── skills/$.ts        the agent skill, as files — see "The skill is served, not copied"
│   └── llms[.]txt.ts, llms-full[.]txt.ts, robots[.]txt.ts, sitemap[.]xml.ts
├── start.ts               crawler block + preset rate limit + br/gzip + csrf + Accept: text/markdown negotiation
├── server/otel.ts         Nitro middleware — one OpenTelemetry SERVER span per request
├── server/trace.ts        traceRequest(), adapts withServerSpan to the middleware — see "Tracing"
└── styles/app.css         Tailwind + Fumadocs preset + the react-native-ui palette

source.config.ts           global mdxOptions — remarkComponentCount, merged into Fumadocs' defaults
scripts/generate-icons.ts  the browser icon set — see "Branding"
public/favicon.*           generated
public/icon-*.png          generated
public/apple-touch-icon.png generated
public/site.webmanifest    hand-written
```

## Branding

The mark comes from [`@delacour/brand`](../../packages/brand/AGENTS.md) — the same master art
`apps/playground` rasterises into launcher icons. Nothing here re-draws it from its own numbers.

| Surface | File | Treatment |
| --- | --- | --- |
| Tab icon | `public/favicon.svg`, `public/favicon.ico` | rounded |
| Install prompt | `public/icon-192.png`, `public/icon-512.png` | rounded, `purpose: "any"` |
| Android launcher | `public/icon-maskable-512.png` | full-bleed card, glyph inset to the safe zone |
| iOS home screen | `public/apple-touch-icon.png` | **full bleed, square corners** |
| Nav bar, hero | `src/components/delacour-icon.tsx` | rounded, inline SVG |

Regenerate the files with `bun run icons` and commit them. It uses `@resvg/resvg-js`, so unlike
`bun run previews` it needs no simulator and no system libraries — but `build` still does not run
it, so a change to the art that is not regenerated ships the old icons.

**Who rounds the corners is the whole design.** iOS and Android mask an icon themselves; rounding
`apple-touch-icon.png` or the maskable icon first ships one rounded twice, with pale corners
inside the system's own mask. A favicon is masked by nobody, so its radius has to be in the art.
`DELACOUR_CORNER_RATIO` in `packages/brand` is that radius, and `delacourIconSvg({ corner })` is
how both the generator and `delacour-icon.tsx` apply it.

`delacour-icon.tsx` draws the mark inline rather than pointing an `<img>` at `/favicon.svg`, so
the logo in the nav bar cannot disagree with the favicon: both resolve to the same constants, and
`packages/brand`'s test is what pins those to the art.

### Head tags

`src/routes/__root.tsx` carries the icon links, the manifest link, the `theme-color` pair and the
Open Graph / Twitter tags. Two things there are deliberate:

- **`theme-color` is the page's background, not the icon's card** — the two `--color-fd-background`
  values as hex, read from the generated `src/lib/house-meta.ts` so they cannot drift from
  `house.css`, behind a `prefers-color-scheme` media attribute. The manifest's `theme_color` and
  `background_color` are the dark value of the same pair, because an installed app's splash is
  the page the app opens on.
- **Dark is the default theme.** `RootProvider` is given `theme={{ defaultTheme: "dark" }}`; light
  is a real theme behind the toggle and a visitor's choice persists.
- **The direction contract is in the body.** `__root.tsx` renders an inert `<template>` holding the
  contract this redesign was built to, as an HTML comment, so `grep 4a705b78 .output` finds it.
- **The social card is a rendered 1200×630 PNG.** `og:image` and `twitter:image` point at
  `docsImageRoute` (`/og/docs`), a server handler in `src/routes/og/docs.ts` that rasterises
  `src/og/card.ts`'s SVG with `@resvg/resvg-js`. The card is set the way the site is: the house dark
  page, JetBrains Mono throughout (600 for the title, 400 for the rest), in two columns. The left
  is the words — the mark from `@delacour/brand` and the tracked wordmark over a hairline, the page
  title, one line, and the docs URL. The right is the proof, standing the card's full height and
  cropped by its bottom edge. The mark is the only amber on it.
  A docs page adds `?title=` from its own `head()`.
  resvg reads fonts from paths only, so the two TTFs (JetBrains Mono 400 and 600) are committed
  under `src/og/` (OFL, the same files the playground embeds), imported `?inline` and written to the temp
  directory once per process — the built server has no `node_modules/@expo-google-fonts` beside
  it. `@resvg/resvg-js` is therefore a runtime dependency, and Nitro traces its native binary into
  `.output`; the builder's OS and architecture have to match the runtime's, which in the Docker image
  (Debian build and runtime stages) they do.
- **Each engine is its own product in every head tag.** `@delacour/react-native-charts` and
  `@delacour/react-native-bottom-sheet` carry no Tailwind, no Uniwind and no tokens, so a link to
  `/docs/charts/*` or `/docs/bottom-sheet/*` must not preview as the library's "painted from your
  shadcn web app". `src/lib/seo.ts` holds `PRODUCTS` — name, headline, description and card copy
  for `ui`, `charts` and `bottom-sheet` — and `docsHead()` builds each docs page's `<title>`,
  description, `og:*`, `twitter:*` and `rel="canonical"` from its slugs, overriding the root's
  site-wide set (TanStack dedupes `head.meta` by `name` / `property`, deepest route wins).
  `isDocsProduct()` is the one place a product name is checked.
- **A docs page's card is its own.** `docsHead()` points `og:image` at `/og/docs?page=<slugs>` and
  the route looks the rest up, so a card exists only for a page that does; bare, the route is the
  library's default. `src/og/page.ts` decides what a page gets, and it is pure, so
  `scripts/og-cards.ts` renders exactly what the server serves:
  - **The capture is the page's hero** — the first `<Preview id>` in its MDX. A page with none
    (the CLI, getting started, `provider`) stands on its product's, `PRODUCT_HERO`.
  - **The line is the page's description** when it has a hero, and the product's line when it has
    not. An engine's landing page is the product's card whole.
  - **A `stage` hero** is its dark poster, set on the phone's glass at its own proportions. **A
    `device` hero** fills the bezel `DeviceBezel` draws, anchored `top` or `bottom`: a sheet or a
    toast sits at the foot of the screen, so its phone stands on the card's bottom edge and runs
    off the top.

  **A device hero's poster is the wrong picture, and it has to stay that way.** Every device clip
  opens on the closed state — a screen with one "Open" button — and its poster is that first
  frame on purpose: `extractPoster` in the playground takes it from the clip so the docs page does
  not flick when playback starts. So `MOMENTS` in `page.ts` names, per clip, how far in the frame
  worth a card is, and `bun run og-assets` cuts it from the committed dark clip into
  `src/og/frames/<id>.png`. The frames are committed: Railway has no `ffmpeg`. A new device hero
  is a new row in `MOMENTS`.

  `og-assets` also writes `src/og/heroes.ts` — the page → hero map, since the server has no
  `content/` to read, and one lazy `?inline` import per capture, so a card bundles its own image and
  the route does not carry all seventy. **Run it after `bun run previews` recaptures a device hero,
  and after a page's first `<Preview>` changes.** `src/og/page.test.ts` fails by name until you do:
  it re-reads the MDX, and compares each frame's recorded `cut` hash with the manifest's
  `sourceHash`.

  `?title=` and `?product=` still answer, for links shared before the card was a page's own. With
  no capture passed, `ogCardSvg` falls back to `MOTIFS` — a drawn line chart, a drawn sheet — which
  nothing served reaches now.
  Title and line are wrapped by character count (the face
  is monospaced, so a measure is a count), balanced, and ellipsised past three lines and two. A charts page gets `og:site_name` "Delacour
  Charts"; a bottom-sheet page the same with its own name and
  `/docs/bottom-sheet` in the footer. `seo.test.ts` fails if an engine page's tags mention
  Tailwind, Uniwind or shadcn. A fourth product is an entry in `PRODUCTS`, a capture in `PRODUCT_HERO`, a motif in `MOTIFS`, a
  row in `content.test.ts`'s product table and a folder under `content/docs/`.
- **The 404 is ours.** `src/components/not-found.tsx` replaces Fumadocs' default: the mark, the
  heading face, and controls to the docs and the component index, under the same frosted header.

`siteUrl` in `src/lib/shared.ts` makes the `og:` URLs absolute, which every scraper requires.
Staging serves production's origin in those tags; threading a per-environment origin through SSR
buys nothing for a docs site.

## The landing page

`src/routes/index.tsx` is a marketing page in the shape of shadcn/ui's and HeroUI's: a hero with a
`device` capture in the shared `DeviceBezel`, a showcase grid of captured demos, the design-token
pitch, principles, install, and the grouped component index. Three things there are derived rather
than written:

- **The showcase tiles are `PreviewId`s** from `src/previews/manifest.ts`, drawn with `ThemedPreview`
  so they follow the theme like every docs preview. A tile naming a demo that no longer exists is a
  type error; one naming a slug missing from `COMPONENTS` throws at render.
- **The component index reads `COMPONENTS`** and `COMPONENT_GROUPS`, so a new component appears
  by existing.
- **The TestFlight line reads `NATIVE_APP.IOS_TESTFLIGHT_URL`** through `isInstallable`, the same
  gate the QR popover uses, and renders nothing while the link is a placeholder.
- **The showcase and component-index counts read `COMPONENTS.length`.** The showcase blurb used to
  say *Nineteen components* and was wrong by the time anyone noticed; a number on this site is
  derived or it is a bug waiting. The same rule holds in MDX: `components/index.mdx` opens with
  `<ComponentCount />`, which a remark plugin spells from `COMPONENTS.length` — see
  [A component page](#a-component-page).

The token section's code samples are hand-written illustrations of `delacour theme`'s input and
output, not its real output — keep them to a handful of tokens.

## `/compare/heroui` is data, not prose

`src/routes/compare/heroui.tsx` renders `src/lib/comparison.ts` and writes down nothing about HeroUI
itself. It is a **marketing route rather than a docs page** because it is not documentation: it does
not tell a reader how to do anything, and a comparison against a named competitor sitting in the
Getting Started sidebar would be the site's own voice arguing in the middle of its instructions. It
is linked from the landing page's `Footer` rather than from `baseOptions().links` — the navbar is
the docs' tab strip.

**The home header is the docs header minus two links.** `homeOptions()` keeps Docs, Components and
Theme and drops Charts and Bottom Sheet, which the landing page's `Footer` links instead; the
lockup is the mark and the name, with no component counter beside it. Five links, a counter,
search, the theme switch and GitHub read as clutter on a marketing page. The docs header keeps all
five, because there they are how a reader moves between namespaces. `layout.shared.test.ts` holds
both lists.

**The last section is one-sided, and that is the point.** It used to be a three-way *which one you
should use*, with a card telling the reader to buy HeroUI Pro — a fair scoreboard and a bad closing
argument, because a page spends its last section making its case rather than handing the reader back
to the competitor. The concession did not move: **Where HeroUI is ahead** is still a table with the
crosses in our own column, one section up, and `comparison.test.ts` will not let it be tidied away.
Being honest there is what buys the right to close on the case. `COMPARE_COPY.verdict.otherwise` is
the one line still pointing away, because *almost always* is not *always*.

**It is drawn in the house world, through the landing page's own parts** — `Reveal`,
`SectionHeading`, `Eyebrow`, the pills, `Footer` — and it takes `DESIGN.md`'s rules rather than
inventing a second look for a second marketing page. Two of those rules decided how it reads: a
section separates with the vertical rhythm rather than a rule or a tinted band, and **the house is
greyscale**, so sixty-nine ticks and crosses are ink and hairline. A coloured tick in every other row
is the wash the Greyscale Rule exists to prevent. Its prose lives in
`COMPARE_COPY`, beside the rows and the sources that back it, for the reason the landing page's
lives in `copy.ts`.

Five things about it are load-bearing:

- **Every claim is a row in `comparison.ts`, with a source.** `SOURCES` carries the HeroUI page each
  fact was read from, and the page prints the list. A claim written into JSX is a claim nobody can
  audit, and this is the one page here that describes somebody else's product.
- **No prices.** HeroUI publishes tier names and a licence model but not the amounts. A number this
  repository guessed would be the one thing on the page a reader could not check.
- **`comparison.test.ts` holds the concessions.** It fails if Delacour wins every row, if no row is
  a clean win for HeroUI, or if any section is a sweep — a comparison table with one column ticking
  everything is a table nobody believes, and that is the state the file drifts into one
  well-meaning edit at a time. It also fails a mark with no note beside it.
- **The two code samples live in `comparison.ts`, and their line length is a layout constraint.**
  Each renders into half of the page container, and a `<pre>` wider than that scrolls inside
  itself rather than wrapping — so an over-long line is clipped mid-sentence on an ordinary
  desktop with nothing visibly wrong, which is what shipped first time on the one section that
  carries the argument. `MAX_SAMPLE_LINE` is the limit and `comparison.test.ts` pins it; break a
  statement across lines rather than letting one run.
- **Every section is `PAGE_SECTION`, like every other page here.** See
  [One container, every page](#one-container-every-page) — including why the `w-full min-w-0` in
  it is load-bearing.

## `/compare` and the two-way pages

`/compare` (`routes/compare/index.tsx`) is the hub the footer's **Compare** link opens: one card per
`HUB_ENTRIES` row in `src/lib/compare/index.ts`. `/compare/$slug` renders a two-column table, Delacour
UI against one library, from `src/lib/compare/<slug>.ts` — `react-native-reusables` and `bna-ui` today.
`/compare/heroui` keeps its own three-column page and wins over `$slug` as a static route. An unknown
slug is a 404.

The rules are `/compare/heroui`'s, held by `src/lib/compare/compare.test.ts`: every answer carries a
note, Delacour loses at least two rows, no section is a sweep either way, the page prints at least two
`https://` sources and the date they were read (`checked`), no prices, and every page is in the
sitemap's `MARKETING_PATHS`. **A row says only what a source says.** React Native Reusables' site
renders client-side, so its rows cite the MDX in its repository. A new comparison is a file in
`src/lib/compare/`, an entry in `COMPARISONS`, and a path in `MARKETING_PATHS`.

**How a reader arrives:** the hero's **How it compares →** arrow link beside GitHub, the FAQ's closing
line, the footer's **Compare**, the Quick start's **Next** cards, and a sentence at the top of Design
Principles. Deliberately not the navbar or the sidebar — the docs' own voice stays out of the argument.

`TwoWayTable` and `Mark` (`src/components/compare/`) draw the same hairlines and marks the HeroUI page
does, which is why `Mark` moved out of `heroui.tsx`.

## The landing FAQ is its own JSON-LD

`src/lib/faq.ts` holds `FAQ`, which `components/landing/faq.tsx` renders as `<details>` above the
footer and `faqJsonLd()` marks up as `FAQPage` in `homeHead()`. One list, because Google only honours
FAQ markup that matches the visible page. Answers are plain text — they are quoted verbatim by search
results and AI systems — and `faq.test.ts` holds that and holds the questions to the queries the page
is for (shadcn, Expo, NativeWind, agents). Change an answer when the fact under it changes.

## `/privacy` is held to the code

`src/routes/privacy.tsx` renders `src/lib/privacy.ts` and writes down nothing itself — the same split
as `/compare/heroui`, for a sharper reason: every sentence in a privacy policy is a claim about code
somewhere else, and that code moves in pull requests about other things. It is the page both store
listings name, and the playground's home screen links to it.

`privacy.test.ts` is what makes the claims checkable rather than merely written down:

- **A disclosure that names a package must name an installed one.** Each `Disclosure` with a
  `source` is checked against that app's `package.json`.
- **An installed package that phones home must be disclosed.** `PHONES_HOME` lists the analytics,
  crash-reporting, attribution and push SDKs a reviewer would expect a policy to name, plus Expo's
  own services; any of them in `apps/playground` or `apps/web` without a matching `source` fails by
  name — `playground:expo-updates`, say.
- **The launch ping's fields are read out of `expo-insights`' Swift**, and **EAS Observe's are read
  out of `expo-observe`'s `OpenTelemetry.swift` and `expo-app-metrics`' `MetricParamsBuilder.swift`**
  — every attribute key and every device or network reading, each mapped to the words the policy
  uses for it. A future version that sends one more field fails by that field's name before a
  binary carrying it reaches a store.
- **The CLI's telemetry is held to the CLI.** The host is read out of `packages/cli/src/telemetry/client.ts`
  (`TELEMETRY_HOST`) and the policy must name it beside "discards your IP address"; every property a
  `command` event can carry comes from `PROPERTY_DISCLOSURE` in `telemetry/properties.ts`, a `Record`
  over the event's keys, and each phrase must appear in the disclosure; each switch the CLI docs page
  documents must be in the policy; the policy links `TELEMETRY_DOCS_URL`'s anchor. Add a property to
  the CLI and this fails by phrase until the policy says so.
- **Google Fonts and the CLI's `raw.githubusercontent.com` are named** because the files that load
  them still do.
- **The analytics are named from the code that loads them.** GA is a script tag, not a package, so
  the `PHONES_HOME` check cannot see it: the test reads `consent.ts` for `googletagmanager.com`,
  `search-dialog.tsx` for the search event and `server.ts` for `agent-fetch`, and holds the policy
  to each. `posthog-js` *is* a package, so `PHONES_HOME` catches it; its host is an env var, so the
  test holds the policy to naming the proxy, `i.delacour.co.nz`, directly.

Change `PRIVACY.updated` with anything a reader would care about. The page links to the file's
history on GitHub, which is the changelog, so there is no second one to keep.

It is a document, so it is drawn quieter than the landing page: no `Reveal`, a title step for each
heading, prose on the reading measure and the disclosure tables across the container. Each table row
is a `<dl>` rather than a `<tr>` — a table whose rows become grids at phone width loses its
semantics in Safari — so every width reads "What: …, Goes to: …, Why: …". Headings carry
`scroll-mt-24` themselves, because the anchor is the `<h2>` and the floating nav would otherwise
cover it.

The data-protection answers in the two store consoles, and the playground's
`ios.privacyManifests`, have to say the same thing; see `apps/playground/AGENTS.md`, under Insights.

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

## The layout is `notebook`, not `docs`

`src/routes/docs/$.tsx` imports `DocsLayout` from **`fumadocs-ui/layouts/notebook`** and passes
`tabMode="navbar"`. That is the only layout with a `navbar` tab mode — it lifts the root-folder
tabs out of the sidebar and into the top bar, which is the shape this site wants.

The page slots must come from the **matching** package: `fumadocs-ui/layouts/notebook/page`, not
`.../layouts/docs/page`. Mixing them throws at render time with
*"Please use `<DocsPage />` under `<DocsLayout />`"*.

The docs chrome is Fumadocs' structure untouched, restyled three ways and no further: the
`--color-fd-*` palette from `house.css`; the rules at the end of `app.css` scoped to Fumadocs' own
ids (`#nd-notebook-layout`, `#nd-sidebar`, `#nd-home-layout #nd-nav` — the floating pill on the
home layout); and two components of ours, `src/components/docs-toolbar.tsx` under the title and the
`DeviceBezel` / `bg-capture` frames in `preview.tsx`. `bg-capture` is the background every capture
was photographed on — the house page, since `bun run previews` forces `HOUSE_CONFIG` — generated
into `house.css` under its own name so a frame always meets its image with no seam.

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
`defineDocs` call in `src/lib/source.ts` would replace them. `number-words.ts` stops at 99 and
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

A component with no captured preview (`bottom-sheet`, `provider`) opens at `## Installation` rather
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

## Analytics

Two providers, PostHog and Google Analytics, each optional and off unless its env vars are set at
**build** time — they are `VITE_*`, so Vite inlines them into the client and server bundles alike.
Dev and CI set none and render no analytics at all. (Umami was removed; PostHog replaced it.)

Railway builds `apps/web/Dockerfile`, which sees a service variable only when it is an `ARG` —
so every `VITE_*` below is declared there, and a new one needs its `ARG` too or it inlines as
`undefined`. `turbo build` runs under turbo 2's strict env mode, which strips every variable a task
does not list, so `turbo.jsonc` also lists `VITE_*` on `build`. `config.test.ts` holds `turbo.jsonc`
to it.

| Var | Production | Staging | Turns on |
| --- | --- | --- | --- |
| `VITE_POSTHOG_TOKEN` | the shared prod `phc_…` | the shared staging `phc_…` | PostHog, with the host below |
| `VITE_POSTHOG_HOST` | `https://i.delacour.co.nz` | `https://i.delacour.co.nz` | — |
| `VITE_GA_ID` | `G-2REDJ2XPJZ` | unset | GA4, loaded as `gtag.js` behind the consent banner |

Railway injects the PostHog token and host; the token comes from Railway shared variables, so it is
the same project as every other Delacour site. Events are told apart by the `site: "ui"` property
(`SUPER_PROPERTIES` in `posthog.ts`, registered right after `init`; server events add
`surface: "server"`, the browser's is `"web"`). Filter on `site` in PostHog.

None is a secret — each ends up in the page's JavaScript or HTML — but the tokens live in Railway,
not here. `src/lib/analytics/config.ts` validates each and returns `off` for anything malformed
rather than throwing: a token must match `/^phc_[A-Za-z0-9]+$/` (a `phx_` personal key, which *is*
a secret, is refused), the host must be an https origin, and the GA id is interpolated into an
inline script, so its check is a security check as well as a convenience.

| Piece | Where |
| --- | --- |
| Env → `{ ga, posthog }`, the counted hosts | `src/lib/analytics/config.ts` |
| The event union, link classifier | `src/lib/analytics/events.ts` |
| `track()`, the delegated click listener | `src/lib/analytics/track.ts` |
| PostHog init options, lazy load, consent replay | `src/lib/analytics/posthog.ts`, started from `RootComponent` |
| Consent Mode bootstrap, `gtag.js` loader, stored choice | `src/lib/analytics/consent.ts` |
| Server `agent-fetch` events | `src/lib/analytics/server.ts`, called from `analyticsMiddleware` in `src/start.ts` |
| The GA tag | `AnalyticsTags` in `src/routes/__root.tsx` |
| The banner | `src/components/consent-banner.tsx`; reopened by the footer's Cookie settings |
| Search queries | `src/components/search-dialog.tsx` |

What is load-bearing:

- **One banner, one stored answer, two providers.** `CONSENT_KEY` in `localStorage` is the answer;
  `writeConsent` passes it to both. PostHog keeps its own copy too, and `consentReplay` brings that
  into line on load whenever the two disagree — only then, because `opt_in_capturing` sends an
  `$opt_in` event.
- **PostHog is cookieless until Accept.** `cookieless_mode: "on_reject"` *alone* captures nothing
  while the banner is unanswered (read `ConsentManager.isOptedOut` in posthog-js: pending counts as
  opted out). `opt_out_capturing_by_default: true` makes an unanswered visitor count as rejected, and
  a rejected one is captured cookieless — nothing in cookies or storage, users counted by PostHog's
  daily-salted server hash. Accept calls `opt_in_capturing()` and PostHog writes its `ph_*` cookie
  and local storage; Decline calls `opt_out_capturing()`, which deletes them and goes back to
  cookieless. That is what the banner means by "Visits are counted without cookies either way".
  **The PostHog project must have "Cookieless server hash mode" on** (Project settings → Web
  analytics), or every cookieless event is dropped at ingestion.
- **Everything the policy does not describe is off in code.** Autocapture, rage and dead clicks,
  heatmaps, exceptions, web vitals, session replay and surveys are all off in `posthogOptions`, and
  `advanced_disable_flags` plus `disable_external_dependency_loading` stop the SDK fetching remote
  config or extra scripts — so a switch flipped in the PostHog UI cannot reach a visitor without a
  code change and a policy change. `track()` is the only way a click reaches PostHog, so nothing is
  counted twice. Page views are `capture_pageview: "history_change"`, which follows the router.
- **An automated browser is never counted.** `startPosthog` returns early when
  `navigator.webdriver` is true (`isAutomatedBrowser`). WebDriver, Playwright and Puppeteer set it,
  and the SDK's own bot list reads only the user agent, which a scraper fakes. A fleet that hides the
  flag gets through anyway, so the PostHog project also carries custom bot rules for the
  `/theme?preset=` crawler, and its *Filter out internal and test users* default drops anything
  classified as a bot. The rules are documented in the monorepo's `packages/analytics/AGENTS.md`.
- **PostHog goes through the managed reverse proxy, `i.delacour.co.nz`.** It is a CNAME to PostHog,
  set up in PostHog's UI and added in Cloudflare as **DNS-only** (grey cloud), as PostHog's
  managed-proxy setup requires. One proxy serves both projects; the token picks
  the project. `ui_host` is fixed at `https://us.posthog.com` for the toolbar's links. Nothing in the
  browser talks to `*.posthog.com`.
- **The SDK is lazy.** `startPosthog` imports `posthog-js` only when PostHog is on *and* the page is
  on a counted host (`isCountedHost`: production and staging), so a build without the vars, or a
  production build on `localhost`, never requests it.
- **Agents are counted on the server.** `/llms.txt`, `/llms-full.txt`, every `.md` twin and every
  `/skills/*` file are read by programs that run no JavaScript. `analyticsMiddleware` posts one
  `agent-fetch` event per read to `${host}/i/v0/e/`, fire-and-forget, never awaited. The caller's user
  agent rides in the `agent` property and the `distinct_id` (`agent:<ua>`), not the header, which is
  `SERVER_USER_AGENT` — `server.test.ts` holds it to passing `isbot`. No IP is forwarded, and
  `$geoip_disable` stops PostHog locating the server's own. Same counted-host rule as the browser.
- **GA runs in Consent Mode's *basic* mode: `gtag.js` is not requested until Accept.** `gaBootstrap`
  queues the all-denied defaults and `config`, and calls `loadGa()` only inside the stored-grant
  branch; the banner's Accept calls it otherwise. Before that Google receives nothing — not even
  the cookieless pings *advanced* mode sends — which is what the privacy policy promises and what
  `consent.test.ts` pins. Only `analytics_storage` is ever granted; the site has no adverts.
  GTM was the first plan and was dropped: it would only ever have carried this one tag.
- **`track()` sends every event to both.** GA through `gtag('event')`, which only queues before
  consent; PostHog through `capture`, cookieless or not.
- **One delegated click listener, not a DOM scan.** Tagging links on `DOMContentLoaded` misses
  everything an SPA renders after its first navigation. The listener on `document` sees every
  outbound link, every download (by `isFileHref`'s rule) and every Fumadocs code-block copy (found
  by its `aria-label`, which is why a translated UI would break it).
- **Search is Fumadocs' dialog rebuilt from its own parts.** The default dialog keeps the query in
  internal state, and passing `onSearchChange` replaces its setter rather than observing it. One
  `search` event per query the reader settles on (800 ms), carrying the text and the page count —
  the privacy policy says so, and its test reads this file.

Verify against a production build with the vars set. With them unset,
`curl -s localhost:3000 | grep -c gtag` must print `0` and no page may request the `posthog-js`
chunk. PostHog drops everything from an automated browser (`navigator.webdriver`), so check its
requests by hand, in a real browser, on staging: they go to `i.delacour.co.nz` and nothing to
`*.posthog.com`.

## The skill is served, not copied

`src/routes/skills/$.ts` serves `@delacour/skills` at `/skills/<name>/<file>` as `text/markdown`.
`delacour skills` writes the same bytes into a project; both read the one package, so neither can be
the stale one. Its `AGENTS.md` is where the reasoning lives.

A route handler rather than files in `public/`, for the reason the `.well-known` pair are — Nitro
types a static response from its extension, and an agent should get `text/markdown` rather than the
`text/plain` a `.md` file is served as. It is a **dynamic** route with a dotted last segment, so it
404s under `bun run dev` — see [The `.md` routes 404 in
dev](#the-md-routes-404-in-dev). Verify it against a production build. Link to it with a plain `<a>`; `isFileHref` already makes
MDX do that (see [A link to `/llms.txt` has to be a plain anchor](#a-link-to-llmstxt-has-to-be-a-plain-anchor)).

**It returns a plain `404` `Response`, not `notFound()`.** Thrown from a server handler on a route
with no component, `notFound()` came back as **`200`** carrying `{"isNotFound":true}` — a body no
client reads as an error.

**SEO and GEO follow TanStack Start's two guides** (`guide/seo`, `guide/geo`): `head()` title,
description, `og:*`, canonical and JSON-LD on every route; an `Organization` on the root; a dynamic
sitemap and robots; `/llms.txt` opening with the convention's H1 and `>` summary (`LLMS_PREAMBLE`)
before Fumadocs' index; and `/api/components`. Two items there are deliberately not done:
prerendering (see [Prerendering is off](#prerendering-is-off)). `FAQPage` is in — see [The landing FAQ](#the-landing-faq-is-its-own-json-ld).

`robots[.]txt.ts` names `/llms.txt` somewhere a crawler already looks, and carries a `Sitemap:` line
for `/sitemap.xml` (`routes/sitemap[.]xml.ts`). The sitemap is built per request from
`source.getPages()` plus `MARKETING_PATHS` in `src/lib/sitemap.ts` — the same source `/llms.txt`
reads, so it is not the hand-written transcription this site keeps deleting. `sitemapXml` throws on
a path with a query: a `/theme?preset=` URL in it would invite the crawl below.

Its one rule is `Disallow: /theme?` — see the builder below for why.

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
plain anchor](#a-link-to-llmstxt-has-to-be-a-plain-anchor).

<!-- Do not reach for AutoTypeTable. -->
`fumadocs-typescript`'s `AutoTypeTable` is **React Server Components only** and cannot run on
TanStack Start. Prop tables are hand-written `<TypeTable>` blocks. Source them from the component's
own `index.ts` — prop types are colocated with their component (`ButtonProps` is in `button.tsx`),
not in `*.types.ts`, which holds only shapes shared by two or more modules in the folder.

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
`background` were the same white, which is why the old transcription substituted `tertiary`; zinc's
`card` is white on a `0.985` page, so a docs card reads as a surface without a special case.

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
through the same `@delacournz` scope and `NPM_TOKEN` as [Tracing](#tracing)'s otel family. Both are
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
  (see [Tracing](#tracing)); without it every CI install fails with a 401.

## `/theme` builds a preset and renders it

`src/routes/theme.tsx` takes a `?preset=` code — typed, pasted, arrived from `apps/playground`'s
Theme screen, or produced by clicking a swatch on the page itself — decodes it with
`@delacour/design-system`, and renders the result twice: the native `theme.css` — the exact shape
`delacour init` ships, so a reader pastes it over their file and runs nothing — in the first tab,
and shadcn's `globals.css` for a sibling web app in the second. The copy button copies the first.
`emit.test.ts` in `packages/design-system` pins the default preset's native output to the shipped
`theme.css` declaration for declaration, which is what makes the first tab a promise rather than an
approximation. Above the file, `theme-builder.tsx` offers the same seven axes the playground does.

Four things about it are load-bearing, and the fourth is what keeps the other three true:

- **It is the only route here that reads a search param**, and its `validateSearch` **never
  throws**. A throw becomes a `SearchParamError` and the router renders an error boundary — so a
  code that lost its last character to a chat client's link detection would show a stack trace
  instead of a theme. The validator only asks "is there a non-empty string called `preset`";
  whether it decodes is `src/lib/theme-preset.ts`'s business, and `resolvePreset` answers with a
  usable config in every branch, including the invalid one.
- **It renders on the server.** Decode, resolve and emit are pure and synchronous, so there is no
  loader and no server function, and the CSS is in the first paint — which is what makes the link
  worth pasting into a chat and what keeps the page useful with JavaScript off. If anyone ever
  moves that work into a `useEffect` the page will still *look* right; `curl … | grep oklch` is
  what catches it.
- **One file carries both modes** in either tab — `@variant light` / `@variant dark` in
  `theme.css`, `:root` / `.dark` in `globals.css`. So there is deliberately no light/dark tab over
  the code block — it would be a lie about what the file is; the two tabs are two *files*, not two
  modes. The specimens and the preview panel *do* follow the page's theme, and they do it with
  `dark:hidden` / `hidden dark:inline` for the same reason `preview.tsx` does.
- **The builder holds no state.** Every option is a `<Link>` back to this route carrying the code
  for the configuration it would produce — `axisOptions` in `src/lib/theme-preset.ts` builds them,
  and `withAxis` in `@delacour/design-system/config` is what re-homes Theme and Chart Color when
  Base Color moves. So the page has exactly one input whatever the reader did, which is precisely
  why the emit stays on the server, the controls survive with scripting off, and every
  intermediate state is a URL. A `useState` customizer here would quietly cost all three.
  Every one of those links — options, presets, Reset — passes `resetScroll={false}`: the router
  scrolls to the top on each navigation, and a same-page edit should leave the reader where they
  clicked.
  The option tiles also carry `rel="nofollow"`, and `robots.txt` disallows `/theme?`: every tile
  is a fresh code one axis away, so to a crawler the page is an infinite graph. Googlebot,
  GoogleOther and GPTBot walked it at ~40 requests a second, and on 2026-09-23 that crawl was ~99%
  of the service's Railway egress. Keep both whenever a control here gains a new URL.

### The pieces

| File | What it is |
| --- | --- |
| `src/lib/theme-preset.ts` | `resolvePreset`, `axisOptions`, `themeSummary`, `presetNativeCss` / `presetCss` — the URL contract, testable with no renderer |
| `src/lib/google-fonts.ts` | the site sheet every page loads, and the two the Font axis adds |
| `src/components/presets-row.tsx` | the Presets row — `PRESETS` from `theme-preset.ts`: the design system's `PRESET_SHORTCUTS` (house first, library default second) plus two curated codes pinned as literals in the test |
| `src/components/theme-builder.tsx` | the seven axes, as grids of links |
| `src/components/theme-specimens.tsx` | what an axis looks like, shared by the tiles and the summary |
| `src/components/theme-preview.tsx` | the mock interface the tokens are painted onto |
| `src/lib/theme-contrast.ts` | `themeContrast` — `auditContrast(resolveTokens(config))` as a sorted, labelled view model |
| `src/components/theme-contrast-panel.tsx` | the contrast notice under the preview: failing pairs, or an all-clear |
| `src/components/theme-css.tsx` | the summary, the two code blocks in their tabs, and the copy button |

**The contrast panel** (`theme-contrast-panel.tsx`, under the preview) runs `@delacour/design-system/contrast-audit`
over the same resolved tokens the CSS is emitted from and lists each pair below WCAG 2.2 AA — mode,
`--foreground` on `--background`, ratio against minimum, text or non-text — or says all pairs clear. It is
server-rendered, advisory (it never blocks copying), and the default and house themes show the all-clear
by contract; most other base × accent combinations do not. The logic is `src/lib/theme-contrast.ts`.

The specimens are one file because the tiles and the summary draw the same things, and a swatch on
a tile that disagreed with the swatch on the row it sets would be wrong in exactly the place
someone is comparing the two. Every one of them resolves a whole `DesignSystemConfig` rather than
an option's own values — a base colour's `primary` is not what `primary` becomes once an accent is
spread over it.

`theme-preview.tsx` is **not** a live component preview and does not cross the line drawn in
[Previews are captured media](#previews-are-captured-media-not-live-components): nothing imports
`@delacour/react-native-ui`, and it is `div`s wearing resolved values. It exists because the Style
axis writes heights, corners and type scale, none of which a colour swatch can show.

### The Font axis loads webfonts, in two requests, in this order

`src/lib/google-fonts.ts` asks `fonts.googleapis.com` for all twenty-six families subsetted to
`text=Ag` — the two glyphs a tile draws, about 8 KB of CSS for the lot — and then for the one or
two selected families at full coverage, for the preview panel. The default body font is `system`,
which is not in `FONTS` and so asks for no second sheet at all; its tile is set in the fallback
stack alone, which is the only honest specimen for "whatever the platform uses". Both declare `@font-face` for the
same family names and CSS resolves that **by document order**, so the full faces must come second
or the panel renders its paragraph out of a font containing `A` and `g`. `google-fonts.test.ts`
pins that order, the alphabetical family sort the CSS API requires, and the per-family weight list
(Instrument Serif ships one face, and asking for a weight a family lacks 400s the whole request —
which would silently cost all twenty-six tiles).

Apart from the analytics (see [Analytics](#analytics)), this is the only third-party origin the
site loads from. The `preconnect` pair is there because
the font files come from `fonts.gstatic.com`, which the browser has no other reason to open.

The route **is** in `baseOptions().links`. It was deliberately unlisted while `/theme` with no
preset was the library's own defaults, which every visitor already has; with a builder on it, the
page is worth arriving at with nothing in hand. It stays linked from
`getting-started/theming.mdx` as well.

**The dev server fails on a busy port rather than wandering.** `server.strictPort: true`. Vite's
default is to take the next free port, and on this machine the next port is argent's tool-server —
so a busy 3000 answered the URL a reader was told to open with
`{"error":"Missing or invalid Authorization header"}` from an unrelated product. `localhost`
resolving to both stacks made which one you got a coin flip: argent held IPv4, Vite held IPv6, and
the browser and `curl` disagreed. *Port 3000 is already in use* is the better failure. Pass
`--port` when you want a different one.

**The dev server binds to all interfaces.** `server.host: true` in `vite.config.ts`, because the
playground's Generate CSS button opens this site at whatever host Metro reached the app on — a LAN
address on a device, and on a simulator too whenever Metro was started on the LAN. Vite's default is
`::1`, so every one of those links died at *"Safari can't open the page"* while `localhost:3000`
worked fine from the same machine. Metro is already on the LAN on 8088 for the same reason.

Nothing needed adding to `vite.config.ts` for the workspace dependency — `apps/web` already imports
raw `.ts` from `@delacour/brand` in an SSR'd component, and Vite transpiles a linked workspace
package rather than externalising it. Verified against `bun run build && bun run start`, not `dev`.

## Tracing

Production exports OpenTelemetry traces to Railway through `@delacournz/otel-start`, the shared
package family from `delacournz/delacour-monorepo` (`packages/otel*`). Its `AGENTS.md` is the
reference; warden's docs site consumes it the same way.

| Piece | Where |
| --- | --- |
| SDK boot, before the bundle loads | `@delacournz/otel-start/preload`, `bun --preload`ed by the `start` script |
| The middleware | `src/server/otel.ts`, registered in `vite.config.ts`'s Nitro `handlers` |
| The SERVER span + `http.server.*` metrics | `withServerSpan`, adapted in `src/server/trace.ts` |

- **Installing it needs `NPM_TOKEN`.** The scope is on GitHub Packages, routed by `bunfig.toml`.
  In GitHub Actions it is the job's own token (`packages: read`, on the install step only), which
  works because each `@delacournz/*` package grants this repository read access under **Manage
  Actions access** — a new package needs that grant before CI can install it. Everywhere else it is a
  classic PAT with only `read:packages`, owned by a machine user: Railway has it on `ui-web`; EAS has
  it as a secret env var, because the playground's build installs the whole workspace from the same
  lockfile; locally, export it.
- **The root `overrides` pins `@delacournz/otel` to `0.1.0`.** The published
  `@delacournz/otel-start@0.1.0` depends on `@delacournz/otel@0.0.0`: the monorepo's `bun publish`
  rewrote `workspace:*` from a `bun.lock` that still listed the workspaces at `0.0.0`, and that
  version was never published. Drop the override once a fixed `otel-start` is out, and bump it in
  step with `otel-start` until then.
- **The span is a Nitro middleware**, not TanStack Start's server entry as in the monorepo, so it
  wraps all of `src/start.ts` and the static handler too. `withServerSpan` wants a `fetch`-shaped
  handler; `traceRequest` hands it a stand-in `Response` carrying `event.res.status` when `next()`
  resolves to a plain body, and returns the original body.
- **Nothing is hardcoded.** The core boots only when a sink is configured — Railway's injected
  `OTEL_EXPORTER_OTLP_ENDPOINT`, or `DASH0_OTLP_ENDPOINT` — and never under `NODE_ENV=test`, a
  `build` lifecycle or the vite CLI, so dev, CI and `bun test` are untouched. With Railway alone
  there is no metric reader or log exporter, so nothing reaches its traces-only receiver.
- **The start command must run where `@delacournz/otel-start` resolves.** `--preload` resolves the
  package specifier from the cwd. The Docker image runs the `start` command from `/app`, beside a
  vendored, self-contained bundle of the package in `/app/node_modules` (see `Dockerfile`); locally,
  run it from `apps/web`.

## Gotchas

### The sidebar keeps its own scroll offset

`useSidebarScrollMemory` in `src/lib/sidebar-scroll.ts`, called from `docs/$.tsx`, holds the
desktop sidebar's offset in `sessionStorage` and puts it back after every navigation and reload.
The sidebar used to jump to the top on a click. That reproduced in the maintainer's Chrome but in
no automated browser, so the fix does not depend on which cause it was.

TanStack's scroll restoration finds a scrolled element again by an `nth-child` path from `<html>`
unless the element carries `data-scroll-restoration-id`. Fumadocs gives its sidebar viewport no
way to take one, so anything that shifts that path, remounts the layout or reloads the page loses
the offset. The hook snapshots the offset on `onBeforeNavigate`, stops saving until `onRendered`,
and restores both then and on the next frame. The pause matters because a reset to the top fires a
scroll event, which would otherwise save `0` over the snapshot. If the restored offset hides the
active item, only the viewport scrolls to show it, never the window.

Two selectors in it are Fumadocs' markup, not ours: the viewport is
`#nd-sidebar [data-id$="-viewport"]`, and the first `[data-active="true"]` inside it is the
collapsed tab switcher's hidden link, which is why the active item is picked by `offsetHeight`.
Re-check both after a Fumadocs upgrade.

### The `.md` routes 404 in dev

`/docs/native/components/button.md` returns Nitro's *"Cannot GET"* under `bun run dev` and works
correctly under `bun run build && bun run start`. Vite's dev middleware claims any URL whose last
segment contains a dot before Start's router sees it — this affects every dotted path served by a
**dynamic** route. `/skills/$` is the other one: `/skills/delacour-ui/SKILL.md` 404s in dev for the
same reason and serves correctly in production. `/llms.txt` and `/robots.txt` are unaffected
because their route paths are fully literal.

Do not "fix" this. It is not a code bug, and the same is true of the `Accept: text/markdown`
negotiation in `src/start.ts`, which redirects to a `.md` URL. Verify both against a production
build.

### A link to `/llms.txt` has to be a plain anchor

`/llms.txt`, `/llms-full.txt` and the `.md` twins are route handlers with no component, and the
generator still writes their paths into `routeTree.gen.ts`. Fumadocs' MDX `a` hands every internal
href to the client router, which matches one of those paths, finds nothing to render and falls
through to `defaultNotFoundComponent` — the link shows the 404 page while the same URL typed into
the address bar serves correctly.

`src/components/mdx.tsx` therefore overrides `a` with an `Anchor` that emits a plain `<a>` whenever
`isFileHref` (`src/lib/shared.ts`) matches: an internal href whose last segment carries an
extension, which no docs URL does. Everything else keeps fumadocs' `Link` and its SPA navigation.
A new file route served only by a handler needs no further work; a link to one that *has* no
extension would.

### Nothing is compressed unless this app does it

Nitro's Bun preset writes responses raw, and Railway's edge forwards anything that already carries
`Content-Encoding` as-is (it only compresses responses that arrive uncompressed, caching each
encoding as its own entry). So `vite.config.ts` sets `compressPublicAssets` (static files are served
from `.br`/`.gz` siblings written at build) and `src/start.ts` runs `compressResponse` from
`src/lib/compress.ts` just inside the crawler block (rendered pages, compressed as they stream):
Brotli (`node:zlib`, quality 4, flushed per chunk, works under Bun) when `Accept-Encoding` allows
it by q-value, else gzip, else identity. HEAD is deliberately left uncompressed, so measure with
GET. A new binary content type needs nothing; a new text type the regex there does not match goes
out uncompressed.
`/previews/**` gets a one-day `Cache-Control` from `routeRules` — it is not content-hashed, so it
cannot be `immutable` the way `/assets` is.

### Crawler block, and why the edge is the real fix

`src/lib/crawler-block.ts` holds one typed constant, `BLOCKED_CRAWLERS` — Meta's `57.141.0.0/16`
and `2a03:2880::/32`, Alibaba Cloud's `47.79.192.0/19`, and the `meta-externalagent` /
`meta-externalfetcher` / `meta-webindexer` / `facebookexternalhit` / `FacebookBot` user agents —
and `src/start.ts` runs it as the first request middleware: a match gets a bare `403`
with `Cache-Control: no-store` (so the edge never caches it under the path's key), everything but
`/robots.txt`. `inCidr` takes IPv4 and IPv6; an address never matches a block of the other family.
The client IP is Railway's `X-Real-IP` (set by the edge, documented in Public
Networking specs); `X-Forwarded-For` is never read because a client can prepend to it.

**This only sees requests that reach the process.** Railway's CDN (`--html-caching force`, and the
pages already send `s-maxage`) answers a cached URL at the edge: a `x-cache: HIT` never touches
the app, so this middleware cannot stop a crawler from being served `/theme` from cache. Query
strings are part of the cache key, so `/theme?x=…` always misses and does reach it. The complete
fix is a Railway **edge rule**, evaluated before the cache, and the production service `ui-web`
carries four (service Settings > Edge > Edge Rules, or `updateServiceEdgeRules` on the GraphQL
API): allow `/robots.txt`; block Client IP in `47.79.192.0/19`; block Client IP in `57.141.0.0/16`;
block Header `user-agent` contains any of the five Meta agent names. Edge rules match IPv4 only,
which is why the IPv6 range lives here and not there, and why the user-agent rule exists: Meta's
IPv6 fleet names itself. Keep the constant and the rules in step — a range added to one goes in
the other.

**A crawler with no name gets a rate limit instead.** `src/lib/preset-rate-limit.ts` charges
every `/theme?preset=` load against three budgets from `@delacournz/rate-limit` — the monorepo's
shared limiter package, `packages/rate-limit` in `delacournz/delacour-monorepo` — and refuses with
an uncacheable `429` + `RateLimit-*` + `Retry-After` from the same middleware, just after the block
list. Readers never get near it: the builder's links go to a route with no loader, so clicking
through it never reaches the server, and only a first load, a paste or a reload does. It exists
for the headless fleet that started on 2026-10-16 (Asia/Shanghai timezone, a browser user agent,
outside Meta's range, ignoring `Disallow: /theme?`), which loaded 10–30k fresh `?preset=` URLs an
hour, each one a CDN miss and a full render. It also showed up as ~520k PostHog pageviews, which
PostHog bot rules now filter.

| Budget | Key | Ceiling | Why |
| --- | --- | --- | --- |
| `perAddress` | `preset:<ip>` | 30 in 10 min | far past a reader, far below a crawl |
| `perAddressBurst` | `preset:<ip>` | 5 in 10 s | one address cannot take the whole of `total` |
| `total` | `preset:total` | 10 in 10 s | the one a fleet cannot rotate past |

`total` is charged only once an address is inside its own budgets, so a client being refused cannot
keep spending the window everyone shares.

The per-address count is no defence against a fleet: on 2026-10-25 one rotated 400+ Alibaba Cloud
addresses, each under thirty loads, rendered `?preset=` pages at ~37 a second, and had the service
down for twenty hours (the process stopped answering, Railway's healthcheck killed it, and
`ON_FAILURE` gave up after ten restarts). Ten `?preset=` renders in ten seconds — one a
second, more than readers load — is now the most any number of addresses can extract from the
process in a window; past it, every `?preset=` load is a `429` until the window turns, and the
bare `/theme` is untouched.

**`total`'s window is short because its `max` is also the burst.** It was six hundred in ten minutes,
the same average, until 2026-12-30: a fleet of thousands of residential-looking addresses at ~30
requests a second spent all six hundred within thirty seconds of each window turning, memory spiked
on every turn, and one of those bursts took staging's 512 MB instance to its cap. Each restart then
counted in-process until Redis connected, which granted a fresh six hundred and brought it down
again. Raise the average by all means, but never by lengthening the window.

Once a fleet's range shows up in `railway logs --http`, it belongs in
`BLOCKED_CRAWLERS` and an edge rule as well.

**The counters live in Redis, not the process.** `src/lib/rate-limit.ts` builds the site's one
limiter: over the `rate-limit-redis` service on Railway when `RATE_LIMIT_REDIS_URL` is set (the
monorepo's `.railway/railway.ts` provisions it and wires the variable onto `ui-web` in both
environments — it is **not** the jobs Redis, which runs `noeviction` for BullMQ), and over this
process's memory otherwise (dev, tests, a build). Every key is prefixed `ui-web`, so another
product on the same instance never shares a window. While Redis is unreachable the package counts
in-process and logs `degraded` once, then `recovered` once — a Redis outage is today's posture, not
no limiting and not a 500. The address is `clientAddress`'s: Railway's `X-Real-IP` is the hop, and
when that hop is a Cloudflare address (Cloudflare fronts the host) `CF-Connecting-IP` is the client
behind it — from any other hop that header is ignored, since a client that reaches the origin
directly can write it. `X-Forwarded-For` is never read. A request with no address is not counted,
which is what keeps local dev and the test suite out of it.

Three things about the client are deliberate. ioredis, not Bun's `RedisClient`, because the latter
cannot reach `*.railway.internal`. The package's `RATE_LIMIT_REDIS_OPTIONS` (`family: 0` for
Railway's IPv6-only private DNS, `enableOfflineQueue: false`, a 500 ms command timeout) so a dead
Redis fails into the fallback in milliseconds rather than queueing requests behind a reconnect.
And `connect()` is started when the limiter is built, because with no offline queue a hit sent
before the socket is up fails too — a `degraded` / `recovered` pair on the first request for
nothing. The `error` listener is required: under Bun an unhandled ioredis `error` event ends the
process. The package installs from GitHub Packages the way `@delacournz/otel-start` does — see
[Tracing](#tracing) for `NPM_TOKEN`.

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

`tsc` cannot check this app until `src/routeTree.gen.ts` exists. The file is gitignored, so on a
clean checkout it is absent and **every route fails to typecheck**. `turbo.jsonc` therefore gives
`@delacour/web#typecheck` an edge to `@delacour/web#codegen`.

Do not remove that edge as redundant because the file happens to be on your disk. It is there
because you ran `dev`, `build` or `codegen` at some point, and CI never has.

`codegen` is `scripts/gen-route-tree.ts`, which takes under a second, not a `vite build`, which
took about 25s in CI. TanStack Start's Vite plugin writes the file during `buildStart` by running
`@tanstack/router-generator`'s `Generator` with a footer. That footer is the
`declare module "@tanstack/react-start"` block carrying `Register`, which gives the routes their
types. The bare `Generator` omits it, and every `createFileRoute("/docs/$")` then fails with
*Argument of type '"/docs/$"' is not assignable to parameter of type 'undefined'*. So the script
builds the same footer itself (`startFooter`, ported from `start-plugin-core`'s
`route-tree-footer.ts`).

**A copy of upstream's footer can drift, so CI holds it to the original.** CI's `build` job runs
the real `vite build`, then `bun scripts/gen-route-tree.ts --check`. The check regenerates the file
and fails unless the result is byte-identical to what the plugin wrote. After a TanStack Start
upgrade fails that check, update `startFooter()`.

### `react` and `react-dom` come from the catalog

Both are `"catalog:"` (19.3.0), pinned alongside React Native's copy. `bunfig.toml` sets
`linker = "hoisted"`, so a version that drifts from the catalog materialises a second React and
breaks hooks. Hydration warnings in the console are the first symptom.

## Known content gaps

- **One component has no preview.** `provider` has no captured demo, so its card on the
  components index shows a placeholder and its page opens at `## Installation`. Every other
  component page, and every engine page but `installation`, `animation` and `core`, opens on
  one. `apps/playground/src/demos/demos.test.ts` fails by name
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

## Release notes are generated from Changesets

`content/docs/native/releases/` holds one hand-written page, `channels.mdx`; the rest are
**generated and gitignored**. `bun run release-notes` (`scripts/generate-release-notes.ts`, run
first by `dev` and `build`) writes `index.md` — what is pending plus the latest release,
across every package — and one page per published package (`react-native-ui.md`, `cli.md`,
`react-native-charts.md`, `react-native-bottom-sheet.md`), which `meta.json` lists under
`---Packages---`. Ported from warden's docs site.

- **Released versions come from each package's `CHANGELOG.md`**, newest first: PR link kept, commit
  hash and "Thanks" dropped, `Updated dependencies` items dropped. A version with nothing of its own
  (it moved with the `fixed` group) says so rather than disappearing.
- **Pending `.changeset/*.md` files show as Unreleased**, under the packages their frontmatter names,
  with the version they will ship as. Staging builds from `develop`, so it previews the next release.
- **GitHub release links** are `vX.Y.Z` from `0.6.0` (the first shared tag) and `<name>@<version>`
  before it; prereleases are unlinked.
- `src/lib/release-notes.ts` only transforms text; `release-notes.test.ts` covers it and parses the
  real changelogs, so a Changesets format change fails a test instead of shipping a blank page.
  `RELEASE_PACKAGES` must match the `fixed` group, and that test holds them together. The Docker build
  has the changelogs and `.changeset/` in its context (`COPY . .`), so Railway generates the pages too.

## Scan to preview

Every component page carries a **Scan to preview** button in its toolbar. The QR encodes
`https://ui.delacour.co.nz/playground/components/{slug}`, which iOS and Android hand straight to the
playground app — the component running, rather than the still photograph the page shows.

The docs are captured media by design (below); this is the escape hatch for everything a photograph
cannot carry — the press state, the gesture, the spring.

| Piece | Where |
| --- | --- |
| The app's identity, and the URL builders | `src/lib/native-app.ts` |
| The trigger, the QR, the install buttons | `src/components/playground/` |
| The web fallback | `src/routes/playground/components/{$}.tsx` |
| The association files | `src/routes/[.]well-known/` |
| The app's half of the contract | `apps/playground/src/lib/deep-link.ts` |

### The prefix is not under `/docs`

`/playground/components/*` is what `apple-app-site-association` claims, and a claimed path is a path
the operating system may take away from the browser. Under `/docs` the glob would sit next to real
documentation URLs, and one careless widening would send readers into an app instead of a page.

The trigger is rendered from `docs/$.tsx` for any page matching `native/components/{slug}.mdx` —
not from MDX. Nothing in `content/` changes, so `src/content.test.ts`'s page-shape assertions stay
exactly as they were, and a new component gets its QR by existing.

### An engine's pages open the engine's gallery

Every page under `content/docs/bottom-sheet/` carries the button too, and all of them encode
`/playground/components/bottom-sheet/engine` — the gallery of the engine's own demos, the ones the
clips on those pages were recorded from. `ENGINE_PLAYGROUND_ROUTES` in `src/lib/components.ts` maps
a docs folder to its route; it is a table rather than a rule because the route sits inside the
skinned component's folder and is not the docs folder's name. Charts has no row yet: adding
`charts: "chart/engine"` is the whole change, since the app already accepts that route.

The app cannot vouch for an engine route from its demo registry, so
`apps/playground/src/lib/deep-link.ts` names each one, and `components.test.ts` fails when a route
here has no screen or is missing from that file. **The app half ships in the bundle**: a playground
binary whose JavaScript predates the entry opens its home screen for an engine link, so an OTA
update has to follow the docs deploy.

The popover says "the engine's demos" rather than "this component" on these pages; `DocsToolbar`
tells the two apart by whether the path names a component.

### The association files are handlers, not `public/` files

Both would 404 as static files, for two different reasons. Vite does not dependably copy a
leading-dot directory out of `publicDir`, and Nitro types a static response from its extension —
which `apple-app-site-association` does not have, while Apple requires `application/json`. Two
route handlers settle both, and let the bodies be built from the same constants the QR is.

`[.]` is the router generator's literal-dot escape, so neither directory is hidden on disk.

Apple fetches its file through a CDN and caches it. Check what a device would actually read:

```bash
curl -s https://app-site-association.cdn-apple.com/a/v1/ui.delacour.co.nz
```

### The QR is built from `siteUrl`, not the live origin

`siteUrl` is a fixed constant and staging deliberately serves it, so the code is identical under SSR
and hydration — no `window.location.origin`, no client-only branch, no hydration mismatch. It also
means a code scanned off a `localhost` page still points somewhere the phone can reach, which the
alternative does not.

Desktop and mobile are split in CSS rather than in JavaScript, because the two halves encode
*different URLs*: the QR carries the HTTPS link, and the tap card carries `dlc-ui-playground://`.
Safari treats a link to the domain it is already on as an in-page navigation and never hands it to
the app, so a phone already reading these docs has to use the scheme.

The QR itself stays dark-on-white in both themes. An inverted code is legible to most modern
scanners and to some older ones not at all, and a code nobody can scan is the single failure this
feature has to avoid.

### Nothing here can drift quietly

`src/lib/native-app.test.ts` reads `apps/playground/app.config.ts`, `eas.json` and the app's own
`deep-link.ts` as **text** and fails when the scheme, bundle identifier, Apple team id, hosts or
path prefix disagree with the constants here. It has to read rather than import: an Expo config
pulls in React Native, whose Flow-typed source Bun's transpiler cannot parse.

`src/lib/components.test.ts` pins `COMPONENTS` to the library's component folders and
`PLAYGROUND_SLUGS` to the playground's routes. Before the playground, `COMPONENTS` was hand-maintained
and checked against nothing.

<!-- What a stale bundle id costs. -->
A drifted value here does not throw. It produces an association file the operating system reads,
accepts and quietly stops matching — a QR that opens Safari, on a page that looks entirely correct.

## Pull request screenshots

**A change to what anyone sees carries screenshots, and they are recaptured in the same push that
changes the visuals.** That is the rule; the rest of this section is how, and why it is a rule at
all.

The reason is one this repository has already paid for. PR #40 dressed the site in the house theme
and shot the set on the day it opened. Three commits later the nav's search was an icon button, the
previews were recaptured in the house preset and the hero mock had a new subtitle — and the body
still showed a 240px "Search ⌘K" bar over a neutral-grey phone. It even said so, in a paragraph
apologising for its own pictures. A reviewer reading that body was reviewing a branch that no longer
existed, and the apology is not a fix: nobody reads a PR body twice.

```bash
bun run start          # or bun run dev, in another shell
bun run screenshots    # → apps/web/screenshots/, gitignored
```

`scripts/screenshots.ts` holds the shot list — the landing page, a component page and its install
block, the docs pages of recently added components, the components index, the installation pages,
the customiser, the 404, the comparison page, `/privacy` and the cookie banner, in both themes, at
1440×878 and 390×844@2. A frame's `path` may carry a fragment (`/compare/heroui#matrix`), which is
how a shot lands on one section without scripting a scroll.
Add a frame there rather than photographing one by hand, so the next person's set is comparable to
yours. Give it the next unused number: the number orders the output files, and two frames sharing one
means two branches each took it. Two details in it are load-bearing:

- **Reduced motion is emulated.** `app.css` collapses `.reveal` to `opacity: 1` under
  `prefers-reduced-motion: reduce`, so a full-page shot cannot catch a section mid-entrance. This is
  the site's own accessibility path, not a capture hack, which is why nothing scripts a scroll to
  trip the observers.
- **`document.fonts.ready` is awaited.** The house faces are webfonts. Shooting before they land
  photographs the fallback stack, and nobody notices until two runs are compared side by side.

### The images go on an `assets/` branch, under the SHA they photograph

They are review evidence, not product, so they are never committed to the source tree —
`screenshots/` is gitignored. Push them to `assets/<branch>` in this repository and link the
`raw.githubusercontent.com` URLs from the body; delete the branch when the pull request merges.

| | Previews (`public/previews/**`) | PR screenshots |
| --- | --- | --- |
| What they are | the product — what a reader of the docs sees | evidence for one review |
| Where they live | committed, in this workspace | an `assets/<branch>` branch |
| Captured by | `bun run previews` (a simulator, needs a Mac) | `bun run screenshots` (headless Chromium) |
| Lifetime | forever | deleted with the pull request |

**Each recapture goes in a new directory named for the short SHA it photographs**, never over the
last one. GitHub serves a body's images through camo, which caches by URL: overwrite a path and
readers keep seeing the picture it used to hold, which is the failure this whole section exists to
prevent. The SHA in the URL also answers the only question a reviewer has about a screenshot —
which commit is this?

### Recaptured previews are embedded from the branch itself

A branch that recaptured preview media shows it in the body when the pull request is opened, before
and after. Those files are committed, so there is nothing to push to `assets/`: the head commit
already serves them. The SHA rule is the same one — link
`raw.githubusercontent.com/<repo>/<full sha>/apps/web/public/previews/<id>/<theme>.png`, the merge
base's copy beside the head's, never a branch name. `bun run previews:pr-table` (from the root) writes
that table after the push. A clip is its poster plus a link to the `.mp4`, because a body renders an
image from a raw URL but does not play a video from one.

Playwright is a devDependency of this workspace and downloads its own browser once
(`bunx playwright install chromium`). It is not in `bun run build` and never runs in CI, for the
same reason `bun run previews` does not.

## Previews are captured media, not live components

`<Preview id="switch/colours" />` renders an image or a looping clip of the real component,
photographed on a simulator from `apps/playground/src/demos/<component>/<demo>.tsx`. The picture is
all it renders. **Code beside an example is hand-written in the MDX**, at the call site a reader
would actually type — a demo file is a harness, and printing its source taught the reader to copy
the harness rather than the component.

| Thing | Where | Generated by |
| --- | --- | --- |
| `src/components/preview.tsx` | here | hand-written |
| `src/previews/manifest.ts` | here, **generated** | `bun run previews` |
| `public/previews/**` | here, **generated** | `bun run previews` |
| `src/og/heroes.ts`, `src/og/frames/**` | here, **generated** | `bun run og-assets` |
| The demos | `apps/playground/src/demos/` | hand-written |
| The interactions | `apps/playground/e2e/previews/` | hand-written warden specs |

Regenerate everything with **`bun run previews`** from the repo root. It drives a simulator, so it
needs a Mac with Xcode — it is not part of `bun run build` and never runs on Railway. The media is
committed for exactly that reason.

`<Preview>` must stay registered in `src/components/mdx.tsx`, like every other custom component.
`manifest.ts` is excluded from Biome in `biome.jsonc` the way `routeTree.gen.ts` is; without that
the pre-commit hook reformats it and the next capture writes it straight back.

### The media is capped, and never upscaled

`src/components/preview.tsx` carries `MEDIA` (`w-auto max-w-full object-contain`) plus a height cap
per frame — `STAGE_MEDIA` at `max-h-[420px]`, `DEVICE_MEDIA` at `max-h-[520px]`. Two separate
reasons, and neither is decoration:

- **`max-h`** keeps a hero out of the whole viewport. A `stage` capture can be portrait — `checkbox`
  is 616×720 — and unconstrained in the 900px content column that drew at ~1050px, with
  `## Installation` below the fold.
- **`w-auto`, no upscale** is about sharpness. The capture script carries a long edge per frame —
  `MAX_EDGE` at 720px for a stage capture, sized for roughly 2x its rendered width, and
  `DEVICE_MAX_EDGE` at 1440px for a device one; the 900px column was stretching every stage capture
  past its own pixels. Raise the matching edge before you raise either cap, not after.

**The two caps differ because the two frames hold different things.** A stage capture is one control;
a device capture is 662×1440 of navbar, list and footer, and the stage cap draws that 194px wide, at
which point every row is an unreadable smudge.

The device edge is 1440 rather than 720 because of the **landing page**, not this one. `DEVICE_MEDIA`
draws a device capture 240px wide, which 720 covered twice over; the hero in `src/routes/index.tsx`
draws the same file at `w-[300px]`, and a 332px-wide source was being upscaled on every retina
display. The docs pages were never the constraint.

It is a cap, not a fixed-height stage, so a short wide preview (`slider/anatomy`, 720×222) stays
short instead of floating in letterbox bands. `preview-grid.tsx` uses neither — an index card is a
uniform tile and wants its own `h-40 … object-contain`.

**Why not render the components for real.** `@delacour/react-native-ui` ships raw `.tsx` whose
`className`s are compiled by Uniwind's **Metro** transform. Rendering one here would need
react-native-web plus `uniwind/vite` and `vite-plugin-rnw`, and Reanimated 4, Gesture Handler and
`react-native-keyboard-controller` are all unproven in that path. A photograph of the real component
on a real device is also a more honest illustration than a react-native-web reproduction of it.

If live previews are ever added anyway, do it as an **isolated** Vite app in an iframe rather than
by aliasing `react-native` inside this app — the alias is global and would apply to the whole docs
bundle.

### The theme swap is CSS, deliberately

Both themes are captured and both are in the DOM; `dark:hidden` / `hidden dark:block` picks one.
That works because `fumadocs-ui/css/lib/base.css` redefines the `dark` variant as
`&:where(.dark, .dark *)` and `RootProvider` drives `next-themes` with `attribute: "class"`. No
hook, no mounted guard, no hydration flash.

Videos start from an IntersectionObserver rather than `autoplay`, which is what makes
`preload="none"` mean anything: an autoplaying video is fetched even under `display: none`, so the
off-theme copy of every clip would download on load.

### Range requests

The Nitro static handler answers a range request with the whole file (`200`, no `Accept-Ranges`).
Clips are tens of kilobytes and carry `-movflags +faststart`, so this is invisible. It would matter
if a preview ever became a long video; none should.
