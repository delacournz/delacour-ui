---
paths:
  - "apps/playground/src/components/demo-*"
  - "apps/playground/src/components/demo-pager/**"
  - "apps/playground/src/components/gallery-screen.tsx"
  - "apps/playground/src/demos/charts/**"
  - "apps/playground/src/demos/bottom-sheet-engine/**"
---

# Playground galleries

## The gallery is a pager

**One demo per screen, centred, and nothing else on it.** `DemoGallery` renders
`DemoPager`, which gives every gallery a static navbar, a sticky header, and a
full-viewport page per demo under `pagingEnabled`. Nearly every gallery route shares it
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
[Two defaults](customizer-store.md#two-defaults). `GalleryScreen` carries the same action, so the
hand-written galleries do not behave differently from the paged ones.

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
navbar's hairline. Drop it and the content sits flush against the bar. The eight `screen/*` routes, `input/form` and `field/form` are hand-written,
whose demos **are** screens and must not be nested inside another one.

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

## The engine demos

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
