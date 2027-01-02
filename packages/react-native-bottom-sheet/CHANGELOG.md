# @delacour/react-native-bottom-sheet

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

### Patch Changes

- [#436](https://github.com/delacournz/delacour-ui/pull/436) [`d350b10`](https://github.com/delacournz/delacour-ui/commit/d350b10b7a1cf867220c23b4af3f12dbbb2dfb49) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Fix a bottom sheet that kept its old height, or closed itself, when its content grew while it was opening

  - A sheet whose snap points move during an animation now goes on to the new height once the animation ends. Before, it
    stayed at the old height and cut its content off.
  - Content that more than doubled during the opening no longer makes the sheet report itself closed, call `onClose` and
    unmount.

- [#427](https://github.com/delacournz/delacour-ui/pull/427) [`fbf2e0e`](https://github.com/delacournz/delacour-ui/commit/fbf2e0e92145f8b9c2144cb1746fe97ba3f004fb) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Block touches under a clear `BottomSheet.Overlay` on Android

  With no colour on the overlay (`bg-transparent`), or `opacity={0}`, a tap beside the sheet also pressed a Gesture Handler row behind
  it. The overlay now blocks in any colour and at any opacity, with `pressBehavior="none"` too. `enableTouchThrough` still lets touches
  through.

  On iOS, an overlay at `opacity={0}` now blocks touches as well, where they used to reach the app. iOS sends it no press,
  so a tap there does not close the sheet: use `bg-transparent` for a clear overlay that does.

- [#415](https://github.com/delacournz/delacour-ui/pull/415) [`8475973`](https://github.com/delacournz/delacour-ui/commit/84759738b4653b10120815ad4661cad95a2aca60) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Fix a crash on Android when a sheet's scrollable mounted

  The scroll lock animated `decelerationRate` with the string `"normal"`, which Android cannot cast from an
  animated prop. It is now always a number.

- [#418](https://github.com/delacournz/delacour-ui/pull/418) [`c5fcc7f`](https://github.com/delacournz/delacour-ui/commit/c5fcc7f531d88cfbe56c11feb6fed44fe7aca04e) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Call a callback ref with `null` on unmount even when another ref on the same view returns a cleanup function

  The sheet's parts join your ref with their own. Once any of them returned a cleanup, a plain callback ref beside it was
  never told that the view had gone.

- [#418](https://github.com/delacournz/delacour-ui/pull/418) [`c5fcc7f`](https://github.com/delacournz/delacour-ui/commit/c5fcc7f531d88cfbe56c11feb6fed44fe7aca04e) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Open a sheet whose `Content`, `Handle` or sticky `Footer` is given an `onLayout`

  The handler replaced the part's own measurement, so the sheet waited for a height that never came and stayed shut. It is
  now called beside the measurement, on every layout.

## 0.11.0

### Minor Changes

- [#351](https://github.com/delacournz/delacour-ui/pull/351) [`bb0fea1`](https://github.com/delacournz/delacour-ui/commit/bb0fea160465c81a658b2412ad4dff5aba2ec0bc) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - BottomSheet is a modal surface for screen readers whenever it is open, with or without an `Overlay`. VoiceOver's escape scrub closes a dismissible sheet from anywhere in the panel (it was only on the handle, and closed a non-dismissible sheet there). Once the sheet settles open, focus moves to its `Title` (or the panel), and once it settles closed, back to the `Trigger` that opened it. `Trigger` reports `expanded` while open. Only the top sheet of a host holds focus. A new root `modal` prop (default `true`) opts a persistent sheet out, and an `Overlay` with `enableTouchThrough` makes the sheet non-modal on its own.

### Patch Changes

- [#387](https://github.com/delacournz/delacour-ui/pull/387) [`4e8701e`](https://github.com/delacournz/delacour-ui/commit/4e8701e74fc19f0877b4e27620a1b4e3bb660778) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Screen-reader fixes from device verification:

  - `Pressable` with `accessible={false}` no longer exposes a `button` role, state or `activate` / `longpress` actions, and defaults `importantForAccessibility` to `"no"`. TalkBack stopped on these as unnamed buttons. This changes `Field`'s row, `Input.Group`'s box (and so `NumberInput`, `SearchBar`), `TagInput`'s box and `Post`'s card on Android: each is now skipped, and the control inside (or `Post`'s carrier) is the stop. A pressable `GridItem` or `Item` given `accessible={false}` loses its own `activate` / `longpress` the same way, so its press is touch-only; where it must stay reachable, keep the tile or row one stop and mirror its inner controls as named `accessibilityActions` instead.
  - `Field` keeps one row element for its whole life instead of swapping a `View` for a `Pressable` when a control registers, so its parts no longer remount. A `NumberInput`'s `Field.Error` is announced once instead of twice.
  - `Menu` returns focus to its trigger on Android once the activity window has regained focus from the `Modal`'s window.
  - `BottomSheet` returns focus to its trigger on Android once the app behind a modal sheet is visible to TalkBack again.

## 0.10.0

No changes in this release.

## 0.9.0

### Patch Changes

- [#346](https://github.com/delacournz/delacour-ui/pull/346) [`4f7eee0`](https://github.com/delacournz/delacour-ui/commit/4f7eee09f97e453e7026172b0d79c45d43ad1181) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - BottomSheet: a `Trigger` (or `ref.open()`) pressed while the sheet animates closed is no longer dropped. The sheet turns round and animates back open at once, instead of waiting for the close to settle. A swipe, an overlay press or `Close` left `isOpen` true until the settle, so the open was read as a no-op.

## 0.8.0

No changes in this release.

## 0.7.0

### Patch Changes

- [#323](https://github.com/delacournz/delacour-ui/pull/323) [`afd4cbf`](https://github.com/delacournz/delacour-ui/commit/afd4cbfcd72bdad0e5a639995bac8f65240730a0) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - The sheet's Android back listener no longer re-subscribes when its methods change. An inline `onOpenChange` changed them on every parent render, and because `BackHandler` calls the newest listener first, the sheet's listener moved ahead of an overlay opened over it.

## 0.6.0

### Patch Changes

- [#298](https://github.com/delacournz/delacour-ui/pull/298) [`664fb88`](https://github.com/delacournz/delacour-ui/commit/664fb88eab85d6825ac04a4e0b2666629edfa9e2) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - `asChild` keeps the handler it donates when the child forwards an unset one. `<BottomSheet.Trigger asChild><Button onPress={maybe} /></BottomSheet.Trigger>` with `maybe` undefined now opens the sheet; before, the child's `undefined` replaced the trigger's `onPress`.

## 0.3.0

### Minor Changes

- [#278](https://github.com/delacournz/delacour-ui/pull/278) [`d2c5481`](https://github.com/delacournz/delacour-ui/commit/d2c54818db2e1348dfd97596d995324c8e60cd57) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - `BottomSheet` takes `keyboardLiftLimit="highestSnapPoint"`: the keyboard lifts the sheet no higher than its highest snap point, so a sheet resting there holds still and its body shrinks by the keyboard instead. `Combobox` opens at its full height with it, so its sheet no longer opens half-height, jumps up when the search field's keyboard rises, and drops back as the keyboard leaves on close. `resolveComboboxSheetHeight` takes only `topInset` and `windowHeight` now.

- [#262](https://github.com/delacournz/delacour-ui/pull/262) [`9876ccb`](https://github.com/delacournz/delacour-ui/commit/9876ccbfd6e9dffe801c8c1269cd58818dd4e44f) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - `BottomSheet` takes `keyboardLiftLimit`. Set to `"maxDynamicContentSize"`, a sheet sized to its content is lifted by a keyboard only as far as its cap, decided on the UI thread from the keyboard's first frame. `Select` opts in, so a searchable select no longer shoots to the top of the screen when the keyboard opens and then settles back to its cap.

### Patch Changes

- [#269](https://github.com/delacournz/delacour-ui/pull/269) [`16f8413`](https://github.com/delacournz/delacour-ui/commit/16f8413724b5468cc2d22a9391ee8a43b9fbc7be) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - `Combobox` keeps its keyboard up while the results scroll; only a drag that carries the sheet down, or a close, puts it away. The sheet's scrollables now take a caller's `keyboardDismissMode` instead of always using `interactive`.

- [#284](https://github.com/delacournz/delacour-ui/pull/284) [`839fdc5`](https://github.com/delacournz/delacour-ui/commit/839fdc5c9547835ffe59304f847db1d207e2ab84) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Components no longer pass dependency arrays to Reanimated's `useAnimatedStyle`, `useDerivedValue`, `useAnimatedReaction` and `useAnimatedScrollHandler`. Reanimated ignores them on native and warned once per app in development: "Dependencies should only be used on the web and are always ignored on native". Nothing changes at runtime; the worklets still rebuild from their closures.

## 0.2.0

### Minor Changes

- [#226](https://github.com/delacournz/delacour-ui/pull/226) [`c6f3e76`](https://github.com/delacournz/delacour-ui/commit/c6f3e76b1f0a421d09107793dea1acfcb3c18361) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Move to Expo SDK 58: React Native 0.88, React 19.3, Gesture Handler 3

  The peer floors are now `react-native >=0.88` and `react-native-gesture-handler >=3.3`. React Native
  0.88 types its components through the strict API by default, so every ref is typed as the host
  instance it receives — `ViewInstance`, `TextInputInstance`, `ScrollViewInstance` — rather than as
  the component, and `ScreenScrollViewRef` is now `ScrollViewInstance`. Those types do not exist
  before 0.88. The sheet's and the drawer's pans keep the builder API under Gesture Handler 3's
  `LegacyPanGesture` type. The CLI's
  `verify:expo` scaffolds against SDK 58.

## 0.1.0

### Minor Changes

- [#116](https://github.com/delacournz/delacour-ui/pull/116) [`e9ef1d4`](https://github.com/delacournz/delacour-ui/commit/e9ef1d4055a8159c5edab24658d03bedd6057b6f) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - First alpha of `@delacour/react-native-bottom-sheet`, the headless bottom sheet engine `@delacour/react-native-ui`'s `BottomSheet` is built on. Snap points and dynamic sizing in height space, handle, content and scrollable pans, over-drag, pan-down-to-close, a backdrop, keyboard behaviours driven by `react-native-keyboard-controller`, a sticky footer counted in the dynamic snap point, `ScrollView` / `FlatList` / `SectionList` bodies, a teleport portal with `BottomSheetProvider` and `BottomSheet.Host`, detached sheets, a typed step machine (`defineSheetMachine`, `BottomSheet.Steps`), an imperative ref and worklet haptic callbacks. Pure geometry ships from `./core`. No `className`, no tokens; Fabric only.

- [#118](https://github.com/delacournz/delacour-ui/pull/118) [`77e6f73`](https://github.com/delacournz/delacour-ui/commit/77e6f73efca451681d4a34c83825f7f0c0865564) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Detents are snap points everywhere, matching the `snapPoints` prop. `DetentSpec` is `SnapPointSpec`, `onDetentHaptic` is `onSnapPointHaptic`, `useBottomSheetAnimated()`'s `detents` is `snapPoints`, the internal `detentCount` is `snapPointCount`, and the core helpers follow (`normalizeSnapPoints`, `parseSnapPoint`, `dynamicSnapPoint`, `crossedSnapPoint`, `snapPointUnder`). The handle's accessibility value reads "Snap point 1 of 2". The docs page moves to `/docs/bottom-sheet/snap-points`.

### Patch Changes

- [#120](https://github.com/delacournz/delacour-ui/pull/120) [`033b774`](https://github.com/delacournz/delacour-ui/commit/033b7743238fbdc3fa2aef46f1c2613cf78f4a5f) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Add `OverlayProvider`, the layer every overlay is drawn on

  `@delacour/react-native-ui/overlay` mounts the one teleport host that overlays and bottom sheets
  share, and a registry that orders them in bands — every overlay above every sheet, an anchored
  panel above the dialog that opened it, a toast above both — and gives Android's back button to the
  topmost overlay only. `Overlay.Portal`, `Overlay.Scrim`, `useOverlayPresence` (keeps an overlay
  mounted through its exit animation) and `useOverlayBackHandler` are exported for building more.
  `BottomSheetProvider` now detects an `OverlayProvider` above or below it and mounts teleport's
  provider only once; the engine's provider takes `hasPortalProvider` to make that possible.
  `bunx delacour add overlay` copies it into a project.
