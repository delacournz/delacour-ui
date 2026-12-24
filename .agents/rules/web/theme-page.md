---
paths:
  - "apps/web/src/routes/theme.tsx"
  - "apps/web/src/components/{theme-*,presets-row*}"
  - "apps/web/src/lib/{theme-*,google-fonts*,preset-rate-limit*}"
---

# `/theme` builds a preset and renders it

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

## The pieces

| File | What it is |
| --- | --- |
| `src/lib/theme-preset.ts` | `resolvePreset`, `axisOptions`, `themeSummary`, `presetNativeCss` / `presetCss` — the URL contract, testable with no renderer |
| `src/lib/google-fonts.ts` | the site sheet every page loads, and the two the Font axis adds |
| `src/components/presets-row.tsx` | the Presets row — `PRESETS` from `theme-preset.ts`: the design system's `PRESET_SHORTCUTS` (house, Delacour amber, library default) plus two curated codes pinned as literals in the test |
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
[Previews are captured media](preview-media.md#previews-are-captured-media-not-live-components): nothing imports
`@delacour/react-native-ui`, and it is `div`s wearing resolved values. It exists because the Style
axis writes heights, corners and type scale, none of which a colour swatch can show.

## The Font axis loads webfonts, in two requests, in this order

`src/lib/google-fonts.ts` asks `fonts.googleapis.com` for every family except the house face, which the page already has, subsetted to
`text=Ag` — the two glyphs a tile draws, about 8 KB of CSS for the lot — and then for the one or
two selected families at full coverage, for the preview panel. The default body font is `system`,
which is not in `FONTS` and so asks for no second sheet at all; its tile is set in the fallback
stack alone, which is the only honest specimen for "whatever the platform uses". Both declare `@font-face` for the
same family names and CSS resolves that **by document order**, so the full faces must come second
or the panel renders its paragraph out of a font containing `A` and `g`. `google-fonts.test.ts`
pins that order, the alphabetical family sort the CSS API requires, and the per-family weight list
(Instrument Serif ships one face, and asking for a weight a family lacks 400s the whole request —
which would silently cost every tile).

Apart from the analytics (see [Analytics](analytics.md#analytics)), this is the only third-party origin the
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
