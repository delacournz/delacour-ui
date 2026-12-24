---
paths:
  - "apps/web/src/routes/__root.tsx"
  - "apps/web/src/routes/og/**"
  - "apps/web/src/og/**"
  - "apps/web/src/lib/{seo,sitemap,structured-data}*"
  - "apps/web/scripts/{og-*,generate-icons}*"
  - "apps/web/src/components/delacour-icon.tsx"
  - "apps/web/public/site.webmanifest"
---

# Branding

The mark comes from [`@delacour/brand`](../../../packages/brand/AGENTS.md) — the same master art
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

## Head tags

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
  the route does not carry them all. **Run it after `bun run previews` recaptures a device hero,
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
