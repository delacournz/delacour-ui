---
paths:
  - "apps/playground/src/blocks/**"
  - "apps/playground/src/app/index.tsx"
  - "apps/playground/src/app/blocks.tsx"
  - "apps/playground/src/app/?blocks?/**"
  - "apps/playground/src/app/components/**"
  - "apps/playground/src/components-index*"
  - "apps/playground/src/components/{hub-card,folder-index,component-icons,block-screen,block-section}*"
  - "apps/playground/src/lib/hub-cards*"
---

# The playground's hub and blocks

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
rest — so the rows say what is inside without every component on one scroll. Each row pushes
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
see [Web pages](links.md#web-pages). App Review wants the link inside the app, not only on the listing. It always opens production,
even from a dev build, and `src/lib/privacy-url.test.ts` holds its path to the site's
`privacyRoute` and to a route file that exists.

**The grouping is a copy, and a test keeps it honest.** The eight names and the
slug→group map could not move into `@delacour/design-system` (app-free by rule)
or into `react-native-ui` (it ships to consumers), so `src/components-index.ts`
duplicates them and `components-index.test.ts` imports
`apps/web/src/lib/components.ts` by relative path — the same cross-workspace move
`global.css` makes with its `@source` — and asserts the groups, the slugs and each
slug's group match. `provider` and `overlay` are the docs components without a screen, and
the test excludes them through the web's own `COMPONENTS_WITHOUT_SCREENS`.

**The large title does not collapse.** A large title that shrinks into the bar
on scroll needs a native navigation header, and this app mounts the library's
own `Screen.Navbar` instead so the navbar on show is the one consumers get; the
bar carries the mark and the actions and no title, the way a top-level bar reads
before its large title collapses. A static bar is HIG-acceptable for a tool;
`DESIGN.md` records the trade.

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

**Gap found, not filled:** the library has no icon-over-label tab bar (`/shell` styles
`Tabs.Trigger` as a column with a class). `/otp` still composes six `Input`s and moves focus itself;
it predates the library's `OtpInput`. A tab bar earning a component is a decision for the library, not for a block.
