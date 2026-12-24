---
paths:
  - "apps/web/src/components/landing/**"
  - "apps/web/src/components/compare/**"
  - "apps/web/src/routes/index.tsx"
  - "apps/web/src/routes/compare/**"
  - "apps/web/src/lib/compar*"
  - "apps/web/src/lib/compare/**"
  - "apps/web/src/lib/faq*"
---

# The landing and compare pages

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
  gate the QR popover uses, and renders a "soon" label while the link is a placeholder.
- **The showcase and component-index counts read `COMPONENTS.length`.** The showcase blurb used to
  say *Nineteen components* and was wrong by the time anyone noticed; a number on this site is
  derived or it is a bug waiting. The same rule holds in MDX: `components/index.mdx` opens with
  `<ComponentCount />`, which a remark plugin spells from `COMPONENTS.length` — see
  [A component page](docs-pages.md#a-component-page).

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
  [One container, every page](../../../apps/web/AGENTS.md#one-container-every-page) — including why the `w-full min-w-0` in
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
