# @delacour/react-native-charts

## 0.12.0

### Minor Changes

- [#114](https://github.com/delacournz/delacour-ui/pull/114) [`7c2760e`](https://github.com/delacournz/delacour-ui/commit/7c2760e5dbca0b332c4f7191c0c27770675253a6) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Move every gesture to Gesture Handler 3's hooks, on Expo SDK 58

  All three libraries now need `react-native-gesture-handler` 3 or newer — the version Expo SDK 58 bundles —
  and their peer range says so. Every gesture in `react-native-ui` — `Pressable`, `Switch`, `Slider`, `Rating`, `Tabs`,
  `Carousel`, `Calendar`, `Compare`, `ColorPicker`, `ContextMenu`, `Drawer`, `FlipCard`, `Flow`, `ImageViewer`,
  `Marquee`, `Menu`, `NumberInput`, `Planner`, `ProgressButton`, `SectionRail`, `Signature`, `Sketch`,
  `SlideButton`, `Sortable`, `SplitView`, `Splitter`, `StackCard`, `Swipe`, `Toast` and `CircularText` — the chart
  scrub and the pie's slice tap, and the bottom-sheet engine's handle and content pans, are built on Gesture
  Handler 3's hooks (`usePanGesture`, `useTapGesture`, `useLongPressGesture`, `usePinchGesture`, `useManualGesture`
  and the `useSimultaneousGestures` / `useExclusiveGestures` / `useCompetingGestures` compositions) instead of the `Gesture.Pan()` builder.
  What you see and feel is unchanged, with one fix: a press whose tap is cancelled — the finger slid off, or another gesture won — no longer fires
  `onPress`.

  Two public types change with it:

  - `useTabsMotion().panGesture` is a Gesture Handler 3 `PanGesture`. Relate a horizontal scroller inside a
    panel to it with the hook API:

    ```diff
    - const native = useMemo(() => Gesture.Native().blocksExternalGesture(panGesture), [panGesture]);
    + const native = useNativeGesture({ block: panGesture });
    ```

  - `useScrubGesture({ blocks })` takes a Gesture Handler 3 gesture, and returns a `PanGesture` (or `null`).
  - `Calendar`'s `yearListBlocksGesture` takes a Gesture Handler 3 `PanGesture` — the bottom-sheet engine's
    `pans.content`, as `DatePicker` already passes it.
  - `Input.Group` takes a `testID`, set on its box. A `Pressable`'s tap is `${testID}-press` to Gesture
    Handler's test utilities, so a render test can press a touch-only row or box.
  - The bottom-sheet engine's `SheetPans` are `PanGesture`s, and its scrollables relate to the content pan with
    `useNativeGesture({ simultaneousWith })`.

## 0.11.0

### Minor Changes

- [#396](https://github.com/delacournz/delacour-ui/pull/396) [`2deaad1`](https://github.com/delacournz/delacour-ui/commit/2deaad1d5a216d7cf4c8bc8e016c3636c7f4f931) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Charts take a secondary y axis. In `@delacour/react-native-ui`, `yAxisId="secondary"` on `Chart.Line`, `Chart.Area`, `Chart.Bar` or `Chart.Scatter` measures that series on its own scale, and `<Chart.YAxis yAxisId="secondary" />` labels it opposite the primary; its ticks land on the primary's gridlines. `Chart.YAxis` takes `formatLabel`, which the tooltip and the screen-reader summary also use to print that axis' series, and `Chart`'s `domain` takes `secondaryY`. In `@delacour/react-native-charts`, `CartesianChart` takes `secondaryYAxis` (`keys`, `domain`, `includeZero`, `tickPadding` and the axis options), publishes `secondaryYScale`, `secondaryYTicks`, `secondaryYLabels` and `yAxisOf` on the context, and `ChartYAxis` takes `axis="secondary"`; `core` exports `tickFractions`, `alignTickValues`, `niceAlignedDomain`, `planSecondaryAxis`, `placeYAxes`, `resolveYAxisBinding` and `valueScaleOf`. A stacked key or a horizontal chart on the secondary axis throws.

- [#374](https://github.com/delacournz/delacour-ui/pull/374) [`37ed339`](https://github.com/delacournz/delacour-ui/commit/37ed3397e40093d011b977cb69641c8894587d4a) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Charts are readable by a screen reader. `Chart` is one accessibility element: an image named by a generated summary — the x range, then each series' lowest, highest and latest value — or, when a `Chart.Tooltip` is placed, an adjustable whose increment and decrement step one datum at a time, moving the tooltip and cursor and reporting the tooltip's readout as its value. `PieChart` is an image named by each slice's share, or, when it is selectable, a summary plus one button per slice that VoiceOver and TalkBack can select. Both take `accessibilityLabel` to replace the summary and `accessible={false}` to leave the tree; `Kpi.Sparkline` now passes `accessible={false}` to its inner chart so it stays one element. A series can be dashed — `dash: [on, off]` on its config entry, or `Chart.Line dash` (`false` for solid) — and `Chart.Legend` draws that series' swatch dashed, so series are told apart by more than colour; legend swatches are hidden from assistive technology. The pure helpers `resolveChartSummary`, `resolveChartReadout` and `stepChartIndex` live in the chart folder. In `@delacour/react-native-charts`, `ChartScrubState` gains `focus`: write a datum index to it and the chart moves the scrub there as a touch would (`useScrubFocus`, mounted by `CartesianChart`); `ChartLine` takes `dash`, with the cap's reach taken out of each dash (`dashIntervals`).

### Patch Changes

- [#393](https://github.com/delacournz/delacour-ui/pull/393) [`fa7616c`](https://github.com/delacournz/delacour-ui/commit/fa7616c00243f6ded6235580b99a7d14ff86a278) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - A y axis on the right now reserves its labels' measured width on the right, and nothing on the left. `CartesianChart`'s `yAxis` takes `side` (`"left"`, `"right"` or `"both"`) and `tickPadding`, and `ChartYAxis` draws on that side by default; `Chart` reads each placed `Chart.YAxis`'s `side`, so one on each side reserves both. `resolveAxisGutters` takes `yAxes`, a per-side map of measured labels, for two axes with different labels; `resolveYAxisReservation` and `yAxesOnSides` are new in `@delacour/react-native-charts/core`.

## 0.10.0

No changes in this release.

## 0.9.0

No changes in this release.

## 0.8.0

No changes in this release.

## 0.7.0

No changes in this release.

## 0.6.0

No changes in this release.

## 0.2.0

### Minor Changes

- [#251](https://github.com/delacournz/delacour-ui/pull/251) [`73b5b90`](https://github.com/delacournz/delacour-ui/commit/73b5b903a690078dc31764102e57dd64861e309c) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Move to `react-native-skia` 3, the package `@shopify/react-native-skia` was renamed to. The optional `react-native-skia` peer replaces `@shopify/react-native-skia` and needs `>=3.7.3`, which needs Android `minSdkVersion` 26. `Sketch`'s `toPNG()` renders on `Skia.Surface.MakeRaster`.

### Patch Changes

- [#251](https://github.com/delacournz/delacour-ui/pull/251) [`73b5b90`](https://github.com/delacournz/delacour-ui/commit/73b5b903a690078dc31764102e57dd64861e309c) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Fix Skia canvases — `Chart`, `Flow`, `SectionProgress`, `Signature`, `Sketch`, `Tour` — that came up blank after a JS reload (the dev menu's, or `Updates.reloadAsync` after an OTA update) until something re-rendered them. `react-native-skia` 3.7.3 allocates canvas ids natively, unique for the life of the process, so the optional `react-native-skia` peer now needs `>=3.7.3`.

## 0.1.0

### Minor Changes

- [#48](https://github.com/delacournz/delacour-ui/pull/48) [`04bc15b`](https://github.com/delacournz/delacour-ui/commit/04bc15b32e86416bf32f4cece2fdf4e6af495f5b) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Publish the libraries under the `@delacour` org

  `delacour-react-native-ui` is now `@delacour/react-native-ui`, and `delacour-react-native-charts` is now
  `@delacour/react-native-charts`. The old names are deprecated and take no further versions. (Both were briefly spelled
  `@delacour/native-ui` and `@delacour/charts` in this repository; neither reached npm, so the line
  above is the whole story for anyone installing.) Nothing about the
  components changed — swap the package and the import prefix:

  ```bash
  bun remove delacour-react-native-ui delacour-react-native-charts
  bun add @delacour/react-native-ui@alpha @delacour/react-native-charts@alpha
  ```

  ```diff
  - import { Button } from "delacour-react-native-ui/button";
  + import { Button } from "@delacour/react-native-ui/button";
  ```

  and in `global.css`, `@import '@delacour/react-native-ui/styles';`.

  The CLI keeps its name. `delacour add chart` now installs `@delacour/react-native-charts`.

- [#22](https://github.com/delacournz/delacour-ui/pull/22) [`16175b8`](https://github.com/delacournz/delacour-ui/commit/16175b800122c5732bcff0673aebbb3f7450ca80) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Add bar, scatter, candlestick and pie charts, stacked areas and horizontal bars

  **`@delacour/react-native-charts`** gains four marks and a second root. `ChartBar` draws
  one bar per datum on a cubic-cornered rect path, so a corner radius animates
  without snapping; sibling bars share a step and bars naming one `stackId`
  stack in data space, so the y domain covers the running totals rather than
  the tallest series. `ChartArea` takes the same `stackId`. `ChartScatter` is
  one Skia path per series, and `ChartCandlestick` draws every candle through every sentiment
  path so a colour flip is a morph rather than a cut. `orientation="horizontal"`
  swaps the axis roles at the model, so bars grow rightward from a category
  axis. `PolarChart` is the new root, with `PieSlices` on a fixed-verb path
  that morphs between any two data sets and a scrub-free tap that resolves a
  slice index. `@delacour/react-native-charts/core` exports the bar, scatter, candle and
  slice geometry alongside the scales.

  **`@delacour/react-native-ui/chart`** skins all of it. `Chart.Bar`, `Chart.Scatter`
  and `Chart.Candlestick` join `Chart.Line` and `Chart.Area`; bars group by
  being siblings, stack by sharing a `stackId`, round their value end from
  `--radius`, and take `labels`. Candles borrow `success`, `destructive` and
  `muted-foreground` for their sentiment. Over bars or candles `Chart.Tooltip.X`
  becomes a band one step wide. `PieChart` is a second root — `PieChart.Slice`,
  `.Label`, `.Center`, `.Tooltip` and `.Legend` — whose categories are its rows,
  with `innerRadius` for a donut and a tap-driven readout.

  Series colours now dedupe before the theme lookup, so twenty slices walking
  the five-token ramp resolve five tokens rather than throwing past the eighth.

  The CLI's chart registry item picks up the new files and names the new marks
  in its description.

- [#53](https://github.com/delacournz/delacour-ui/pull/53) [`f05da78`](https://github.com/delacournz/delacour-ui/commit/f05da7876dcf7b63a99c3ec18dfe47f9d50c6657) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Name both libraries for what they are

  `@delacour/react-native-ui` and `@delacour/react-native-charts` — the names they published under
  before the scope, with the `delacour-` prefix traded for `@delacour/` rather than dropped. Every
  subpath keeps its spelling (`@delacour/react-native-ui/button`, `@delacour/react-native-charts/core`),
  so only the package half of an import changes.

  The pair now matches: the charts package was briefly `@delacour/charts`, which did not say React
  Native and did not sit beside its sibling. Neither intermediate spelling reached npm.

  The CLI stays `delacour`, unscoped, because it is the thing people type:
  `bunx delacour@alpha add button`.

  `@types/react` is pinned in the workspace catalog as part of this: four packages declared three
  different ranges, so two copies were always installed and only hoisting order decided which reached
  the root. The rename changed that order, split `Ref` types across two copies and collapsed every
  `ComponentRef<typeof Animated.View>` to `never`.

- [#22](https://github.com/delacournz/delacour-ui/pull/22) [`16175b8`](https://github.com/delacournz/delacour-ui/commit/16175b800122c5732bcff0673aebbb3f7450ca80) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Add charts: a headless Skia engine, and the `Chart` component that skins it

  **`@delacour/react-native-charts` is new** — a token-free charting engine for React Native,
  drawn with Skia, animated with Reanimated and driven by Gesture Handler. It
  ships `CartesianChart` with `Line`, `Area`, `Grid` and both axes, a scrub whose
  dot rides the drawn curve rather than hopping between data points, and path
  morphing that never falls back to snapping. `@delacour/react-native-charts/core` is every
  scale, tick, curve and solver in it, importable with no Skia in the module graph.

  **`@delacour/react-native-ui/chart`** is that engine wearing the theme. A shadcn-shaped
  `config` names each series and assigns `--chart-1` … `--chart-5` by position, so
  a call site writes `<Chart.Line yKey="revenue" />` and never a colour. Parts are
  placed rather than configured: `Chart.Grid`, `Chart.Line`, `Chart.Area`,
  `Chart.XAxis` and `Chart.YAxis` draw into the canvas, while `Chart.Tooltip` and
  `Chart.Legend` are React Native views layered over and under it.

  Also new: `--spacing-chart-sm/md/lg`, because a canvas has no intrinsic height
  and a dashboard's rows only line up if every chart agrees on one.

  **This needs a dev-client rebuild.** `@shopify/react-native-skia` is a native
  module and is new to the workspace — run `expo prebuild --clean` and rebuild
  before running the playground.

  The CLI learns two things: how to install a Skia-backed component, and that
  `@delacour/react-native-charts` publishes to the `alpha` tag while this repository is in pre
  mode, since a bare `bun add` of it would resolve `latest` and find nothing.

### Patch Changes

- [#72](https://github.com/delacournz/delacour-ui/pull/72) [`cc9fb6a`](https://github.com/delacournz/delacour-ui/commit/cc9fb6afb7e2e4babe83653a9bf38c3278fc9c25) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - List every native peer in the install command. The charts README's `expo install` line named only Skia, and `delacour add chart` skipped Gesture Handler — the scrub and the pie's tap then never fire, with no error.

- [#73](https://github.com/delacournz/delacour-ui/pull/73) [`e76311f`](https://github.com/delacournz/delacour-ui/commit/e76311f8a8f9ff6956bca6aa8361fb7ac2856cbe) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - `ChartCursorLine` draws again. The rule resolved its position through a nested worklet helper and never appeared on device — in a bare scrub and in every themed `Chart.Tooltip` crosshair — while `ChartCursorDot` did. It now reads the scrub inline.

- [#29](https://github.com/delacournz/delacour-ui/pull/29) [`840a3af`](https://github.com/delacournz/delacour-ui/commit/840a3af7e5dc4f0c0d98ee88a8e3fa9742406e5f) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Let `useSystemFont(undefined, size)` fall through to the platform font

  `matchFont` spreads the style it is given over its own defaults, so passing
  `fontFamily: undefined` erased the default instead of deferring to it and
  threw "Value is undefined, expected a String" from inside Skia. The key is now
  omitted when no family is given, which is what the documentation had always
  shown.

## 0.1.0-alpha.5

### Patch Changes

- [#72](https://github.com/delacournz/delacour-ui/pull/72) [`cc9fb6a`](https://github.com/delacournz/delacour-ui/commit/cc9fb6afb7e2e4babe83653a9bf38c3278fc9c25) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - List every native peer in the install command. The charts README's `expo install` line named only Skia, and `delacour add chart` skipped Gesture Handler — the scrub and the pie's tap then never fire, with no error.

- [#73](https://github.com/delacournz/delacour-ui/pull/73) [`e76311f`](https://github.com/delacournz/delacour-ui/commit/e76311f8a8f9ff6956bca6aa8361fb7ac2856cbe) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - `ChartCursorLine` draws again. The rule resolved its position through a nested worklet helper and never appeared on device — in a bare scrub and in every themed `Chart.Tooltip` crosshair — while `ChartCursorDot` did. It now reads the scrub inline.

## 0.1.0-alpha.4

### Minor Changes

- [#53](https://github.com/delacournz/delacour-ui/pull/53) [`f05da78`](https://github.com/delacournz/delacour-ui/commit/f05da7876dcf7b63a99c3ec18dfe47f9d50c6657) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Name both libraries for what they are

  `@delacour/react-native-ui` and `@delacour/react-native-charts` — the names they published under
  before the scope, with the `delacour-` prefix traded for `@delacour/` rather than dropped. Every
  subpath keeps its spelling (`@delacour/react-native-ui/button`, `@delacour/react-native-charts/core`),
  so only the package half of an import changes.

  The pair now matches: the charts package was briefly `@delacour/charts`, which did not say React
  Native and did not sit beside its sibling. Neither intermediate spelling reached npm.

  The CLI stays `delacour`, unscoped, because it is the thing people type:
  `bunx delacour@alpha add button`.

  `@types/react` is pinned in the workspace catalog as part of this: four packages declared three
  different ranges, so two copies were always installed and only hoisting order decided which reached
  the root. The rename changed that order, split `Ref` types across two copies and collapsed every
  `ComponentRef<typeof Animated.View>` to `never`.

## 0.1.0-alpha.3

### Minor Changes

- [#48](https://github.com/delacournz/delacour-ui/pull/48) [`04bc15b`](https://github.com/delacournz/delacour-ui/commit/04bc15b32e86416bf32f4cece2fdf4e6af495f5b) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Publish the libraries under the `@delacour` org

  `delacour-react-native-ui` is now `@delacour/react-native-ui`, and `delacour-react-native-charts` is now
  `@delacour/react-native-charts`. The old names are deprecated and take no further versions. Nothing about the
  components changed — swap the package and the import prefix:

  ```bash
  bun remove delacour-react-native-ui delacour-react-native-charts
  bun add @delacour/react-native-ui@alpha @delacour/react-native-charts@alpha
  ```

  ```diff
  - import { Button } from "delacour-react-native-ui/button";
  + import { Button } from "@delacour/react-native-ui/button";
  ```

  and in `global.css`, `@import '@delacour/react-native-ui/styles';`.

  The CLI keeps its name. `delacour add chart` now installs `@delacour/react-native-charts`.

## 0.1.0-alpha.2

### Patch Changes

- [#29](https://github.com/delacournz/delacour-ui/pull/29) [`840a3af`](https://github.com/delacournz/delacour-ui/commit/840a3af7e5dc4f0c0d98ee88a8e3fa9742406e5f) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Let `useSystemFont(undefined, size)` fall through to the platform font

  `matchFont` spreads the style it is given over its own defaults, so passing
  `fontFamily: undefined` erased the default instead of deferring to it and
  threw "Value is undefined, expected a String" from inside Skia. The key is now
  omitted when no family is given, which is what the documentation had always
  shown.

## 0.1.0-alpha.1

### Minor Changes

- [#22](https://github.com/delacournz/delacour-ui/pull/22) [`16175b8`](https://github.com/delacournz/delacour-ui/commit/16175b800122c5732bcff0673aebbb3f7450ca80) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Add bar, scatter, candlestick and pie charts, stacked areas and horizontal bars

  **`@delacour/react-native-charts`** gains four marks and a second root. `ChartBar` draws
  one bar per datum on a cubic-cornered rect path, so a corner radius animates
  without snapping; sibling bars share a step and bars naming one `stackId`
  stack in data space, so the y domain covers the running totals rather than
  the tallest series. `ChartArea` takes the same `stackId`. `ChartScatter` is
  one Skia path per series, and `ChartCandlestick` draws every candle through every sentiment
  path so a colour flip is a morph rather than a cut. `orientation="horizontal"`
  swaps the axis roles at the model, so bars grow rightward from a category
  axis. `PolarChart` is the new root, with `PieSlices` on a fixed-verb path
  that morphs between any two data sets and a scrub-free tap that resolves a
  slice index. `@delacour/react-native-charts/core` exports the bar, scatter, candle and
  slice geometry alongside the scales.

  **`@delacour/react-native-ui/chart`** skins all of it. `Chart.Bar`, `Chart.Scatter`
  and `Chart.Candlestick` join `Chart.Line` and `Chart.Area`; bars group by
  being siblings, stack by sharing a `stackId`, round their value end from
  `--radius`, and take `labels`. Candles borrow `success`, `destructive` and
  `muted-foreground` for their sentiment. Over bars or candles `Chart.Tooltip.X`
  becomes a band one step wide. `PieChart` is a second root — `PieChart.Slice`,
  `.Label`, `.Center`, `.Tooltip` and `.Legend` — whose categories are its rows,
  with `innerRadius` for a donut and a tap-driven readout.

  Series colours now dedupe before the theme lookup, so twenty slices walking
  the five-token ramp resolve five tokens rather than throwing past the eighth.

  The CLI's chart registry item picks up the new files and names the new marks
  in its description.

- [#22](https://github.com/delacournz/delacour-ui/pull/22) [`16175b8`](https://github.com/delacournz/delacour-ui/commit/16175b800122c5732bcff0673aebbb3f7450ca80) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Add charts: a headless Skia engine, and the `Chart` component that skins it

  **`@delacour/react-native-charts` is new** — a token-free charting engine for React Native,
  drawn with Skia, animated with Reanimated and driven by Gesture Handler. It
  ships `CartesianChart` with `Line`, `Area`, `Grid` and both axes, a scrub whose
  dot rides the drawn curve rather than hopping between data points, and path
  morphing that never falls back to snapping. `@delacour/react-native-charts/core` is every
  scale, tick, curve and solver in it, importable with no Skia in the module graph.

  **`@delacour/react-native-ui/chart`** is that engine wearing the theme. A shadcn-shaped
  `config` names each series and assigns `--chart-1` … `--chart-5` by position, so
  a call site writes `<Chart.Line yKey="revenue" />` and never a colour. Parts are
  placed rather than configured: `Chart.Grid`, `Chart.Line`, `Chart.Area`,
  `Chart.XAxis` and `Chart.YAxis` draw into the canvas, while `Chart.Tooltip` and
  `Chart.Legend` are React Native views layered over and under it.

  Also new: `--spacing-chart-sm/md/lg`, because a canvas has no intrinsic height
  and a dashboard's rows only line up if every chart agrees on one.

  **This needs a dev-client rebuild.** `@shopify/react-native-skia` is a native
  module and is new to the workspace — run `expo prebuild --clean` and rebuild
  before running the playground.

  The CLI learns two things: how to install a Skia-backed component, and that
  `@delacour/react-native-charts` publishes to the `alpha` tag while this repository is in pre
  mode, since a bare `bun add` of it would resolve `latest` and find nothing.
