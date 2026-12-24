# react-native-ui — Shared React Native Components

A standalone React Native component library. Styling is Uniwind (Tailwind v4 for
React Native); interaction is Reanimated + Gesture Handler; haptics are Pulsar.

This library has no relationship to, and takes no dependency on, any third-party
React Native component kit. Do not add one, and do not port patterns from one.

## Stack

- **Uniwind** — Tailwind v4 for React Native (`className` on RN components)
- **tailwind-variants** (`tv`) — variant systems
- **react-native-reanimated** — UI-thread animation
- **react-native-worklets** — worklet threading (`scheduleOnRN`, `scheduleOnUI`)
- **react-native-gesture-handler** — the Gesture API
- **react-native-pulsar** — worklet-callable haptics
- **Central Icons** — the icon set (never Lucide, Hugeicons, or anything else)

## Commands

```bash
bun run typecheck          # bun check --no-script
bun run check              # Biome lint + format
bun run test               # logic suites (`*.test.ts`); bare `bun test` also picks up the Jest ones and fails
bun run test:render        # render suites (`*.render.test.tsx`) under Jest — see Testing
bun run gen-exports        # regenerate package.json exports
```

## Directory structure

One component per folder under `src/components/`. The folder's `index.ts` is that
component's public entry point, and the folder name is its export subpath.

Everything belonging to a component — sub-components, variants, tests, local
hooks, helpers — lives in its folder and is re-exported from that `index.ts`.
Nothing outside reaches past the index into a component's internals.

**Each component folder holds its own `AGENTS.md`**, and that file is where the
component's design decisions live: its axes, what it refuses to do, and the
failure each rule prevents. It also carries the folder's file map, so the list
of parts is documented beside the parts rather than in a tree here that drifts
the moment a file is added. This document holds only what every component
shares. Claude Code does not load those files by itself, so
[a rule](../../.agents/rules/ui/component-docs.md) asks for the read.

Outside the component folders: `src/expo` (anything on an optional Expo peer, rule 4), `src/hooks` and
`src/lib` (shared, one export subpath per file), `src/icons/central.ts`, `src/styles` (the CSS and
`tokens.ts`) and `src/test` (the render-test kit). The `*.test.ts` files directly under `src/` check the
whole package.

### The scroll family's shared code

`ScrollFade`, `ScrollBlur`, `ScrollCanvas` and `ScrollHeader` follow a scrollable through
`hooks/use-scroll-source.tsx` and never clone it: [scroll-family.md](../../.agents/rules/ui/scroll-family.md).

## Components

| Component | Import | |
| --- | --- | --- |
| [Accordion](src/components/accordion/AGENTS.md) | `@delacour/react-native-ui/accordion` | Rows that each disclose a panel |
| [Alert](src/components/alert/AGENTS.md) | `@delacour/react-native-ui/alert` | A status message with a glyph, title, description and optional action |
| [Attachment](src/components/attachment/AGENTS.md) | `@delacour/react-native-ui/attachment` | A file, image or recording — thumbnail, name, size, upload progress, remove and retry |
| [AnimatedBadge](src/components/animated-badge/AGENTS.md) | `@delacour/react-native-ui/animated-badge` | A status pill that rolls its content and springs its width when the status changes |
| [Avatar](src/components/avatar/AGENTS.md) | `@delacour/react-native-ui/avatar` | A person as a picture, with an initials fallback, a corner badge and a stack |
| [Badge](src/components/badge/AGENTS.md) | `@delacour/react-native-ui/badge` | A compact label for status, category or count |
| [BottomSheet](src/components/bottom-sheet/AGENTS.md) | `@delacour/react-native-ui/bottom-sheet` | A sheet over the app — a Uniwind skin on `@delacour/react-native-bottom-sheet` |
| [Breadcrumb](src/components/breadcrumb/AGENTS.md) | `@delacour/react-native-ui/breadcrumb` | The path to the current screen — links back up, the current page last, collapsible |
| [Button](src/components/button/AGENTS.md) | `@delacour/react-native-ui/button` | The reference implementation for the patterns below |
| [Calendar](src/components/calendar/AGENTS.md) | `@delacour/react-native-ui/calendar` | A month grid for picking a day, several days or a range |
| [Card](src/components/card/AGENTS.md) | `@delacour/react-native-ui/card` | A content surface with a header, a body and a footer, on `Surface` |
| [Checkbox](src/components/checkbox/AGENTS.md) | `@delacour/react-native-ui/checkbox` | A box that is ticked or not, alone or in a group |
| [Chip](src/components/chip/AGENTS.md) | `@delacour/react-native-ui/chip` | An interactive pill — a filter, a tag, or a removable token |
| [Carousel](src/components/carousel/AGENTS.md) | `@delacour/react-native-ui/carousel` | Swipeable slides on one fractional position — peek, loop, vertical, coverflow, dots and arrows |
| [Chart](src/components/chart/AGENTS.md) | `@delacour/react-native-ui/chart` | Skia charts — line, area, bar, scatter, candlestick, pie — on the theme's five-colour ramp |
| [CircularText](src/components/circular-text/AGENTS.md) | `@delacour/react-native-ui/circular-text` | Text set around a circle, optionally turning |
| [ColorPicker](src/components/color-picker/AGENTS.md) | `@delacour/react-native-ui/color-picker` | A colour dragged on an area and tracks, typed as hex, or tapped from swatches |
| [Collapsible](src/components/collapsible/AGENTS.md) | `@delacour/react-native-ui/collapsible` | One section shown and hidden by its own trigger |
| [DatePicker](src/components/date-picker/AGENTS.md) | `@delacour/react-native-ui/date-picker` | A field-shaped trigger that opens a calendar in a bottom sheet — a day, a range or several |
| [DateTimePicker](src/components/date-time-picker/AGENTS.md) | `@delacour/react-native-ui/date-time-picker` | A date and a time of day picked together — a calendar and a wheel in one sheet, one Done |
| [Compare](src/components/compare/AGENTS.md) | `@delacour/react-native-ui/compare` | Two layers of one frame, revealed by a draggable seam |
| [Direction](src/components/direction/AGENTS.md) | `@delacour/react-native-ui/direction` | LTR or RTL for a subtree, and the sign gesture maths multiplies by |
| [Combobox](src/components/combobox/AGENTS.md) | `@delacour/react-native-ui/combobox` | A long or remote list behind a field-shaped trigger, filtered as you type in a bottom sheet |
| [Countdown](src/components/countdown/AGENTS.md) | `@delacour/react-native-ui/countdown` | Time left until a fixed moment, as sliding segmented digits or an inline run |
| [ContextMenu](src/components/context-menu/AGENTS.md) | `@delacour/react-native-ui/context-menu` | The actions that belong to a piece of content, reached by holding it |
| [Drawer](src/components/drawer/AGENTS.md) | `@delacour/react-native-ui/drawer` | A panel that slides in from an edge and covers the app until dismissed |
| [Dialog](src/components/dialog/AGENTS.md) | `@delacour/react-native-ui/dialog` | A centred card over a dimmed app that asks for a decision or a short input |
| [EmptyState](src/components/empty-state/AGENTS.md) | `@delacour/react-native-ui/empty-state` | A placeholder for a list or screen with no content |
| [Fab](src/components/fab/AGENTS.md) | `@delacour/react-native-ui/fab` | A floating action button, and a dial of related actions that unfolds from it |
| [Feedback](src/components/feedback/AGENTS.md) | `@delacour/react-native-ui/feedback` | A dialog for writing — the field in a recessed well, the actions on the band around it |
| [Field](src/components/field/AGENTS.md) | `@delacour/react-native-ui/field` | A form field's layout, and where its state is written down |
| [FlipCard](src/components/flip-card/AGENTS.md) | `@delacour/react-native-ui/flip-card` | Two faces of one card, turned by a tap, a swipe or the app |
| [GridItem](src/components/grid-item/AGENTS.md) | `@delacour/react-native-ui/grid-item` | A bento grid of whole-cell tiles with aligned edges, and the tile |
| [Frame](src/components/frame/AGENTS.md) | `@delacour/react-native-ui/frame` | A titled shell around a card of rows, with sections and a footer |
| [Flow](src/components/flow/AGENTS.md) | `@delacour/react-native-ui/flow` | A pan-and-zoom canvas of nodes, handles, edges and groups the app owns |
| [Icon](src/components/icon/AGENTS.md) | `@delacour/react-native-ui/icon` | A Central Icon, with inherited size and colour |
| [ImageViewer](src/components/image-viewer/AGENTS.md) | `@delacour/react-native-ui/image-viewer` | A full-screen gallery opened from a thumbnail — pinch, pan and double-tap zoom, swipe, drag to dismiss |
| [Input](src/components/input/AGENTS.md) | `@delacour/react-native-ui/input` | A text field, and the box that holds content beside, above and below it |
| [Item](src/components/item/AGENTS.md) | `@delacour/react-native-ui/item` | A row of media, text and actions — standalone, or as a `ListGroup` row |
| [Kpi](src/components/kpi/AGENTS.md) | `@delacour/react-native-ui/kpi` | One number, its change and a sparkline, on `Card` |
| [Label](src/components/label/AGENTS.md) | `@delacour/react-native-ui/label` | A form control's name, with required, invalid and disabled states |
| [Leaderboard](src/components/leaderboard/AGENTS.md) | `@delacour/react-native-ui/leaderboard` | Ranked entries with ties, a podium for the top three and the highlighted entry pinned below the cut |
| [ListGroup](src/components/list-group/AGENTS.md) | `@delacour/react-native-ui/list-group` | A surface grouping related rows |
| [MessageScroller](src/components/message-scroller/AGENTS.md) | `@delacour/react-native-ui/message-scroller` | A conversation list — anchored at the newest message, jump to latest, loads older history |
| [Message](src/components/message/AGENTS.md) | `@delacour/react-native-ui/message` | A chat bubble with direction, run-aware corners, delivery status, reactions and an avatar gutter |
| [Marquee](src/components/marquee/AGENTS.md) | `@delacour/react-native-ui/marquee` | Content looping across its container at a speed in points per second, held still on touch |
| [MarkdownEditor](src/components/markdown-editor/AGENTS.md) | `@delacour/react-native-ui/markdown-editor` | A Markdown field — a formatting toolbar, a write pane and a rendered preview |
| [Marker](src/components/marker/AGENTS.md) | `@delacour/react-native-ui/marker` | A centred inline note for a step or a day break between conversation turns |
| [Map](src/components/map/AGENTS.md) | `@delacour/react-native-ui/map` | A themed map — markers, labels, popups, routes, arcs and controls, on MapLibre with a token-painted basemap |
| [Meter](src/components/meter/AGENTS.md) | `@delacour/react-native-ui/meter` | A measurement on a fixed scale, coloured by where it falls |
| [Pagination](src/components/pagination/AGENTS.md) | `@delacour/react-native-ui/pagination` | A fixed-width run of pages and gaps, a compact readout, or labelled arrows |
| [Post](src/components/post/AGENTS.md) | `@delacour/react-native-ui/post` | A social card — author, body, media and animated counts and votes |
| [PageHeader](src/components/page-header/AGENTS.md) | `@delacour/react-native-ui/page-header` | A cover, an overlapping avatar, a title block, actions and stats — the head of a profile |
| [OtpInput](src/components/otp-input/AGENTS.md) | `@delacour/react-native-ui/otp-input` | A one-time code or PIN — cells drawn over one hidden field, with autofill and paste |
| [NumberInput](src/components/number-input/AGENTS.md) | `@delacour/react-native-ui/number-input` | A number between a minus and a plus — tap, hold to repeat, or type |
| [Planner](src/components/planner/AGENTS.md) | `@delacour/react-native-ui/planner` | A month of days, each showing what falls on it, with a details sheet |
| [Menu](src/components/menu/AGENTS.md) | `@delacour/react-native-ui/menu` | A list of actions dropped from the control that opens it |
| [Overlay](src/components/overlay/AGENTS.md) | `@delacour/react-native-ui/overlay` | The provider, portal, scrim, presence and back button every overlay is drawn with |
| [Popover](src/components/popover/AGENTS.md) | `@delacour/react-native-ui/popover` | A small panel anchored to its trigger — flips and shifts to stay on screen |
| [Pressable](src/components/pressable/AGENTS.md) | `@delacour/react-native-ui/pressable` | The gesture primitive every other control is built on |
| [Progress](src/components/progress/AGENTS.md) | `@delacour/react-native-ui/progress` | How far a task has got, or that it is under way |
| [QRCode](src/components/qr-code/AGENTS.md) | `@delacour/react-native-ui/qr-code` | A string a camera can read, drawn as one vector path, with an optional centre logo |
| [Questionnaire](src/components/questionnaire/AGENTS.md) | `@delacour/react-native-ui/questionnaire` | A guided form, one question at a time — branching, skips, validation and progress |
| [ProgressButton](src/components/progress-button/AGENTS.md) | `@delacour/react-native-ui/progress-button` | A button held, not tapped, to confirm — a fill that fires when it reaches the end |
| [Radio](src/components/radio/AGENTS.md) | `@delacour/react-native-ui/radio` | One choice from a group |
| [Rating](src/components/rating/AGENTS.md) | `@delacour/react-native-ui/rating` | A row of stars that reads or sets a score |
| [Screen](src/components/screen/AGENTS.md) | `@delacour/react-native-ui/screen` | A screen's chrome, insets and scrollables |
| [SectionRail](src/components/section-rail/AGENTS.md) | `@delacour/react-native-ui/section-rail` | A rail of bars along a screen edge that opens into a jump-to-section outline |
| [SectionProgress](src/components/section-progress/AGENTS.md) | `@delacour/react-native-ui/section-progress` | A floating pill — a scroll-progress ring and the section being read, opening a list of sections |
| [ScrollCanvas](src/components/scroll-canvas/AGENTS.md) | `@delacour/react-native-ui/scroll-canvas` | An image in a still frame that moves as the page scrolls |
| [ScrollFade](src/components/scroll-fade/AGENTS.md) | `@delacour/react-native-ui/scroll-fade` | A gradient at a scrollable's edges while content runs past them |
| [ScrollBlur](src/components/scroll-blur/AGENTS.md) | `@delacour/react-native-ui/scroll-blur` | A progressive blur at a scrollable's edges, with a gradient fallback |
| [ScrollHeader](src/components/scroll-header/AGENTS.md) | `@delacour/react-native-ui/scroll-header` | A large title that collapses into a pinned bar as the page scrolls |
| [ScrollText](src/components/scroll-text/AGENTS.md) | `@delacour/react-native-ui/scroll-text` | Text that resolves word by word as the screen scrolls |
| [Select](src/components/select/AGENTS.md) | `@delacour/react-native-ui/select` | A closed set of choices behind a field-shaped trigger, picked from a bottom sheet |
| [SearchBar](src/components/search-bar/AGENTS.md) | `@delacour/react-native-ui/search-bar` | The query field at the top of a list — clear, Cancel, debounce and filter tokens, on `Input.Group` |
| [SelectionMode](src/components/selection-mode/AGENTS.md) | `@delacour/react-native-ui/selection-mode` | Pick several things at once, then act on them from a bar |
| [Separator](src/components/separator/AGENTS.md) | `@delacour/react-native-ui/separator` | A one-pixel rule, hidden from assistive technology |
| [Signature](src/components/signature/AGENTS.md) | `@delacour/react-native-ui/signature` | A pad to sign with a finger, handing back strokes as JSON, SVG or PNG |
| [Skeleton](src/components/skeleton/AGENTS.md) | `@delacour/react-native-ui/skeleton` | A placeholder that shimmers or pulses while content loads |
| [Sketch](src/components/sketch/AGENTS.md) | `@delacour/react-native-ui/sketch` | A drawing surface — pen, shapes, eraser, colours, width and undo — on Skia, exported as SVG or PNG |
| [SlideButton](src/components/slide-button/AGENTS.md) | `@delacour/react-native-ui/slide-button` | A handle dragged across a rail to confirm an action |
| [Slider](src/components/slider/AGENTS.md) | `@delacour/react-native-ui/slider` | A value, or a range, dragged along a track |
| [Sortable](src/components/sortable/AGENTS.md) | `@delacour/react-native-ui/sortable` | A vertical list reordered by dragging, on the UI thread |
| [Spinner](src/components/spinner/AGENTS.md) | `@delacour/react-native-ui/spinner` | A rotating glyph, sharing the icon scale |
| [SplitView](src/components/split-view/AGENTS.md) | `@delacour/react-native-ui/split-view` | Two stacked panes with a drag row that settles on named snap points |
| [Splitter](src/components/splitter/AGENTS.md) | `@delacour/react-native-ui/splitter` | Two or more panes divided by draggable, adjustable handles, sized in percent |
| [StackCard](src/components/stack-card/AGENTS.md) | `@delacour/react-native-ui/stack-card` | A deck taken one card at a time by throwing the top one off |
| [Steps](src/components/steps/AGENTS.md) | `@delacour/react-native-ui/steps` | A stepper — completed, current and upcoming steps, joined by a line |
| [Support](src/components/support/AGENTS.md) | `@delacour/react-native-ui/support` | The chrome around a help conversation — availability, channels, topics, requests, agent, handoff |
| [Surface](src/components/surface/AGENTS.md) | `@delacour/react-native-ui/surface` | A rounded container on the theme's fill ladder, stepping as it nests |
| [Swipe](src/components/swipe/AGENTS.md) | `@delacour/react-native-ui/swipe` | A row that slides aside to reveal actions behind it |
| [Switch](src/components/switch/AGENTS.md) | `@delacour/react-native-ui/switch` | A track and a knob, dragged or tapped |
| [TagInput](src/components/tag-input/AGENTS.md) | `@delacour/react-native-ui/tag-input` | Free-form tags typed into one field box, as removable chips |
| [Table](src/components/table/AGENTS.md) | `@delacour/react-native-ui/table` | Rows and columns of short values, lined up by one set of column rules |
| [Tabs](src/components/tabs/AGENTS.md) | `@delacour/react-native-ui/tabs` | A bar, a measured indicator and a swipeable pager |
| [Text](src/components/text/AGENTS.md) | `@delacour/react-native-ui/text` | The type scale, as thirteen presets |
| [TextAnimation](src/components/text-animation/AGENTS.md) | `@delacour/react-native-ui/text-animation` | Reveal, typing, rotating, counting and rolling text on one clock |
| [Textarea](src/components/textarea/AGENTS.md) | `@delacour/react-native-ui/textarea` | A multiline field, sized in rows |
| [TimePicker](src/components/time-picker/AGENTS.md) | `@delacour/react-native-ui/time-picker` | A time of day on snapping wheels, in a sheet or inline |
| [ThemeSelector](src/components/theme-selector/AGENTS.md) | `@delacour/react-native-ui/theme-selector` | System, Light or Dark, read from and applied to the live theme |
| [Timeline](src/components/timeline/AGENTS.md) | `@delacour/react-native-ui/timeline` | Dated events down a rail or across a strip — progress on the rail, kind on the marker |
| [Toast](src/components/toast/AGENTS.md) | `@delacour/react-native-ui/toast` | A brief message from anywhere — stacked at an edge, swiped away, gone on its own |
| [ToggleButton](src/components/toggle-button/AGENTS.md) | `@delacour/react-native-ui/toggle-button` | A button that stays pressed, alone or in a group |
| [Tree](src/components/tree/AGENTS.md) | `@delacour/react-native-ui/tree` | A hierarchy of branches that open and close, with optional selection |
| [Tour](src/components/tour/AGENTS.md) | `@delacour/react-native-ui/tour` | A guided walkthrough — a dimmed screen, a hole around one control, and a card explaining it |
| [Tooltip](src/components/tooltip/AGENTS.md) | `@delacour/react-native-ui/tooltip` | A short label on a long press — anchored to its control, gone on its own |
| [DelacourProvider](src/components/provider/AGENTS.md) | `@delacour/react-native-ui/provider` | The app's root layer stack |

A component missing from this table, or from its own folder, fails `bun test` —
see **Testing**.

## The three component patterns

**A — Styled wrapper.** A component with no state that maps props to classes.
Example: `Icon`, which also reads `IconDefaultsProvider` so a parent can set
size and colour for its whole subtree instead of every call site repeating them.

**B — Compound + context.** A root that shares `variant`/`size`/`isDisabled`
through context with dot-notation sub-components, plus a `useX()` hook so a
custom child can match the parent without prop drilling. Example: `Button` with
`Button.Label`, `Button.StartContent`, `Button.EndContent` and `useButton()`.
Reach for this over adding boolean props. See **Compound component layout**
below for how the files are arranged.

**C — `tv()` variants.** Size and variant axes defined in a `tv()`, never inline
at the call site. Where that `tv()` lives depends on how many parts read it.

A component with more than one styled part uses **one slotted `tv()` in a
`*.variants.ts` sibling**, so a shared axis is declared once rather than restated
per part. `Button`, `ListGroup` and `Spinner` all do, and the sibling is what
makes it possible: the slot set is read by files that cannot import each other's
roots without closing a cycle (rule 3), so it needs a leaf of its own. The same
file is where that component's pure resolvers live — see **Testing**.

A component that is a **single styled element with no pure resolvers** declares
its `tv()` above the component in its own file and exports it from there, the way
shadcn/ui does. `Separator` is the one that qualifies today. Nothing else shares
its slot set, so a sibling would buy nothing but a second file to open.

`Pressable` holds no `tv()` at all — see its section for why.

## Rules

1. **Text colour goes on the `Text`, never the parent.** A React Native `View`
   does not cascade colour to a `Text` descendant the way a DOM element does.
   `buttonVariants`' `label` slot owns `text-*`; its `root` slot must not.
2. **No `"use client"`.** That is an RSC directive; it means nothing here.
3. **No package-wide barrel.** Import from the subpath:
   `@delacour/react-native-ui/button`. This is what lets an app skip resolving
   optional peers it never uses. A component folder's own `index.ts` is its
   entry point, not a barrel — never add a top-level `src/index.ts`.

   *One exception, and it exists to prevent a cycle:* a **leaf** module —
   `button.context.tsx`, `button.variants.ts` — may be imported directly across
   component folders. The hazard is real: `Button` renders a `Spinner`, so if
   `spinner.tsx` imported `../button`, that index would pull `button.tsx`
   straight back in. Metro serves a partially initialised module for a cycle, so
   `ButtonContext` would be `undefined` at import time and the app would red-box
   on a cold start. If a cross-folder import is ever needed, reach for the leaf
   and never for `../button`.

   *`Spinner` no longer needs one at all.* It used to read the button's context
   to recompute the icon size and foreground the button had **already** published
   through `IconDefaultsProvider` around the very subtree the spinner sits in.
   One inheritance path is now the whole story — `useIconDefaults()`. Do not add
   the second one back.

   *The same hazard applies inside a folder.* Now that compound parts have their
   own files, there are two new ways to close a cycle. **A part must never
   import its own folder's `index.ts`, and never import its own root**
   (`./button`, `./spinner`). It reaches shared state through the
   `{name}.context.tsx` leaf and shared prop types through `{name}.types.ts` —
   both import nothing but React and React Native types. `spinner.context.tsx`
   exists precisely for this: `SpinnerContent` needs `useSpinner`, and reading it
   from `./spinner` would close `spinner.tsx ⇄ spinner-content.tsx`.
4. **Anything importing an optional Expo package lives in `src/expo/`.**
   (`expo-linear-gradient` is a required peer, and components import it directly.) That directory
   is the one place a framework dependency is allowed, and the import path says
   so: `@delacour/react-native-ui/expo/navigation-theme`. Everything under it depends
   on an **optional** peer, which is what the granular exports make safe — an
   app that never imports `./expo/*` never resolves them, and one on a
   different navigator keeps the rest of the library.

   Elsewhere the no-framework rule still holds. `useNavigationTheme` returns
   plain colour values from `src/hooks/`, and only the component that feeds them
   to `ThemeProvider` sits under `expo/`. That split is deliberate: the values
   are useful to any navigator, and `Screen.Navbar.BackButton` still takes an
   `onPress` rather than calling a router.

5. **Central Icons only**, via `@delacour/react-native-ui/icons/central`.
6. **Run `bun run gen-exports`** after adding or removing a component folder or
   a file under `src/expo`, `src/hooks`, `src/lib`, or `src/icons`. Never hand-edit the
   `exports` map. A component folder without an `index.ts` fails the script.
7. **Never wrap a React Native or Reanimated component with `withUniwind`.**
   `View`, `Text`, `Pressable`, `Animated.View` and friends already accept
   `className`. `withUniwind` is only for third-party components (`expo-image`,
   `expo-blur`), and a given component may only be wrapped once, in one file.

   *Central Icons is the one carve-out, and it is already spent.* `icon.tsx`
   wraps a local `IconGlyph` proxy that takes the glyph as **data**, so a single
   wrapper covers the whole two-thousand-icon set instead of one per glyph —
   still one component wrapped once, in one file. Do not wrap a Central Icon
   directly, do not wrap the proxy anywhere else, and do not add a second
   wrapper for `Svg`. See **Sizing** for why the wrapper has to exist at all.
8. **Native modules are peer dependencies, never dependencies.** Two copies of
   a native module register twice and break at runtime.
9. **`cn()` for every caller-supplied `className`, and `tv` from `lib/tv`.**
   Uniwind does not deduplicate conflicting utilities on its own. There are
   **two** mergers here and both need the semantic size tokens: `cn()` merges a
   caller's className through the `cn` package (shadcn-ui/cn — `createCn` from
   `cn/config`, tailwind-merge's semantics and output, no `clsx`), and `tv()`
   merges slots and variants through the compiled merge tables tailwind-variants
   v4 ships — no `tailwind-merge` at runtime, and `lib/tv` imports `createTV`
   from `tailwind-variants/config`, the only entry that takes `twMergeConfig`.
   `tailwind-merge` stays a dev dependency only: `cn.parity.test.ts` holds
   `cn()` to its output on every class literal in a `*.variants.ts`. A
   numeric variant key is written quoted (`"1": {…}`) and passed as
   `` `${n}` ``: v4's types drop numeric keys, leaving the axis typed
   `undefined`. Never import `tv` from
   `tailwind-variants` directly — a bare `tv` does not know what `button-md`
   is, drops `text-button-md` into tailwind-merge's text *colour* group, and
   silently strips the label's colour. `src/styles/tokens.ts` holds the one
   config both are built from.
10. **No `any`.** Discriminated unions over loose types.
11. **The token vocabulary is shadcn's, and a new token has to justify not
    being.** Every name shadcn defines is here, spelled the way shadcn spells it
    — `destructive`, not `danger` — so a theme written for a web app moves
    across as a copy rather than a translation. The package adds `elevated`,
    `tertiary`, `success` / `warning` / `info`, the `-soft` pairs, `overlay`
    and the `media` pair, which shadcn has no name for; each is **derived** from a token shadcn does
    define, so a pasted palette drags it along instead of leaving it on this
    package's defaults. Add a token only when nothing in shadcn's set carries
    the meaning, and derive it. `X-foreground` always means "content drawn on an
    `X` surface" — keep that meaning.
12. **Every component carries a `DelacourUI.`-prefixed `displayName`.** Not just
    compound roots — every part, every context provider, every internal leaf that
    renders. React DevTools reads `displayName || name`, so an unnamed component
    shows its private symbol (`ScreenNavbarTitle`) in every tree row, error stack
    and profiler entry instead of its place in the API
    (`DelacourUI.Screen.Navbar.Title`). The derivation and the two legal
    assignment forms are in **Compound component layout**;
    `src/display-name.test.ts` fails the build with the name of any component
    that lacks one.
13. **A change that moves a component's pixels recaptures its previews in the same
    branch.** An incremental `bun run previews` skips it, because the capture hash
    covers the demo and not this package. `bun run previews:affected` names the
    components; the `recapture-previews` skill is the procedure.
14. **Speech, loops and merged containers go through the shared hooks.** A component
    announces with `useAnnounce` / `useAnnouncement`, never `AccessibilityInfo`; a
    motion that never ends by itself asks `useLoopingMotion`; and a container that is
    one accessible element mirrors each inner control as an accessibility action,
    because a screen reader cannot reach inside it. Every announcing component takes an
    `announce` opt-out, and none sets a live region beside an announcement, which
    Android speaks twice. The reasons:
    [accessibility.md](../../.agents/rules/ui/accessibility.md).

## Sizing

Sizes are semantic tokens (`h-button-md`, `size-icon-md`), not raw utilities. An icon's size is a class;
a numeric size stays a prop, because Tailwind never compiles a runtime class. A new geometry token goes in
`tokens.css`, `theme.css`'s `@variant native` block and `styles/tokens.ts`. Tables, precedence and the
corner scale: [sizing.md](../../.agents/rules/ui/sizing.md).

## Theming

Components use semantic names (`bg-background`, `text-muted-foreground`), never a raw palette colour or a
`dark:` prefix. Where a prop needs a colour value, use `useThemeColor("destructive")` with the raw token
name, because `--color-*` does not exist at runtime. A new token goes in both variants of `theme.css` and
in its `@theme inline` block. The reasons: [theming.md](../../.agents/rules/ui/theming.md).

## Testing

`*.test.ts` holds pure logic and runs under `bun test`; `*.render.test.tsx` mounts a component and runs
under Jest (`bun run test:render`), because Bun cannot parse React Native's Flow source. Every component
has a render suite. Keep decisions in `*.variants.ts`, free of React Native imports, so `bun test` reaches
them. Layout, animation and real gestures are checked in `apps/playground` on a simulator. What each
package-wide check enforces: [testing.md](../../.agents/rules/ui/testing.md).

## Adding a component

1. `src/components/{name}/{name}.tsx`, plus an `index.ts` re-exporting the
   component and its types. A component with more than one styled part, or with
   a pure resolver, adds a `{name}.variants.ts` for its slotted `tv()`; a single
   styled element declares the `tv()` in its own file instead. A
   compound component adds one file per part, a `{name}.context.tsx` and a
   `{name}.types.ts` — see **Compound component layout**. Give every component
   in it a `DelacourUI.`-prefixed `displayName`, parts and providers included
   (rule 12).
2. Build interaction on `Pressable` — never on a bare `TouchableOpacity`.
3. Write the variant tests first where there is a `{name}.variants.ts` — that is
   the part `bun test` can reach. A colocated `tv()` has none, so state its rules
   in the doc comment and verify them on a simulator at step 7. `bun test` also
   fails with the name of any component still missing a `displayName`.
4. Write `{name}.render.test.tsx` — see [`src/test/AGENTS.md`](src/test/AGENTS.md).
   `bun test` fails by name until it exists.
5. Write `src/components/{name}/AGENTS.md` — what the component is, its file
   map, its axes, and the reasoning behind each decision that is not obvious
   from the source. Add its row to the **Components** table above. `bun test`
   fails by name until both exist. Match the neighbouring files: a bullet opens
   with a bold claim and then explains the failure it prevents.
6. `bun run gen-exports`.
7. Write its demos in `apps/playground/src/demos/{name}/`, list them in that
   folder's `index.ts`, and render them from
   `apps/playground/src/app/(components)/{name}.tsx` — a six-line `DemoGallery`
   shell. Add its row to `apps/playground/src/components-index.ts` and its glyph to
   `src/components/component-icons.ts`, and check it on a simulator. A demo is one
   file that becomes three things: the gallery section, the chrome-free capture
   frame and the published media — so the contract it has to satisfy is stricter than a
   gallery's was. It is written down in
   [`apps/playground/src/demos/AGENTS.md`](../../apps/playground/src/demos/AGENTS.md).
   `bun test` fails by name for a component with no demo.

   *A component with nothing to render skips this.* `DelacourProvider` has no
   demos and no row: the playground's own `_layout.tsx` is its harness and
   every route in the app renders downstream of it, which is a stronger check
   than a readout page could be. Name the routes that prove each layer instead —
   `/pressable` for the gesture root, `/screen/navbar` for the insets,
   `/screen/form` for the keyboard.

8. Mark four to six of those demos `capture`, one of them `hero`, and run
   `bun run previews` from the repo root to photograph them. That is what puts
   the component on the documentation site; a component with no captured demo
   shows a placeholder on the components index.

   Every later change that alters how it looks recaptures them again, in the
   same branch (rule 13).

## Compound component layout

One file per part; the root ends in a single `Object.assign` that names every slot and the
`displayName`: [compound-components.md](../../.agents/rules/ui/compound-components.md).

## The registry

The `delacour` CLI copies this source into other projects, `AGENTS.md` files included. A new component
needs an `ITEM_META` entry and a new npm import a `PACKAGE_INSTALL` entry, both in
`packages/cli/src/registry/config.ts`; then run `bun --filter delacour run registry:build` and commit
`registry/`. Shipped text names neither Bun nor a test file. Details, consuming from an app and the npm
channel: [registry-and-publishing.md](../../.agents/rules/ui/registry-and-publishing.md).
