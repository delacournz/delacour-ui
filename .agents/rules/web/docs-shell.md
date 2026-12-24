---
paths:
  - "apps/web/src/routes/docs/**"
  - "apps/web/src/lib/sidebar-scroll*"
  - "apps/web/src/lib/layout.shared*"
  - "apps/web/src/components/{docs-toolbar,search-dialog}.tsx"
---

# The docs layout and sidebar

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

## The sidebar keeps its own scroll offset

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
