# @delacour/react-native-ui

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

- [#433](https://github.com/delacournz/delacour-ui/pull/433) [`df4e881`](https://github.com/delacournz/delacour-ui/commit/df4e881ee4a2f2e6683ccb999d619094b390b1f6) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Add `hideOnScroll` and `hasBorder` to `Screen.Navbar`, and an app-wide back for `Screen.Navbar.BackButton`

  - `hideOnScroll` slides the bar away as the page scrolls down and back on a small scroll up, from
    anywhere in the page. It stays at the top, through a pull to refresh, on a page too short to scroll, and
    while a screen reader is on; under Reduce Motion it fades. `useScreen().navbar.offset` says how far it has
    slid, and `Screen.ScrollShadow` follows it.
  - `hasBorder={false}` removes the bar's bottom line.
  - `Screen.Navbar.BackButton`'s `onPress` is optional. Without one it calls `DelacourProvider`'s new `onBack`,
    so an app hands its router over once: `<DelacourProvider onBack={() => router.back()}>`.
    `NavigationBackProvider` and `useNavigationBack` do the same for part of an app.

- [#420](https://github.com/delacournz/delacour-ui/pull/420) [`aeb82a1`](https://github.com/delacournz/delacour-ui/commit/aeb82a1f97de8a5995f60059341cb2594c710568) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Add `NumberPad`: digits on the screen, for a dialler, a PIN entry or an amount

  Two layouts, `phone` with letters and `+` on a held `0`, and `numeric` with a backspace. Rows, keys, a backspace
  that repeats and then clears, action keys and a value display compose into any other arrangement. Keys keep
  their press when the finger rolls off, can type as it lands with `fireOn="pressIn"`, and a connected keyboard
  types into the pad. `isMasked` keeps a PIN out of what is drawn and what a screen reader says.

- [#415](https://github.com/delacournz/delacour-ui/pull/415) [`8475973`](https://github.com/delacournz/delacour-ui/commit/84759738b4653b10120815ad4661cad95a2aca60) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Draw overlays, sheets and toasts above native modal screens

  A `BottomSheet`, `Dialog`, `Drawer`, `Select`, `Popover` or `toast` opened from an iOS route presented as
  `modal`, `fullScreenModal` or `formSheet` drew behind it, or not at all. Each now draws above it with nothing
  to write:

  - A `Screen` inside a native modal hosts the overlays opened from it, and so does an open `ImageViewer`.
  - On iOS toasts draw in the window layer `react-native-screens` provides, above every native modal, and stay up
    when the modal they were raised in closes.
  - A sheet opened from a dialog draws above that dialog, and so does a dialog opened from a sheet, however many
    are stacked and whatever closed in between.

  `Overlay.Host` is new, for a native modal with no `Screen` in it, such as a React Native `Modal`:

  ```tsx
  <Modal visible={isOpen}>
    <GestureHandlerRootView style={{ flex: 1 }}>
      <Overlay.Host>
        <Editor />
      </Overlay.Host>
    </GestureHandlerRootView>
  </Modal>
  ```

  A sheet needs `OverlayProvider` for this, as dialogs already do. An explicit `hostName` and
  `BottomSheet.Host` work as before.

- [#419](https://github.com/delacournz/delacour-ui/pull/419) [`ea0c46d`](https://github.com/delacournz/delacour-ui/commit/ea0c46d48a010b6c6a430df1dc93b0a828a0ccd0) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Let a `Pressable` keep its press when the finger rolls off, and fire on press-in

  `pressRetention="retain"` keeps a press whose finger has left the element, for small keys a fast thumb rolls
  off. `pressRetentionDistance` bounds how far it may travel. `fireOn="pressIn"` calls `onPress` as the finger
  lands. All three are off by default, so an existing pressable behaves as before.

- [#412](https://github.com/delacournz/delacour-ui/pull/412) [`318ea87`](https://github.com/delacournz/delacour-ui/commit/318ea87c49718ad46eb6fdc0e6fd8dfc5d293bdd) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Add `Screen.BottomInsetProvider`, so screens clear a bar drawn outside them

  A floating tab bar drawn by a navigator's layout sits over every `Screen` and inside none, so nothing
  measured it and each screen needed its own padding. Whoever draws the bar now publishes what it occupies:

  ```tsx
  <Screen.BottomInsetProvider height={barHeight}>
    <Slot />
  </Screen.BottomInsetProvider>
  ```

  `height` is a number, or a shared or derived value for a bar that hides. The scrollables, `Screen.View`,
  `Screen.Footer`, `Screen.ScrollShadow` and `Screen.ChatList` follow it on the UI thread, and it is never
  added to an open keyboard. The nearest provider wins, and `height={0}` opts a screen out. With no
  provider nothing changes.

  `useScreenBottomInset()` reads the value for a scrollable of your own, with `resolveBottomEdge` and
  `resolveBottomObstruction` for the arithmetic. `useScreenBottomEdge()` is the same for a list the keyboard
  lifts, and holds still while the keyboard is up.

### Patch Changes

- [#428](https://github.com/delacournz/delacour-ui/pull/428) [`11571b9`](https://github.com/delacournz/delacour-ui/commit/11571b95dca7172cb757f6840d5afaf1431d58c1) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Let TalkBack read the text in a labelled field

  On Android a field with an `accessibilityLabel`, or a `Field.Label`, was read as its name only: "Email. Edit box",
  whatever it held. TalkBack now reads the text first and the name after it. This covers `Input`, `Textarea`, `SearchBar`,
  `TagInput`, `Feedback.Field`, `BottomSheet.TextInput`, `ColorPicker.Input`, `MarkdownEditor.Input`, the text answers in
  `Questionnaire`, and the searches in `Select` and `Combobox`, whether the name comes from a label or an `aria-label`. iOS
  is unchanged.

  On Android the name is now the field's hint while it holds text or shows a placeholder, so a test that finds the field
  by its label there should use its `testID`.

- [#422](https://github.com/delacournz/delacour-ui/pull/422) [`e2b9f0d`](https://github.com/delacournz/delacour-ui/commit/e2b9f0df2f72ff5044b36924765394bc5eb36c39) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Draw medium and semibold text at its real weight on Android

  - Under the default theme, `font-medium` and `font-semibold` labels drew at regular on Android: buttons, tabs, item
    titles, navbar titles. React Native looks a named system family up as regular or bold only, so `--font-sans` and
    `--font-heading` no longer name one there. iOS is unchanged.
  - `delacour theme` writes the same, and replaces the `"sans-serif"` an earlier version wrote.
  - If your own CSS or `Uniwind.updateCSSVariables` sets either variable to `"sans-serif"` for Android, remove it.
  - `font-mono` and `font-serif` still draw 500 and 600 at regular on Android.

- [#429](https://github.com/delacournz/delacour-ui/pull/429) [`5977174`](https://github.com/delacournz/delacour-ui/commit/59771741248f55ee40e4572ea43119189eed0f46) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Ignore cancelled gestures in Menu, SectionRail and Planner, and fill a `ref` on Popover and Tooltip triggers

  - A tap on a `Menu` or `ContextMenu` row that is cancelled after it activates no longer plays the haptic, runs
    `onSelect` or closes the menu.
  - A cancelled tap on `SectionRail.Trigger` no longer opens the panel, and a cancelled scrub no longer commits the
    section under the finger.
  - A cancelled swipe on `Planner.Grid` settles back without changing the month.
  - A `ref` given to `Popover.Trigger` or `Tooltip.Trigger` is now filled, with `asChild` or without. The panel still
    opens at the trigger.

- [#427](https://github.com/delacournz/delacour-ui/pull/427) [`fbf2e0e`](https://github.com/delacournz/delacour-ui/commit/fbf2e0e92145f8b9c2144cb1746fe97ba3f004fb) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Block touches under a clear scrim on Android

  A tap outside a `Popover` closed it and also pressed a row behind it. `Dialog`, `Drawer` and `Popover` with a clear
  `scrimClassName` did the same. All of them now take the tap and pass nothing on.

- [#411](https://github.com/delacournz/delacour-ui/pull/411) [`517429b`](https://github.com/delacournz/delacour-ui/commit/517429b764f6d8dfbc234def24a96d383fc62237) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - `Screen.Footer` lets touches through around its content

  An `overlay` footer spans the screen, and its transparent margins took every touch: a row showing beside
  a narrow footer, such as the last messages beside a pill-shaped composer, could not be tapped or dragged from. The footer's
  own boxes are now `pointerEvents="box-none"`, so only its children take touches. A `static` footer is
  unchanged.

  Two props come with it:

  - `touchBandHeight` keeps a full-width strip that does take touches, measured up from the bottom edge of the
    footer's content, for a footer that wants a larger grab area than it paints.
  - `contentClassName` styles the footer's content box, to cap its width on a tablet:
    `contentClassName="w-full max-w-lg self-center"`.

- [#417](https://github.com/delacournz/delacour-ui/pull/417) [`08741f9`](https://github.com/delacournz/delacour-ui/commit/08741f9d69b4a4781b1fe2181a5612e1e2a75d2c) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Fix Radio, Checkbox and ToggleButton wiring

  - A disabled `Radio` looks disabled: its ring and its label fade, alone, as one member, or in a disabled group.
  - `Radio` no longer declares `defaultSelected`. It was never read, so nothing changes at runtime, but code that passed
    it to a lone `Radio` no longer type checks: drive it with `isSelected` and `onSelected`.
    `Radio.Group`'s `defaultSelected` is unchanged.
  - Pressing the label of a `Field` around a `Checkbox.Group` no longer toggles one of its boxes. A `Field` around a
    single box inside the group still toggles that box.
  - A `detached` `ToggleButton.Group` passes `feedback` to its toggles. A toggle's own `feedback` wins.
  - A loading `ToggleButton` with `spinnerPlacement="only"` keeps the text of its `ToggleButton.Label` as its spoken
    name.
  - A loading `Button` or `ToggleButton` with `spinnerPlacement="only"` keeps its spoken name when its label mixes text
    with variables or numbers, as in `Continue with {name}`. It had no name at all.

- [#418](https://github.com/delacournz/delacour-ui/pull/418) [`c5fcc7f`](https://github.com/delacournz/delacour-ui/commit/c5fcc7f531d88cfbe56c11feb6fed44fe7aca04e) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Fix a dropped layout handler, an unreachable remove control, a leaked callback ref and stale announcements

  - `Accordion.Content` opens when it is given an `onLayout`, and calls it on every layout. Before, the handler
    replaced the panel's own measurement and the panel stayed closed. `Collapsible.Content`, `Calendar.Grid`,
    `ColorPicker.Area` and `Slider.Thumb` had the same fault and measure themselves again too.
  - `SlideButton` confirms on a full drag when it is given an `onLayout`, and a `FlipCard` with `trigger="swipe"` follows
    the finger. Before, the handler replaced their measurement and the drag did nothing.
  - A `Chip` with `onClose` and `accessible` but no press handler offers a `remove` accessibility action, as `Badge`
    does. Before, a screen reader could not remove it. `TagInput` now uses that action instead of adding its own.
  - A callback ref on a component that composes refs is called with `null` on unmount even when another ref on the same
    view returns a cleanup function.
  - `useAnnouncement` drops a message still waiting to be spoken when the message is cleared or `enabled` turns false,
    and no longer cancels a message another component queued under the same `key`.

- [#424](https://github.com/delacournz/delacour-ui/pull/424) [`de94c11`](https://github.com/delacournz/delacour-ui/commit/de94c113976c169ffda733e50c3b7cf33af563b1) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Grow a `Textarea` with its text inside `Input.Group`

  `autoGrow` did nothing in a group whose parent has a height of its own, such as a message composer at the foot of a
  screen: the field stayed at `rows` and scrolled. It now grows to `maxRows` there as it already did in a scroll view.
  A `className="flex-none"` added to work around it can be removed.

- [#421](https://github.com/delacournz/delacour-ui/pull/421) [`ae2403a`](https://github.com/delacournz/delacour-ui/commit/ae2403a1c3b31d8531e37b6b4faa230bc319baa3) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Keep the focus on a field when a sheet or a tour closes

  A field on the page that was given the focus as a `BottomSheet`, `Select` or `Tour` closed, in `onOpenChange` or after
  a pick, lost it at once and its keyboard with it, on iOS and Android. It now keeps both.

- [#423](https://github.com/delacournz/delacour-ui/pull/423) [`a03288a`](https://github.com/delacournz/delacour-ui/commit/a03288aa4d586421e6d599c1aade2b91767e65ec) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Fix NumberInput's steppers under VoiceOver, and its value after a refused change

  - A VoiceOver double-tap on a stepper now steps once through the stepper's own handler. Before, it fell back to a
    synthesised touch on the hold gesture, and the rotor offered an action called "activate".
  - When a controlled parent refuses a change, the next step starts from the value it kept. Before, steps went on from
    the refused value, so a parent holding 1 heard 2, then 3, then 4. A focused field also goes back to showing the
    value that was kept, and a refused entry can be typed again. A controlled parent must set `value` inside
    `onValueChange`: one that waits for a save first now counts as refusing, and quick steps start from the old value.

- [#417](https://github.com/delacournz/delacour-ui/pull/417) [`08741f9`](https://github.com/delacournz/delacour-ui/commit/08741f9d69b4a4781b1fe2181a5612e1e2a75d2c) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Stop `OtpInput` drawing the typed code a second time on Android

  The hidden field's text was drawn in black over the first cell, with `isMasked` on too.

- [#430](https://github.com/delacournz/delacour-ui/pull/430) [`4f84c5a`](https://github.com/delacournz/delacour-ui/commit/4f84c5aab01b71e1eaaf1880feeafcc63f6bbabe) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Draw a `Screen`'s scroll area in an iOS form sheet

  A `Screen` with a scrollable, in a route presented as a `formSheet`, showed its navbar and footer with nothing between
  them on iOS. The scroll area now fills the space and scrolls.

- [#431](https://github.com/delacournz/delacour-ui/pull/431) [`25ad9da`](https://github.com/delacournz/delacour-ui/commit/25ad9dae87a61be6fa76daee6d9b2dcf771299c9) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Answer a screen reader's double-tap on every control that has a gesture of its own

  A double-tap that nothing answers is not lost: iOS and Android both turn it into a touch at the centre of the
  control. On a control that slides or draws, that touch changed something.

  - `Rating.Stars`, `ColorPicker.Area`, `ColorPicker.Hue`, `ColorPicker.Alpha`, `Sketch.Canvas` and, on
    Android, `Signature.Pad` no longer set a value or draw a dot on a double-tap. `Slider.Thumb` and
    `Compare.Handle` no longer report a change that did not happen.
  - `SectionRail.Trigger`, `ProgressButton`, `ContextMenu.Trigger`, `Message`, `Attachment`, `Flow.Node`,
    `SplitView.DragArea` and a `FlipCard` with `trigger="swipe"` now answer VoiceOver's double-tap directly. A
    `ContextMenu.Trigger` with no `onPress` and a swipe `FlipCard` did nothing on one before. The unnamed
    "activate" entry is gone from the VoiceOver actions of the first five.
  - `Swipe` passes `onAccessibilityTap` to the row, beside `accessibilityActions` and `onAccessibilityAction`.
  - TalkBack says "Double-tap to draw, keeping your finger down" on `Sketch.Canvas` and on a `Signature.Pad` with no
    typed-name route. The words are the new `drawAction` label of `sketch` and `signature`.

- [#416](https://github.com/delacournz/delacour-ui/pull/416) [`3964f9b`](https://github.com/delacournz/delacour-ui/commit/3964f9bed73b54aeb4fd83bb970967752810d070) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Keep a `SearchBar`'s waiting search in step with its text

  - With `debounce`, a controlled `value` changed from outside while a search is waiting now replaces it and restarts
    the wait, so `onDebouncedChange` reports the new text rather than the old.
  - Changing `debounce` while a search is waiting no longer drops it. It is reported once, after its original wait, and
    the new delay applies from the next change.
  - Cancel no longer empties a read-only field (`readOnly` or `editable={false}`). It keeps the text and any waiting
    search, and still blurs, dismisses the keyboard and calls `onCancel`.
  - Cancel follows its content's width. A larger `size` or longer custom Cancel content used to be squeezed into the width
    measured when the bar first appeared.

- [#413](https://github.com/delacournz/delacour-ui/pull/413) [`5a619cf`](https://github.com/delacournz/delacour-ui/commit/5a619cf0f8c082fd4a8b1060ad15ea21af143df2) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - `Slider`'s `onChange` fires for a drag, a tap and an assistive step only

  A controlled `value` changed from outside — a timer, a reset, a loaded setting — used to come straight back
  through `onChange`. It no longer does, and a value that changes mid-drag is never reported as the drag's.

  A screen-reader step that a controlled parent does not accept no longer leaves the thumb on the rejected value.

  A controlled value that changes as the finger lands is no longer drawn under it for a moment.

- [#414](https://github.com/delacournz/delacour-ui/pull/414) [`426f9d2`](https://github.com/delacournz/delacour-ui/commit/426f9d2ee7b965d3ba57c22946440b6ba0c471f8) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Fix the Tabs indicator staying under the first tab, and six other Tabs, Calendar and Fab bugs

  - The indicator slides to the selected tab again. Gesture Handler 3 reports every `Pressable`'s `onLayout`
    position as 0, so `Tabs.List` now measures its triggers against the row. A trigger wrapped in a `View` of its
    own is measured correctly too.
  - A swipe steps over a disabled tab instead of selecting it.
  - A tab change grabbed mid-spring and released on the old tab selects it again. Before, the panel on screen took no
    touches.
  - `Tabs.ScrollView` opens scrolled to a selected tab that is not the first, and follows it when the row's layout
    moves it.
  - Text returned by a function child of `Tabs.Trigger` is wrapped in a `Tabs.Label` instead of crashing.
  - `Calendar` opens its year list scrolled to the visible year again.
  - `Fab.Group` actions grow out of the trigger again instead of dropping from the top of the dial.

- [#432](https://github.com/delacournz/delacour-ui/pull/432) [`92393d5`](https://github.com/delacournz/delacour-ui/commit/92393d59ecf633bdd0736c18a21e13f9cb681377) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Let a screen reader reach a `Toast`'s action

  A toast was one accessible element, so VoiceOver and TalkBack could not move to its action or its close button.
  Activating the message ran the action, and nothing said so. The message, the action and the close button are now
  separate stops, and the message is still announced once.

  - With a screen reader on, a toast with an action and no `duration` stays until it is answered or dismissed.
  - The label, hint, role, state, value, live region and actions set on `Toast` go to `Toast.Content`, the element
    that is read, as do `aria-label` and `aria-live`.
  - In a toast you compose yourself, put the message in `Toast.Content`, which carries the live region, and keep the
    controls outside it; one inside warns in development. Pass `duration: 0` if it has an action.

- [#426](https://github.com/delacournz/delacour-ui/pull/426) [`ab0ea61`](https://github.com/delacournz/delacour-ui/commit/ab0ea6158f6b98c5ef82bb9cbb62808e65f71531) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Grow a `Textarea` that has no `value`

  `autoGrow` did nothing on iOS unless the field was controlled, because React Native measured it by its props instead of
  by what was typed. It now grows either way. On both platforms such a field also keeps its text and its height when the
  theme or the text colour changes, and its character count goes back to zero on `ref.clear()`.

- Updated dependencies [[`d350b10`](https://github.com/delacournz/delacour-ui/commit/d350b10b7a1cf867220c23b4af3f12dbbb2dfb49), [`fbf2e0e`](https://github.com/delacournz/delacour-ui/commit/fbf2e0e92145f8b9c2144cb1746fe97ba3f004fb), [`7c2760e`](https://github.com/delacournz/delacour-ui/commit/7c2760e5dbca0b332c4f7191c0c27770675253a6), [`8475973`](https://github.com/delacournz/delacour-ui/commit/84759738b4653b10120815ad4661cad95a2aca60), [`c5fcc7f`](https://github.com/delacournz/delacour-ui/commit/c5fcc7f531d88cfbe56c11feb6fed44fe7aca04e), [`c5fcc7f`](https://github.com/delacournz/delacour-ui/commit/c5fcc7f531d88cfbe56c11feb6fed44fe7aca04e)]:
  - @delacour/react-native-bottom-sheet@0.12.0
  - @delacour/react-native-charts@0.12.0

## 0.11.0

### Minor Changes

- [#389](https://github.com/delacournz/delacour-ui/pull/389) [`2194b90`](https://github.com/delacournz/delacour-ui/commit/2194b90ce6af831c84516114cc408d89e95b3db7) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - The default theme clears WCAG 2.2 AA. `theme.css` darkens `--muted-foreground`, `--input` and `--ring` so captions read at 4.5:1 and a control's edge and the focus ring at 3:1; light `--success` and `--info` move to emerald-700 and blue-600 under white ink; dark `--info` moves to blue-400, and dark `--destructive-foreground` and `--info-foreground` carry dark ink; `--warning-soft-foreground` leans further toward the text. `delacour theme` fills the same values into a converted shadcn file. An off Switch's knob is now the page colour, so it reads 3:1 on the darker track. A secondary Radio's unselected ring and SelectionMode's unpicked mark are drawn in `input` rather than the `border` hairline. ScrollText's un-revealed floor rises from 0.15 to 0.6 opacity, and an effect's `from` below 0.6 is now clamped up to it. A selected Tree row carries a leading `primary` bar and a semibold label, not just a fill. `/theme` lists every token pair a built theme leaves below AA.

- [#396](https://github.com/delacournz/delacour-ui/pull/396) [`2deaad1`](https://github.com/delacournz/delacour-ui/commit/2deaad1d5a216d7cf4c8bc8e016c3636c7f4f931) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Charts take a secondary y axis. In `@delacour/react-native-ui`, `yAxisId="secondary"` on `Chart.Line`, `Chart.Area`, `Chart.Bar` or `Chart.Scatter` measures that series on its own scale, and `<Chart.YAxis yAxisId="secondary" />` labels it opposite the primary; its ticks land on the primary's gridlines. `Chart.YAxis` takes `formatLabel`, which the tooltip and the screen-reader summary also use to print that axis' series, and `Chart`'s `domain` takes `secondaryY`. In `@delacour/react-native-charts`, `CartesianChart` takes `secondaryYAxis` (`keys`, `domain`, `includeZero`, `tickPadding` and the axis options), publishes `secondaryYScale`, `secondaryYTicks`, `secondaryYLabels` and `yAxisOf` on the context, and `ChartYAxis` takes `axis="secondary"`; `core` exports `tickFractions`, `alignTickValues`, `niceAlignedDomain`, `planSecondaryAxis`, `placeYAxes`, `resolveYAxisBinding` and `valueScaleOf`. A stacked key or a horizontal chart on the secondary axis throws.

- [#374](https://github.com/delacournz/delacour-ui/pull/374) [`37ed339`](https://github.com/delacournz/delacour-ui/commit/37ed3397e40093d011b977cb69641c8894587d4a) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Charts are readable by a screen reader. `Chart` is one accessibility element: an image named by a generated summary — the x range, then each series' lowest, highest and latest value — or, when a `Chart.Tooltip` is placed, an adjustable whose increment and decrement step one datum at a time, moving the tooltip and cursor and reporting the tooltip's readout as its value. `PieChart` is an image named by each slice's share, or, when it is selectable, a summary plus one button per slice that VoiceOver and TalkBack can select. Both take `accessibilityLabel` to replace the summary and `accessible={false}` to leave the tree; `Kpi.Sparkline` now passes `accessible={false}` to its inner chart so it stays one element. A series can be dashed — `dash: [on, off]` on its config entry, or `Chart.Line dash` (`false` for solid) — and `Chart.Legend` draws that series' swatch dashed, so series are told apart by more than colour; legend swatches are hidden from assistive technology. The pure helpers `resolveChartSummary`, `resolveChartReadout` and `stepChartIndex` live in the chart folder. In `@delacour/react-native-charts`, `ChartScrubState` gains `focus`: write a datum index to it and the chart moves the scrub there as a touch would (`useScrubFocus`, mounted by `CartesianChart`); `ChartLine` takes `dash`, with the cap's reach taken out of each dash (`dashIntervals`).

- [#350](https://github.com/delacournz/delacour-ui/pull/350) [`08c6907`](https://github.com/delacournz/delacour-ui/commit/08c6907648a8d5afcb9e460f7b6eebcd2302f55a) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Add a cross-platform screen-reader announcer. The pure helper is `lib/announce` and the React Native binding is `hooks/use-announce`: `announce()`, `useAnnounce()` and `useAnnouncement()`. iOS speaks through an announcement. Android uses a live region or an announcement, never both. The web uses a live region. Messages are throttled and coalesced per key, and every caller can opt out.

  Components now use it, and each takes an `announce` opt-out:

  - **Alert** is now heard on iOS. It speaks once on appear, re-open or change, including an alert already on screen when a page opens (warning and destructive alerts interrupt). Add `announce={false}` to an alert that is static page content.
  - **Field.Error** is now heard on iOS.
  - **Toast** and **Support** are no longer spoken twice on Android, and **Support.Status** is now heard on iOS.
  - **Countdown** speaks at milestones and says "Time is up" on both platforms, instead of reading every second on Android.
  - **Textarea** announces its character count only at thresholds.
  - **NumberInput** speaks the value after a stepper press.
  - **ProgressButton**, **SlideButton** and **Splitter** announce their results.
  - **Feedback** announces the result of a send.
  - **StackCard** announces the next card and moves focus to it.
  - **Post.Votes** speaks a vote change.
  - **Skeleton** says when its content has loaded.
  - **Screen.Loading** and **Screen.Error** speak when they appear.
  - **Toast**'s loading spinner likewise adds nothing to the card's name. **Spinner** is named "Loading" by default. Inside a loading **Button** the spinner adds nothing to the button's name, because the button already reads as busy.

- [#371](https://github.com/delacournz/delacour-ui/pull/371) [`a3d2353`](https://github.com/delacournz/delacour-ui/commit/a3d23539bce4297613703344fbfc36669d0c4374) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Add `onConfirm` to `DatePicker` and `Select` in single mode. It fires on every pick, after `onValueChange` — including a re-tap of the shown day or a press on the chosen row, which closes the sheet without `onValueChange` — and never on Clear or a dismiss, so a form can tell a confirmed value from a dismissed sheet.

- [#349](https://github.com/delacournz/delacour-ui/pull/349) [`3bea6b7`](https://github.com/delacournz/delacour-ui/commit/3bea6b761bdd11cbccc94f02b55232bf20faad48) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Field: a control inside a `Field` now tells a screen reader everything the field shows. `Field` takes `isRequired`, and the control's name becomes "Email, required"; `isInvalid`, the `Field.Error` text and the `Field.Description` text become its hint — "Invalid: Enter a valid email. We never share it." React Native has no `aria-invalid`, `aria-required` or `aria-describedby`, so speech is the channel. On Android a label made of elements is linked with `accessibilityLabelledBy`.

  `Field.Label` steps out of the accessibility tree once a control takes its text as its name, so it is no longer read twice, and draws the required asterisk. `Field.Legend` is a header. `Field.Error` is spoken through the one announce route (`useAnnouncement`) and its text also joins the control's hint, so it is heard wherever focus is.

  New: `useFieldControlAccessibility` and the pure `resolveFieldControlAccessibility` / `resolveFieldLabelHidden` (from `@delacour/react-native-ui/field`), and `FIELD_ACCESSIBILITY_LABELS`, the English words they speak. The resolver and hook take a `labels` override, but no control forwards one yet, so the spoken words are English until they do.

  Wired: Input, Textarea, OtpInput, NumberInput, Select, SearchBar, Slider, Switch, Checkbox, Radio, TimePicker, TagInput, Signature and Feedback.Field. `Input`, `OtpInput` and `Select` gain `isRequired`; `Feedback.Field` gains `isInvalid` and `isRequired`; `TimePicker.Wheel` gains `accessibilityLabel`, `accessibilityHint` and `isRequired`. NumberInput and SearchBar no longer pass the field's label down as an explicit name, which had kept the label from being claimed.

  Removed, replaced by the shared resolver: `resolveInputAccessibilityLabel` (input), `resolveAccessibilityLabel` (otp-input) and `resolveCheckboxAccessibilityLabel` (checkbox).

- [#381](https://github.com/delacournz/delacour-ui/pull/381) [`0032c20`](https://github.com/delacournz/delacour-ui/commit/0032c20eb6a667865f6fa8b2a168c9a8bc7354c5) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Sixteen more components read their spoken and visible strings from the `DelacourProvider` `labels` catalog and take a `labels` prop of their own: Alert, Attachment, Avatar, Badge, BottomSheet, Calendar, Chart and PieChart, Chip, ColorPicker, Combobox, Compare, ContextMenu, Countdown, DatePicker, DateTimePicker and Dialog. Every default is today's English, so nothing changes until an app passes labels. The per-string props these components already had (`closeAccessibilityLabel`, `title`, `doneLabel`, `emptyText`, `createLabel`, `accessibilityLabel` and the rest) still win over `labels`. Countdown's `labels` widens from unit captions to `CountdownLabels`; a caption set on it alone still names its unit aloud, as before. The pure resolvers take the labels as a defaulted trailing argument, so existing calls keep their English. `BottomSheet`'s skin now names the engine's scrim and grabber and computes the grabber's snap-point value itself, so they translate too.

- [#383](https://github.com/delacournz/delacour-ui/pull/383) [`f8cbbf6`](https://github.com/delacournz/delacour-ui/commit/f8cbbf6778413fef2e957ba6db1c2166fe078055) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Sixteen more components read their spoken and visible strings from the `DelacourProvider` `labels` catalog and take a `labels` prop of their own: Drawer, Fab (on `Fab.Group`), Feedback, FlipCard, Flow, ImageViewer, Leaderboard, Map, MarkdownEditor, Menu, Message, MessageScroller, NumberInput, OtpInput, PageHeader and Planner. Every default is today's English, so nothing changes until an app passes labels. The per-string props these components already had (`accessibilityLabel`, `accessibilityHint`, `emptyText`, `faceLabels`, `sentMessage`, `failedMessage`, `previousLabel`, `nextLabel`, a part's `label` and children) still win over `labels`. The pure resolvers take the labels as a defaulted trailing argument, so existing calls keep their English. The exported English constants (`FLIP_CARD_ACTION_LABEL`, `FLIP_CARD_DEFAULT_FACE_LABELS`, `FLOW_CONTROL_LABELS`, `MAP_ACCESSIBILITY_LABEL`, `MARKDOWN_ACTION_LABELS`, `MENU_TRIGGER_HINT`, `OTP_DEFAULT_LABEL`, `FEEDBACK_SENT_MESSAGE`, `FEEDBACK_FAILED_MESSAGE`, `DEFAULT_JUMP_LABEL`) are now aliases of the catalog's defaults; `NumberInput`'s internal `NUMBER_INPUT_LIMIT_LABELS` is gone. ContextMenu, which renders `Menu.Content`, speaks Menu's `close` label.

- [#384](https://github.com/delacournz/delacour-ui/pull/384) [`992b0cd`](https://github.com/delacournz/delacour-ui/commit/992b0cdceb791c1b585feb7fe25bb88196822354) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Fifteen more components read their spoken and visible strings from the `DelacourProvider` `labels` catalog and take a `labels` prop of their own: Popover, Post, Progress, ProgressButton, QRCode, Questionnaire, Rating, Screen, SearchBar, SectionProgress, SectionRail, Select, SelectionMode, Sketch and SlideButton. Every default is today's English, so nothing changes until an app passes labels. The per-string props these components already had (`accessibilityLabel`, `placeholder`, `cancelLabel`, `searchPlaceholder`, `emptyText`, `doneText`, `title`, `getErrorMessage`, `accessibilityActionLabel` and the rest) still win over `labels`. The pure resolvers take the labels as a defaulted trailing argument, so existing calls keep their English. Exported English constants (`SKETCH_LABELS`, `PROGRESS_BUTTON_DEFAULT_HINT`, `SELECTION_MODE_START_ACTION`, `formatSelectedCount` and the like) stay, deprecated, as aliases of the defaults.

- [#385](https://github.com/delacournz/delacour-ui/pull/385) [`e71c553`](https://github.com/delacournz/delacour-ui/commit/e71c553d3b328671b0260f61abdd2a606bb5e18a) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Sixteen more components read their spoken and visible strings from the `DelacourProvider` `labels` catalog and take a `labels` prop of their own: Slider, Sortable, SplitView, Splitter, StackCard, Steps, Support, Table, TagInput, Textarea, ThemeSelector, TimePicker, Timeline, Toast, Tour and Tree. Every default is today's English, so nothing changes until an app passes labels, with one exception: a TagInput commit that adds several tags now announces them in one sentence, "Added a, b", where it used to repeat the verb, "Added a, Added b". The per-string props these components already had (`accessibilityLabel`, `directionLabels`, `rejectMessages`, `removeAccessibilityLabel`, `clearAccessibilityLabel`, `placeholder`, `title`, `doneLabel`, `clearLabel` and the rest) still win over `labels`. The pure resolvers take the labels as a defaulted trailing argument (or a defaulted field of their options object), so existing calls keep their English. Composed sentences are whole functions — StackCard's throw, empty and undo announcements, Steps' and Timeline's spoken values, Support's spoken rows — so a language can reorder them. `TourLabels` and ThemeSelector's labels move into the catalog: Tour's keys are unchanged, and ThemeSelector's `labels` widens to `ThemeSelectorLabels` with a `group` name (`ThemeModeLabels` stays as a deprecated alias). `TableSortAccessibility.valueText` widens to `string`.

- [#370](https://github.com/delacournz/delacour-ui/pull/370) [`be0df93`](https://github.com/delacournz/delacour-ui/commit/be0df93a2dbaaba273485647d8b421584cb27e48) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Localisable spoken strings. `DelacourProvider` takes a `labels` map, keyed by component, laid over the English defaults in the new `lib/labels` catalog; `useLabels(component, own)` and `LabelsProvider` come from `hooks/use-labels`. Pagination, Breadcrumb, Kpi and Carousel read their names, values and visible words from it and take a `labels` prop that wins over the provider's. Every default is today's English, so nothing changes until an app passes labels.

- [#377](https://github.com/delacournz/delacour-ui/pull/377) [`c06d15d`](https://github.com/delacournz/delacour-ui/commit/c06d15d43ccb17e525e2de67b205985f7ad35cca) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Looping motion can be paused, and holds still while a screen reader is on (WCAG 2.2.2). A new `useLoopingMotion` hook (`hooks/use-looping-motion`, with the pure `lib/looping-motion`) holds a loop under calm motion or a screen reader — at its rest state — and gives the user a pause that freezes it in place. `Marquee` (and `Marquee.Group`), `TextAnimation.Typing` / `.Rotating`, `AnimatedBadge`'s pulse, `Flow`'s marching edges, `CircularText` and `Carousel` autoplay take `isPaused`, `defaultPaused` and `onPausedChange` for an app's own pause control, and offer "Pause animation" / "Resume animation" accessibility actions where they are already one accessible element. The strings are `labels.motion`. `Carousel` autoplay now shares the hook's one screen-reader subscription.

  `Collapsible` honours calm motion (a short timing instead of the spring), and `ContextMenu.Preview` reads `useCalmMotion`, so `DelacourProvider`'s `isMotionCalm` reaches it.

- [#373](https://github.com/delacournz/delacour-ui/pull/373) [`90126a6`](https://github.com/delacournz/delacour-ui/commit/90126a6040ef5505b25bc82d9bc4b8b11e8d2ea8) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Small controls now reach the minimum touch target (44pt, or Material's 48dp on Android with `DelacourProvider isMaterialHitTarget`) through `hitSlop`, with no pixel moved.

  - `Pressable` hands its `hitSlop` to its tap and long-press gestures as well as the view. iOS reads the view's slop and Gesture Handler's Android orchestrator only the gesture's, so until now no `hitSlop` in the library reached past a control's bounds on Android. Now every bare glyph's does (the ✕ closes, the back button, the clear buttons, the Tree indicator). A pressable whose own root is `overflow-hidden` (`Button`, `Chip`, `Badge`, a Pagination item) still keeps its drawn size on Android, because the orchestrator does not descend into a clipping view for a touch outside it.
  - New `resolveMinimumHitSlop`, `resolveMinimumHitTarget`, `normalizeHitSlop` in `pressable`, and `useMinimumHitSlop` / `MinimumHitTargetProvider` in `hooks/use-minimum-hit-target`.
  - `sm` and `icon-sm` Buttons default to a 44pt target on iOS, which covers every toolbar, arrow and nav built on them.
  - Dialog, Drawer and Popover close ✕, Screen back button, SearchBar and Combobox clear, Chip and Badge close, ColorPicker and Sketch swatches (capped at half their gap), Tree indicator, `sm` Tabs triggers, Table sort buttons and a standalone pressable Avatar grow their targets.
  - A pressable Badge mirrors its ✕ as a `remove` accessibility action.

- [#351](https://github.com/delacournz/delacour-ui/pull/351) [`bb0fea1`](https://github.com/delacournz/delacour-ui/commit/bb0fea160465c81a658b2412ad4dff5aba2ec0bc) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - New `useModalAccessibility` hook (`@delacour/react-native-ui/hooks/use-modal-accessibility`), and every modal container now goes through it. It makes a container modal to VoiceOver and gives it the escape scrub only while it is open and on top, moves focus to its title or first item once it has entered, and returns focus to its trigger once it has gone — through `sendAccessibilityEvent` rather than the deprecated `setAccessibilityFocus`. Overlay adds `useOverlayModalAccessibility`, which reads "on top" from the overlay registry (`isModalOnTop`), and the pure parts are in `lib/modal-accessibility`.

  - Dialog, Drawer, Popover: a container under a popover or menu opened from it lets go of VoiceOver. Dialog and Drawer triggers report `expanded`.
  - Menu and ContextMenu: VoiceOver's escape scrub closes the menu, focus lands on the first heading or enabled row, and returns to the trigger.
  - Fab.Group: the escape scrub closes the dial, focus moves to the first action and back to the trigger.
  - SectionProgress and SectionRail: focus returns to the pill or trigger on close.
  - Tour: focus returns to the last step's target when the tour ends.
  - ImageViewer: the escape scrub closes the viewer.
  - BottomSheet: any modal sheet hides the app from screen readers, with or without a scrim. Pass `modal={false}` for a persistent sheet that should leave the app reachable; an `Overlay` with `enableTouchThrough` still does.

- [#379](https://github.com/delacournz/delacour-ui/pull/379) [`da19d34`](https://github.com/delacournz/delacour-ui/commit/da19d342cc04a3feaa76121360c45e172da9b77e) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Make `Signature` usable without drawing. With `onRequestAlternative`, an empty pad is a screen-reader button: a double tap opens the typed-name route, and the pad lists a `type` custom action, whether it is empty or drawn. Without that route, an empty pad is announced as an image instead of having no role. On iOS, a double tap no longer draws a stray dot. The default toolbar now includes Redo between Undo and Clear. In development, an interactive `Signature` without `onRequestAlternative` warns once. A new `labels` prop, and a `signature` entry in `DelacourProvider`'s `labels`, cover every string the signature speaks or shows.

- [#357](https://github.com/delacournz/delacour-ui/pull/357) [`54b9348`](https://github.com/delacournz/delacour-ui/commit/54b9348f49676a04bb3232d2e3b74a95907e4577) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - `Switch` fixes. The off-state knob colour changes: it is now `muted-foreground` (was `background`), so the knob reaches 3:1 contrast against the resting track in both themes, where it was 1.21:1 in light. A glyph inside the knob takes the track's on colour and does not read on the grey off knob, so keep knob glyphs decorative. `Switch.Thumb` stays hidden until both the track and the thumb have been measured, so an on switch no longer flashes its knob past the end of the track on mount. The `activate` accessibility action is listed on Android only, so the VoiceOver rotor no longer shows a literal "activate" entry. A `Switch.Thumb` written inside a fragment is found, so no second knob is drawn over it. A vertical swipe that starts on a switch while its thumb is still springing to a new state keeps that state, where it could flip the switch back; `resolveSwitchRelease` now takes a required `horizontalDistance`, the peak displacement along the track. A caller's own `accessibilityActions` and `onAccessibilityAction` are merged with the switch's rather than replacing them, so a custom action no longer stops TalkBack from toggling it.

### Patch Changes

- [#382](https://github.com/delacournz/delacour-ui/pull/382) [`b40fa1c`](https://github.com/delacournz/delacour-ui/commit/b40fa1c00203c5ca59cb18dd09f16bc2a3f8c883) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Flow, MarkdownEditor, Sketch and FlipCard keep their inner controls reachable by a screen reader. A draggable `Flow.Group` offers Move up/down/left/right, shifting its riders and reporting `onNodeDragEnd` as a drag does, with a new `accessibilityMoveStep` prop; a MarkdownEditor list row mirrors each link inside it as an "Open link …" action that goes through `onLinkPress`; `Sketch.Canvas` offers Undo and Clear only when there is a mark and the sketch is enabled; and `Sketch.Canvas` and a swipe `FlipCard` face warn in development when a control is composed into them, since each is one accessibility element.

- [#387](https://github.com/delacournz/delacour-ui/pull/387) [`4e8701e`](https://github.com/delacournz/delacour-ui/commit/4e8701e74fc19f0877b4e27620a1b4e3bb660778) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Screen-reader fixes from device verification:

  - `Pressable` with `accessible={false}` no longer exposes a `button` role, state or `activate` / `longpress` actions, and defaults `importantForAccessibility` to `"no"`. TalkBack stopped on these as unnamed buttons. This changes `Field`'s row, `Input.Group`'s box (and so `NumberInput`, `SearchBar`), `TagInput`'s box and `Post`'s card on Android: each is now skipped, and the control inside (or `Post`'s carrier) is the stop. A pressable `GridItem` or `Item` given `accessible={false}` loses its own `activate` / `longpress` the same way, so its press is touch-only; where it must stay reachable, keep the tile or row one stop and mirror its inner controls as named `accessibilityActions` instead.
  - `Field` keeps one row element for its whole life instead of swapping a `View` for a `Pressable` when a control registers, so its parts no longer remount. A `NumberInput`'s `Field.Error` is announced once instead of twice.
  - `Menu` returns focus to its trigger on Android once the activity window has regained focus from the `Modal`'s window.
  - `BottomSheet` returns focus to its trigger on Android once the app behind a modal sheet is visible to TalkBack again.

- [#378](https://github.com/delacournz/delacour-ui/pull/378) [`027f68a`](https://github.com/delacournz/delacour-ui/commit/027f68abfdc9748a25fd7b949065aa1273568d1d) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Badge, Carousel, Post and Message keep their inner controls reachable by a screen reader. A Badge the caller makes `accessible` offers its close as a `remove` action; Carousel's adjustable moves off the viewport onto a small position element, so slide text is no longer one merged name and controls inside a slide are reachable; a pressable Post's card press reaches VoiceOver and TalkBack through a one-point "Open post" button first in the card, with `longpress` as a named action, and its more toggle is named "Show more" / "Show less" with `expanded`; a merged Message hides its drawn Retry, which the root already offers. New `lib/interactive-child` warns in development when an `accessible` container wraps a control.

- [#375](https://github.com/delacournz/delacour-ui/pull/375) [`1114a97`](https://github.com/delacournz/delacour-ui/commit/1114a976cf5d3d1fbd2b26ebf35a07e6773734ee) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Make a slow drag on `DatePicker`'s year list actually scroll it. The list's native scroll is now declared simultaneous with the sheet's content pan as well as blocking it; with the block alone, the scroll view waited on the blocked pan and neither the list nor the sheet moved.

- [#369](https://github.com/delacournz/delacour-ui/pull/369) [`01260b7`](https://github.com/delacournz/delacour-ui/commit/01260b797dc61b56a1f5d76c9b92670a5974f1c4) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Scroll `DatePicker`'s year list on a slow drag instead of moving the sheet. `Calendar` takes `yearListBlocksGesture`, a gesture its year list blocks while it scrolls, and `DatePicker.Calendar` passes its sheet's content pan. The year list also gets a part `testID`, `<testID>-years`.

- [#393](https://github.com/delacournz/delacour-ui/pull/393) [`fa7616c`](https://github.com/delacournz/delacour-ui/commit/fa7616c00243f6ded6235580b99a7d14ff86a278) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - A y axis on the right now reserves its labels' measured width on the right, and nothing on the left. `CartesianChart`'s `yAxis` takes `side` (`"left"`, `"right"` or `"both"`) and `tickPadding`, and `ChartYAxis` draws on that side by default; `Chart` reads each placed `Chart.YAxis`'s `side`, so one on each side reserves both. `resolveAxisGutters` takes `yAxes`, a per-side map of measured labels, for two axes with different labels; `resolveYAxisReservation` and `yAxesOnSides` are new in `@delacour/react-native-charts/core`.

- [#386](https://github.com/delacournz/delacour-ui/pull/386) [`8aeb711`](https://github.com/delacournz/delacour-ui/commit/8aeb7119c54d8505f945bc8e461960e395fe18dc) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Combobox and ContextMenu no longer hide their inner controls silently. The Combobox trigger stays one screen-reader stop and offers its clear button and each chip's remove as named actions (`clear`, `remove:<value>`), hiding the drawn duplicates. While the placeholder shows, the trigger's name includes it ("Country, Choose a country", `labels.combobox.triggerInField`), and the trigger reports busy while loading. The create row is named by its visible text, so `labels.combobox.createAccessibility` is deprecated and no longer read. `ContextMenu.Trigger` warns in development when its held content composes a control a screen reader cannot reach.

- [#388](https://github.com/delacournz/delacour-ui/pull/388) [`af0e6e1`](https://github.com/delacournz/delacour-ui/commit/af0e6e1c74a9fb015f21bddc899c4673041e5b42) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Minimum hit targets follow the resolved theme instead of the default tokens. A new `useThemeLength` hook (in `hooks/use-minimum-hit-target`) reads a length variable live through Uniwind, so `hitSlop` follows `updateCSSVariables` and a denser style. Button, Pagination, Calendar's arrows, the Combobox trigger, Chip's and Badge's close glyphs, and the Dialog and BottomSheet ✕ now size their slop from `--spacing-button-*`, `--spacing-input-*` and `--spacing-icon-*`. Under a style with `button-sm` 32 and `md` 36, those targets now reach 44 where neighbours allow. No pixel moves, and the exported default-theme constants are unchanged. Calendar's arrows no longer let their slop reach the caption beside them, so under the default style an arrow is 42 wide rather than 44.

  Badge's dismiss control is named after its badge, "Remove Beta", when the badge has text, so a row of dismissible badges no longer reads as identical "Remove" stops. The name is `labels.badge.remove` followed by the text, so an existing localisation keeps its verb; the new optional `labels.badge.removeNamed` sets a different word order.

- [#399](https://github.com/delacournz/delacour-ui/pull/399) [`a92345b`](https://github.com/delacournz/delacour-ui/commit/a92345b314dab595ee9a827ecd710eb4f79682ea) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - `Input.Group.Button` at the start or end of the row now sits as far from the border beside it as from the top and bottom, instead of at the field's text gutter.

- [#348](https://github.com/delacournz/delacour-ui/pull/348) [`4db98b6`](https://github.com/delacournz/delacour-ui/commit/4db98b68a79f8a394a2e807857ab6e8a3a5b738a) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Menu and ContextMenu: a radio row announces as a radio, checked while selected, instead of a selected menu item. The VoiceOver escape gesture closes the panel. Screen-reader focus moves to the first row once the panel opens, and back to the trigger once it closes. FlipCard: a press card can be flipped with a screen reader.

- [#397](https://github.com/delacournz/delacour-ui/pull/397) [`c7ff2a9`](https://github.com/delacournz/delacour-ui/commit/c7ff2a9911622d319d6b82ee07c6a1e1010265c2) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - A disabled or read-only `OtpInput` ignores text that reaches its change handler anyway, such as a paste or an autofill, rather than relying on `editable={false}` alone.

- [#394](https://github.com/delacournz/delacour-ui/pull/394) [`11679a0`](https://github.com/delacournz/delacour-ui/commit/11679a029f5057c5e41fee537d8006327c990251) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - `Screen.ScrollShadow`'s bottom fade now anchors at the footer's top edge — its content, padding, floating gap and the safe-area inset — instead of the footer's content height, so it no longer sits behind an overlay footer and peeks out at a floating tab bar's rounded ends. Under an `overlay` footer it also paints solid from the screen edge up to that anchor, so rows no longer run crisp behind the footer and the home indicator; mount the shadow before the footer. The top fade was already anchored at the navbar's full height and is unchanged. Screen's scrollables (`ScrollArea`, `FlatList`, `SectionList`, `LegendList`) now publish their content and viewport heights on layout and content-size change, not only on scroll, so the bottom fade is there at rest on an overflowing list instead of appearing on the first drag; a `Screen.Footer` with `fadeBorderOnScroll` over a short page now hides its hairline from the first frame. Any `onLayout` / `onContentSizeChange` you pass is still called. Every Screen scrollable takes a new `isActive` prop (default `true`): when a pager or tab navigator mounts several in one `Screen`, pass `false` for the pages off screen so they stop overwriting the visible page's offset and sizes; a page that turns active publishes what it measured at once.

- [#368](https://github.com/delacournz/delacour-ui/pull/368) [`16e3ae6`](https://github.com/delacournz/delacour-ui/commit/16e3ae68d11499ca2e65d50076fd4b6b0ffd9957) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - `Select` and `Combobox` pin their sheet header while the options scroll. The title, the close button, the search field (and in `Combobox` the chips and result count) stay at the top of a long list, and the rows pass under the opaque header. The header pins exactly where it rests, and sizing is unchanged. The header and the list take `${testID}-header` and `${testID}-list`.

- [#395](https://github.com/delacournz/delacour-ui/pull/395) [`0c35910`](https://github.com/delacournz/delacour-ui/commit/0c35910b1a50f8ef057b02210d586f3c93e6f121) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Spinner: the exit fade now plays only when `isLoading` hides a mounted spinner. Unmounting the spinner, or anything above it, removes it at once, so a card removed with its spinner no longer leaves the spinner fading over its replacement.

- [#400](https://github.com/delacournz/delacour-ui/pull/400) [`c1b161a`](https://github.com/delacournz/delacour-ui/commit/c1b161a717c8e30f474eb23837e2929dd92df911) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - `Surface` takes the same root corner as `ListGroup` and `Accordion`: `rounded-md` rather than `rounded-lg`. A `Card` or `Alert` stacked above a grouped list now shares its curve instead of showing two radii one above the other. A tray (`rounded-2xl`) and a panel in a tray (`rounded-xl`) are unchanged.

- [#380](https://github.com/delacournz/delacour-ui/pull/380) [`8fd1841`](https://github.com/delacournz/delacour-ui/commit/8fd184108bcadd1533340cbe1e000f40e6c8d02f) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Timeline, Swipe, Sortable, Item and GridItem no longer hide their inner controls silently. Each warns in development when it is one accessibility element wrapping a control, and takes `accessibilityActions` / `onAccessibilityAction` so the control can be mirrored as a named action. Swipe publishes its tiles under stable names (`swipe-<side>-<index>`), routes caller actions to the row instead of its outer view, and offers `escape` to close an open row. `Sortable.Item` takes a `label`: the handle reads "Reorder {label}" and the actions "Move {label} up / down".
- Updated dependencies [[`4e8701e`](https://github.com/delacournz/delacour-ui/commit/4e8701e74fc19f0877b4e27620a1b4e3bb660778), [`bb0fea1`](https://github.com/delacournz/delacour-ui/commit/bb0fea160465c81a658b2412ad4dff5aba2ec0bc), [`2deaad1`](https://github.com/delacournz/delacour-ui/commit/2deaad1d5a216d7cf4c8bc8e016c3636c7f4f931), [`37ed339`](https://github.com/delacournz/delacour-ui/commit/37ed3397e40093d011b977cb69641c8894587d4a), [`fa7616c`](https://github.com/delacournz/delacour-ui/commit/fa7616c00243f6ded6235580b99a7d14ff86a278)]:
  - @delacour/react-native-bottom-sheet@0.11.0
  - @delacour/react-native-charts@0.11.0

## 0.10.0

### Minor Changes

- [#355](https://github.com/delacournz/delacour-ui/pull/355) [`b9265f3`](https://github.com/delacournz/delacour-ui/commit/b9265f317ea48c528f5b06d81064316d8655d8e1) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Add `initialView` to `Calendar` and `DatePicker`, so a date of birth can open on the year list and be picked as a year, a month and a day. `Calendar` reads it on mount and ignores it under a `label` caption. `DatePicker` applies it only while empty; with a value it opens on that value's month. `DatePicker`'s `defaultMonth` now also applies only while empty, so reopening a picked date shows its month rather than `defaultMonth`. Each opening of the sheet now remounts the calendar, so it never resumes from where the last opening was paged to.

- [#354](https://github.com/delacournz/delacour-ui/pull/354) [`314ca8d`](https://github.com/delacournz/delacour-ui/commit/314ca8d48484160c33ce14a92e90dd41ae8ae27a) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - `Screen.Footer` takes `keyboardOffset`: while the keyboard is open, a sticky footer lifts that many extra points, so it sits on top of a bar riding the keyboard (a form's previous / next / done toolbar) instead of behind it. The footer publishes the value on the screen context, and a `keyboardAware` `Screen.ScrollArea` adds it to the focused field's clearance.

### Patch Changes

- [#352](https://github.com/delacournz/delacour-ui/pull/352) [`a1647cc`](https://github.com/delacournz/delacour-ui/commit/a1647cca5dd439614a3f81bb7b5c95cc50771835) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Select: a long list mounts only the rows near the sheet's viewport. The sheet's list ran on React Native's virtualisation defaults (10 rows first, 10 more every 50ms, a window of 21 viewports), so a searchable Select with ~250 options mounted nearly every row while the sheet was still opening, and the open stuttered. The first paint and each later batch are now one sheet of rows at the sheet's cap, and the window is 5 viewports. Nothing changes visually.

- [#356](https://github.com/delacournz/delacour-ui/pull/356) [`2370ee1`](https://github.com/delacournz/delacour-ui/commit/2370ee1335fa64f0bbdc5d968745bf5c42ab6034) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - `Switch` fixes. `Switch.Thumb` runs a caller's `onLayout` as well as measuring itself, so passing one no longer pushes an on-state thumb out past the track. A caller's `accessibilityState` is merged with `checked` and `disabled` instead of replacing them. Inside a `Field`, the switch takes the `Field.Label` text as its accessible name unless an `accessibilityLabel` is passed. A drag out and back to near its start settles by position instead of toggling, on either axis. A cancelled pan, or one that ends after the switch was disabled, commits nothing and plays no haptic.
- Updated dependencies []:
  - @delacour/react-native-bottom-sheet@0.10.0
  - @delacour/react-native-charts@0.10.0

## 0.9.0

### Minor Changes

- [#344](https://github.com/delacournz/delacour-ui/pull/344) [`2cdcafc`](https://github.com/delacournz/delacour-ui/commit/2cdcafcc6af96d13780909bc32aa05675ae73b34) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Toast: `useToastOffset` follows a shared value. The hook now registers shared values of its own and follows a caller's shared value into them on the UI thread, so a tab bar can keep its measured height in a shared value, write it with `.set()` in `onLayout`, and lift the toasts with no re-render — while `null` on focus loss still slides them down and back up.

  Fixes:

  - A toast shown again with its `id` while leaving is no longer removed by the old exit, and `onHide` fires only for the exit that ran (`remove` takes an optional `revision`).
  - A disabled `Toast.Action` is no longer offered to a screen reader and cannot run.
  - The auto-hide clock waits out the entrance stagger, so a toast late in a batch — or updated while it waits — is shown for its full duration.
  - A toast hidden while still queued leaves the store at once and calls its `onHide`.
  - A VoiceOver double-tap on the card runs its action.
  - A toast revived after a swipe comes back on screen instead of staying where the swipe left it.
  - A pan the system cancels (the notification shade, an alert) puts the toast back instead of dismissing it.
  - VoiceOver's escape gesture hides the toast.
  - `hideAll` over four or more toasts no longer mounts — and announces — the one that was queued.
  - On iOS a success, info or default toast's announcement waits for VoiceOver to finish speaking instead of cutting it off; a warning or failure still cuts in.
  - `hideAll` fades each card out at the depth it held, instead of sliding every card to the front, and a card hidden while it moves up keeps moving up.

- [#343](https://github.com/delacournz/delacour-ui/pull/343) [`e23f207`](https://github.com/delacournz/delacour-ui/commit/e23f2074bdc6634d59a0be11b11f3300a0c0ef04) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Toast: `useToastOffset` (and `setToastOffset` outside React) lifts each toast stack clear of app chrome — a tab bar, a bottom toolbar, a custom header — and follows it live on the UI thread. Pass a number to animate to or a Reanimated shared value you drive; the newest registration wins per edge, `null` slides back to 0, and the keyboard and chrome never add up. `ToastViewport` takes an `offsetStore` prop.

### Patch Changes

- [#342](https://github.com/delacournz/delacour-ui/pull/342) [`289aeef`](https://github.com/delacournz/delacour-ui/commit/289aeef80316ddae8b74f75f082145c9baca8135) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Checkbox: a caller's `accessibilityState` no longer drops the checked or mixed state, a bare box inside a `Field` takes the field's label as its accessible name, and a labelled row is padded to the 44pt touch minimum (`Checkbox.Group` drops its gap so rows do not overlap).

  Checkbox.Group: two toggles in one handler keep both values, a change a controlled parent rejects is not proposed again on the next tap, and a grouped checkbox now calls its own `onCheckedChange`.

- [#340](https://github.com/delacournz/delacour-ui/pull/340) [`9ecf637`](https://github.com/delacournz/delacour-ui/commit/9ecf637cfe13fbed0eb5335272e6e7091971ed42) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Input.Group: a block keeps its state and focus when another block is added after it, instead of remounting when it stops being the outermost one.

- [#339](https://github.com/delacournz/delacour-ui/pull/339) [`7d68f8c`](https://github.com/delacournz/delacour-ui/commit/7d68f8c441230f1c6123db9e7247616394c52cba) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Select: an open sheet's options lock when the select turns disabled or read-only, so a press no longer changes the value or calls `onValueChange`.

- [#341](https://github.com/delacournz/delacour-ui/pull/341) [`a80073c`](https://github.com/delacournz/delacour-ui/commit/a80073cda369176b0efef009e22d7724990f01cf) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - `Separator` can no longer be unhidden from assistive technology:

  - `SeparatorProps` omits `accessible`, `accessibilityElementsHidden` and `importantForAccessibility`.
  - Caller props are spread before the hidden props, so a cast cannot override them.

- Updated dependencies [[`4f7eee0`](https://github.com/delacournz/delacour-ui/commit/4f7eee09f97e453e7026172b0d79c45d43ad1181)]:
  - @delacour/react-native-bottom-sheet@0.9.0
  - @delacour/react-native-charts@0.9.0

## 0.8.0

### Patch Changes

- [#331](https://github.com/delacournz/delacour-ui/pull/331) [`7479d30`](https://github.com/delacournz/delacour-ui/commit/7479d30852107ccaa5056f0658a07b0614a09685) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - `Input.Group` now bleeds only its outermost blocks through the box padding: the first `start` block and the last `end` block. Before, every block in a section took the negative margin, so a second block was pulled over its separator.

- [#331](https://github.com/delacournz/delacour-ui/pull/331) [`7479d30`](https://github.com/delacournz/delacour-ui/commit/7479d30852107ccaa5056f0658a07b0614a09685) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - An inline modal, or one in a custom host, no longer makes `OverlayProvider` hide the app content from VoiceOver and TalkBack. The content `View` can hold that modal, so hiding it hid the modal too. Stacking and the back button are unchanged.

- [#331](https://github.com/delacournz/delacour-ui/pull/331) [`7479d30`](https://github.com/delacournz/delacour-ui/commit/7479d30852107ccaa5056f0658a07b0614a09685) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Drop the `unique symbol` annotation on the overlay teleport flag. A `const` initialised with `Symbol.for` already has a unique symbol type, and the annotation broke source scanners that parse the file with a plain JavaScript grammar.

- [#333](https://github.com/delacournz/delacour-ui/pull/333) [`9e35ce0`](https://github.com/delacournz/delacour-ui/commit/9e35ce026635743f1d4fa4bcdaeaf453d250bcdd) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - `Select.Trigger asChild` now passes its `className` to the child. Before, the classes were dropped.

- [#333](https://github.com/delacournz/delacour-ui/pull/333) [`9e35ce0`](https://github.com/delacournz/delacour-ui/commit/9e35ce026635743f1d4fa4bcdaeaf453d250bcdd) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - `Select.Trigger asChild` no longer passes `disabled={false}` to its child when the select is enabled, so a child that is disabled on its own (`<Button isDisabled>`) stays disabled and never opens the sheet.

- [#333](https://github.com/delacournz/delacour-ui/pull/333) [`9e35ce0`](https://github.com/delacournz/delacour-ui/commit/9e35ce026635743f1d4fa4bcdaeaf453d250bcdd) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - `Select` draws the sheet close button in its own row with the optional title. Before, with no title, the absolutely positioned close sat over the search field or the first option.

- [#333](https://github.com/delacournz/delacour-ui/pull/333) [`9e35ce0`](https://github.com/delacournz/delacour-ui/commit/9e35ce026635743f1d4fa4bcdaeaf453d250bcdd) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - A controlled `Select` now clears its search query when the owner sets `isOpen` to false. Before, only a close from inside the sheet cleared it, so the next open showed the old filtered results.

- [#333](https://github.com/delacournz/delacour-ui/pull/333) [`9e35ce0`](https://github.com/delacournz/delacour-ui/commit/9e35ce026635743f1d4fa4bcdaeaf453d250bcdd) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - The `Select` search field no longer takes `isDisabled` or `isInvalid` from an enclosing `Field`. An enabled select inside a disabled field can now be searched, and an invalid value no longer marks the query invalid.

- [#331](https://github.com/delacournz/delacour-ui/pull/331) [`7479d30`](https://github.com/delacournz/delacour-ui/commit/7479d30852107ccaa5056f0658a07b0614a09685) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - `Slot` now throws for a fragment child. A fragment passes `isValidElement` but drops the props it is given, so an `asChild` trigger around a fragment did nothing.
- Updated dependencies []:
  - @delacour/react-native-bottom-sheet@0.8.0
  - @delacour/react-native-charts@0.8.0

## 0.7.0

### Minor Changes

- [#320](https://github.com/delacournz/delacour-ui/pull/320) [`5608867`](https://github.com/delacournz/delacour-ui/commit/56088670cf9c7614fcfa6432588b025c52342218) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - `DatePicker` takes `defaultMonth`, `startMonth` and `endMonth` and passes them to its calendar, so the default anatomy can open near a likely date and bound paging and the year list. Its docs add a date of birth example with `minDate` and `maxDate`.

### Patch Changes

- [#319](https://github.com/delacournz/delacour-ui/pull/319) [`f9beba7`](https://github.com/delacournz/delacour-ui/commit/f9beba7936ca536f8fa667523f5a2329f43f65bf) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - `Avatar` falls back to the accessible name "Avatar" when it is pressable and has no `name`, `fallback` or `accessibilityLabel`, so it is never read as only "button". Initials keep their accent when the name arrives in NFD form.

- [#319](https://github.com/delacournz/delacour-ui/pull/319) [`f9beba7`](https://github.com/delacournz/delacour-ui/commit/f9beba7936ca536f8fa667523f5a2329f43f65bf) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - `Avatar.Badge` draws the presence dot when its children are `0` or `""`, such as `{unread && <Badge />}` with no unread items, instead of throwing on a raw string in a `View`.

- [#319](https://github.com/delacournz/delacour-ui/pull/319) [`f9beba7`](https://github.com/delacournz/delacour-ui/commit/f9beba7936ca536f8fa667523f5a2329f43f65bf) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - `Avatar` remounts its image when the source changes, so a late error from an expired URL no longer marks the refreshed one as failed.

- [#319](https://github.com/delacournz/delacour-ui/pull/319) [`f9beba7`](https://github.com/delacournz/delacour-ui/commit/f9beba7936ca536f8fa667523f5a2329f43f65bf) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - `Avatar` retries its image when the entries of a multi-resolution list change their `width`, `height` or `scale`, and, for a list, when the avatar changes size. `imageProps` no longer accepts `src` or `srcSet`, which would override `source` and bypass the retry key.

- [#323](https://github.com/delacournz/delacour-ui/pull/323) [`afd4cbf`](https://github.com/delacournz/delacour-ui/commit/afd4cbfcd72bdad0e5a639995bac8f65240730a0) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Android back closes an overlay open over a `BottomSheet`, not the sheet. Under an `OverlayProvider`, the sheet turns `closeOnBack` off while a modal or anchored overlay is open.

- [#323](https://github.com/delacournz/delacour-ui/pull/323) [`afd4cbf`](https://github.com/delacournz/delacour-ui/commit/afd4cbfcd72bdad0e5a639995bac8f65240730a0) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - `BottomSheet.Container` finds a `Handle` or `Background` written inside a fragment. `<>{showHandle && <BottomSheet.Handle />}</>` no longer gets a second handle and background added, which gave screen readers two adjustable elements.

- [#323](https://github.com/delacournz/delacour-ui/pull/323) [`afd4cbf`](https://github.com/delacournz/delacour-ui/commit/afd4cbfcd72bdad0e5a639995bac8f65240730a0) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - A `BottomSheet` with an `Overlay` hides the app behind it from VoiceOver and TalkBack while it is presented in the root host. `BottomSheetProvider` hides its children, as `OverlayProvider` does for a dialog. Inline sheets, sheets in another `BottomSheet.Host` and `enableTouchThrough` leave the app reachable.

- [#324](https://github.com/delacournz/delacour-ui/pull/324) [`f3cc562`](https://github.com/delacournz/delacour-ui/commit/f3cc5623f588c1866ffcc5e248fd18c17b5c23e4) Thanks [@delacour-release](https://github.com/apps/delacour-release)! - `Calendar.Caption` now reads an enclosing `Field.Label` before the month ("Date of birth, October 2026"). The label used to sit only on the grid, which is not `accessible` and gets no iOS trait from `role="grid"`, so VoiceOver never read it. `resolveCaptionLabel` is exported from the variants.

- [#324](https://github.com/delacournz/delacour-ui/pull/324) [`f3cc562`](https://github.com/delacournz/delacour-ui/commit/f3cc5623f588c1866ffcc5e248fd18c17b5c23e4) Thanks [@delacour-release](https://github.com/apps/delacour-release)! - `Calendar.Day` now puts "Today", "Range start" and "Range end" in its accessibility label ("Monday 5 October 2026, Today, Range start") instead of the hint, so they are read with VoiceOver hints off. `resolveDayAccessibilityLabel` is exported from the variants.

- [#324](https://github.com/delacournz/delacour-ui/pull/324) [`f3cc562`](https://github.com/delacournz/delacour-ui/commit/f3cc5623f588c1866ffcc5e248fd18c17b5c23e4) Thanks [@delacour-release](https://github.com/apps/delacour-release)! - A read-only `Calendar` no longer announces every day as disabled ("dimmed"). A read-only day keeps an enabled accessibility state, its tap is still ignored, and it skips the press fade and haptic. `CalendarDayState` gains `isUnavailable` for the days that are announced disabled.

- [#327](https://github.com/delacournz/delacour-ui/pull/327) [`ab529e3`](https://github.com/delacournz/delacour-ui/commit/ab529e36760a0dd2b24a83ac8f38ca4b81cfb15a) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - The test kit no longer mocks native modules the project may not have. Skia, Pulsar, MapLibre,
  `expo-linear-gradient` and `expo-blur` each have a mock of their own under `test/mocks/`, copied only
  with a component that installs the module and added to Jest's `setupFiles` — so a project without
  `chart` no longer fails every suite with "Cannot find module 'react-native-skia'".

- [#320](https://github.com/delacournz/delacour-ui/pull/320) [`5608867`](https://github.com/delacournz/delacour-ui/commit/56088670cf9c7614fcfa6432588b025c52342218) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - `DatePicker` stays controlled whenever `value` is passed, even as `undefined`, which now reads as empty. A form field that starts `undefined` or resets to it no longer flips the picker to its own state and leaves a stale day on the trigger.

- [#320](https://github.com/delacournz/delacour-ui/pull/320) [`5608867`](https://github.com/delacournz/delacour-ui/commit/56088670cf9c7614fcfa6432588b025c52342218) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - A read-only `DatePicker.Trigger` reads as text instead of a button. It has no press handler, so VoiceOver no longer offers a double-tap that does nothing. A disabled trigger keeps the button role.

- [#320](https://github.com/delacournz/delacour-ui/pull/320) [`5608867`](https://github.com/delacournz/delacour-ui/commit/56088670cf9c7614fcfa6432588b025c52342218) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - A re-tap on a single `DatePicker`'s shown day now confirms it and closes the sheet instead of clearing it. A user who opens a date of birth to check it no longer empties it by tapping it. `DatePicker.Clear` (`isClearable`) stays the way to empty a single day.

- [#324](https://github.com/delacournz/delacour-ui/pull/324) [`df5d76b`](https://github.com/delacournz/delacour-ui/commit/df5d76b9c5fe0c960719c90d9e1da75da8666313) Thanks [@delacour-release](https://github.com/apps/delacour-release)! - A modal overlay that is animating closed no longer hides the app content from screen readers, so a Dialog or Drawer that moves focus back to its trigger in `onExited` lands on it. `Overlay.Portal` takes `isExiting`; pass `useOverlayPresence().phase === "exiting"`.

- [#324](https://github.com/delacournz/delacour-ui/pull/324) [`df5d76b`](https://github.com/delacournz/delacour-ui/commit/df5d76b9c5fe0c960719c90d9e1da75da8666313) Thanks [@delacour-release](https://github.com/apps/delacour-release)! - Screen readers stay inside the top modal overlay. The top open modal's portal frame is modal for VoiceOver, and every overlay drawn under it is hidden from VoiceOver and TalkBack, so a dialog opened over another dialog no longer leaves the lower one reachable. `topModalOverlay` and `isBelowTopModal` are exported from `overlay`.

- [#325](https://github.com/delacournz/delacour-ui/pull/325) [`96cfac8`](https://github.com/delacournz/delacour-ui/commit/96cfac847eb7eee7cb50e6954e199c9bfab2cb17) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - `TextAnimation` fixes for first-frame painting, negative numbers and font scaling:

  - `Rolling` picks its roll direction from the magnitude, so a negative number such as −19 → −20 rolls the short way.
  - New reveal text holds its start until the clock has rewound, so it never paints a frame fully shown before it reveals.
  - A `Rotating` swap holds its start until progress has rewound, so the arriving phrase never flashes in fully shown.
  - `Rolling` and `Rotating` cap font scaling at `TEXT_MAX_FONT_SIZE_MULTIPLIER` by default, like the other parts.

- Updated dependencies [[`afd4cbf`](https://github.com/delacournz/delacour-ui/commit/afd4cbfcd72bdad0e5a639995bac8f65240730a0)]:
  - @delacour/react-native-bottom-sheet@0.7.0
  - @delacour/react-native-charts@0.7.0

## 0.6.0

### Minor Changes

- [#312](https://github.com/delacournz/delacour-ui/pull/312) [`59ef8d6`](https://github.com/delacournz/delacour-ui/commit/59ef8d627aca12f4bbe011820895ee5ebd3a9003) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - `Signature` and `Sketch`'s `toPNG()` now return `Promise<string>`. react-native-skia 3.9 made `Image.encodeToBase64` asynchronous, and the peer range moves to `>=3.9.0` — `await` the call.

- [#318](https://github.com/delacournz/delacour-ui/pull/318) [`600bdbd`](https://github.com/delacournz/delacour-ui/commit/600bdbd7ecaaee83625caf89fd8fc5eba9aa158e) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - `DatePicker` takes a `description`, shown under the sheet's title as a `BottomSheet.Description` (`{testID}-description`), so a picker can say why some days cannot be picked.

- [#293](https://github.com/delacournz/delacour-ui/pull/293) [`52221cd`](https://github.com/delacournz/delacour-ui/commit/52221cd1ca01b1ed06ab3ab57b6b112fc0e3a526) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - `DatePicker` takes `onClose`, called once its sheet has slid all the way down. `onOpenChange(false)` still fires as the close starts, so a form can move focus to the next field in `onClose` without the keyboard rising under a sheet that is still leaving.

- [#311](https://github.com/delacournz/delacour-ui/pull/311) [`68758cf`](https://github.com/delacournz/delacour-ui/commit/68758cf7d70bef600272d2f5d26e7c5f46e8fafe) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Add component render tests with `@testing-library/react-native` under Jest. `delacour add --tests` now copies a component's render suite, the Jest setup that stubs its native modules and a `renderWithProviders` helper into a Jest project, adds the setup to the project's Jest config, and remembers the choice in `native-components.json`. Fix a disabled `Switch` flipping on a screen reader's activation or its `Field` label press.

- [#306](https://github.com/delacournz/delacour-ui/pull/306) [`fe94641`](https://github.com/delacournz/delacour-ui/commit/fe946414c7aa5a04299c07a6ffe5bf6aaa5e77ad) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - `Select` takes `isOpen`, `defaultOpen` and `onOpenChange` to control its sheet, as `DatePicker` does, and `onClose`, called once the sheet has slid fully closed after a pick or a dismissal. A form can now open the select when focus moves to it, and move on only after the sheet has left.

- [#291](https://github.com/delacournz/delacour-ui/pull/291) [`703b1cd`](https://github.com/delacournz/delacour-ui/commit/703b1cd3e9d252cef78753bf6cbd4b38c1c44536) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Upgrade `tailwind-variants` to v4. `lib/tv` now builds `tv` with `createTV` from `tailwind-variants/config`, the only v4 entry that accepts `twMergeConfig` — the default entry throws on it, so a `tv.ts` copied by an earlier CLI breaks as soon as v4 is installed. `tailwind-merge` is no longer a dependency: v4 ships its own compiled merge tables. `delacour add` stops installing it.

  v4's types drop numeric variant keys, so `KpiVariantProps["colorIndex"]`, `PlannerVariantProps["colorIndex"]` and `LeaderboardVariantProps["place"]` are now string unions (`"1" | "2" | …`). The component props — `KpiColorIndex`, `PlannerColorIndex`, `LeaderboardPlace` — stay numeric.

- [#290](https://github.com/delacournz/delacour-ui/pull/290) [`a57aec9`](https://github.com/delacournz/delacour-ui/commit/a57aec927951052e4696152edb560d7195368883) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - `TextAnimation.Counting` and `TextAnimation.Rolling` take `prefix` and `suffix` props, which win over `format`'s. `Rolling` keeps each affix as one static cell, so a digit inside one (`/100`, `Q3 `) no longer rolls as a wheel.

### Patch Changes

- [#310](https://github.com/delacournz/delacour-ui/pull/310) [`d985e82`](https://github.com/delacournz/delacour-ui/commit/d985e823ba48f1f4c6b420aec7afa66fac207b34) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - `Avatar.Group` counts each avatar inside a fragment as its own face, so `max` and the `+N` tile work when the faces come from a fragment or a mapped list wrapped in one. The new `flattenAvatarChildren` helper opens fragments at any depth and keys each face as a `[fragmentKey, faceKey]` JSON pair, so keys stay unique however the fragments are keyed.

- [#310](https://github.com/delacournz/delacour-ui/pull/310) [`d985e82`](https://github.com/delacournz/delacour-ui/commit/d985e823ba48f1f4c6b420aec7afa66fac207b34) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - `Avatar` scales a bundled image (`source={require(...)}`) to fill the face. The image slot adds `size-full`, because `inset-0` does not override the width and height a bundled asset brings, so a large asset was clipped.

- [#310](https://github.com/delacournz/delacour-ui/pull/310) [`d985e82`](https://github.com/delacournz/delacour-ui/commit/d985e823ba48f1f4c6b420aec7afa66fac207b34) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - `Avatar` retries its image when any request field changes, the cache mode included. The retry key is now a JSON array of the URI, bundle, method, sorted headers, body and cache mode, so a header value with `&` or `=` no longer shares a key with a different request.

- [#298](https://github.com/delacournz/delacour-ui/pull/298) [`664fb88`](https://github.com/delacournz/delacour-ui/commit/664fb88eab85d6825ac04a4e0b2666629edfa9e2) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - `BottomSheet.Close` reaches the 44pt minimum touch target. `BOTTOM_SHEET_CLOSE_HIT_SLOP` is now 12 instead of 8: the 20pt default icon plus 12pt on each side is 44pt, where 8pt left a 36pt target.

- [#298](https://github.com/delacournz/delacour-ui/pull/298) [`664fb88`](https://github.com/delacournz/delacour-ui/commit/664fb88eab85d6825ac04a4e0b2666629edfa9e2) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - `BottomSheet` honours `onSnapPointHaptic={undefined}` and `onCloseHaptic={undefined}` as the documented way to turn a haptic off. A destructuring default had put the Pulsar preset back in place of the explicit `undefined`.

- [#297](https://github.com/delacournz/delacour-ui/pull/297) [`5ea4795`](https://github.com/delacournz/delacour-ui/commit/5ea4795aec793fb4556735599f08069a1d92daa7) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - The screen-reader increment and decrement actions on `Calendar.Caption` no longer page a disabled calendar or the years view, and no longer fire `onMonthChange` there. They now have the same limits as the arrows.

- [#307](https://github.com/delacournz/delacour-ui/pull/307) [`d874abf`](https://github.com/delacournz/delacour-ui/commit/d874abf8d04437142eb6ca74d18edcf384a86319) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - When a parent changes `Calendar`'s controlled `month`, the new month appears without a slide. Before this fix, the last paging direction stayed set. For example, after the user tapped next, a date picker that reopened on an earlier month slid it in from the right.

- [#297](https://github.com/delacournz/delacour-ui/pull/297) [`5ea4795`](https://github.com/delacournz/delacour-ui/commit/5ea4795aec793fb4556735599f08069a1d92daa7) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - `Calendar` and its date helpers always format in the Gregorian calendar that the grid uses. A locale such as `fa-IR` changes the language and digits, not the calendar. Before this fix, 5 October 2026 was labelled 13 Mehr 1405, and the month picker's names did not match the months they selected.

- [#297](https://github.com/delacournz/delacour-ui/pull/297) [`5ea4795`](https://github.com/delacournz/delacour-ui/commit/5ea4795aec793fb4556735599f08069a1d92daa7) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Selecting an outside day with `selectOutsideDays` no longer pages `Calendar` past `startMonth`/`endMonth` (or `minDate`/`maxDate`). The day is still selected, but the grid stays inside the bounds that the arrows and the swipe keep.

- [#297](https://github.com/delacournz/delacour-ui/pull/297) [`5ea4795`](https://github.com/delacournz/delacour-ui/commit/5ea4795aec793fb4556735599f08069a1d92daa7) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - `Calendar`'s years view scrolls to the visible year each time it opens. Before this fix, if you picked a year and then reopened the years view from the months view, the list started at the earliest year.

- [#297](https://github.com/delacournz/delacour-ui/pull/297) [`5ea4795`](https://github.com/delacournz/delacour-ui/commit/5ea4795aec793fb4556735599f08069a1d92daa7) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - `Calendar` moves the visible month to the nearest bound when `minDate`/`maxDate` or `startMonth`/`endMonth` change and leave it outside, and reports the move through `onMonthChange`. Before this fix, moving `minDate` past the visible month disabled both arrows and the swipe, and the calendar could not reach a day that can be picked.

- [#297](https://github.com/delacournz/delacour-ui/pull/297) [`5ea4795`](https://github.com/delacournz/delacour-ui/commit/5ea4795aec793fb4556735599f08069a1d92daa7) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - `Calendar.Grid` slides the current month back into view when a swipe's month change is not committed. This happens when a parent holds the controlled `month` still or passes no `onMonthChange`. Before this fix, the grid stayed off-screen and the calendar looked empty.

- [#307](https://github.com/delacournz/delacour-ui/pull/307) [`d874abf`](https://github.com/delacournz/delacour-ui/commit/d874abf8d04437142eb6ca74d18edcf384a86319) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - `resolveWeekStart` reads the device locale on engines without `Intl.Locale`, such as some Hermes builds. Before this fix, a `Calendar` with no `locale` on such an engine started the week on Monday, even on an en-US or ja-JP phone.

- [#297](https://github.com/delacournz/delacour-ui/pull/297) [`5ea4795`](https://github.com/delacournz/delacour-ui/commit/5ea4795aec793fb4556735599f08069a1d92daa7) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - `Calendar`'s years view lists the year the calendar shows. The open side of the year span now reaches from the visible month, not from today, and never past the opposite bound. A calendar with only `maxDate` in 1900 lists 1800–1900, where the list was empty before.

- [#295](https://github.com/delacournz/delacour-ui/pull/295) [`a40e7a6`](https://github.com/delacournz/delacour-ui/commit/a40e7a6c3839d8641baa7be2621d9e5d95fd61de) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - `DatePicker` cancels the pending auto-close on every selection. Starting a new range, or deselecting the day, within 120 ms of a finished selection no longer closes the sheet on an unfinished or empty selection.

- [#295](https://github.com/delacournz/delacour-ui/pull/295) [`a40e7a6`](https://github.com/delacournz/delacour-ui/commit/a40e7a6c3839d8641baa7be2621d9e5d95fd61de) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - `DatePicker` drops a half-picked range and cancels any pending auto-close when a controlled caller closes the sheet with `isOpen={false}`. The trigger no longer shows the half range after the sheet closes, and the range does not resume when the sheet opens again. Inline pickers are unaffected.

- [#308](https://github.com/delacournz/delacour-ui/pull/308) [`ec6c53a`](https://github.com/delacournz/delacour-ui/commit/ec6c53ac1ed1b67bdb84681c81d6c4219656d9ea) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - `DatePicker.Trigger` reads a read-only picker as enabled. Only `isDisabled` sets `accessibilityState.disabled` now, so VoiceOver no longer reads a read-only value as dimmed. A trigger that cannot open drops the "Opens calendar" hint, its press handler and its press feedback.

- [#309](https://github.com/delacournz/delacour-ui/pull/309) [`427f6be`](https://github.com/delacournz/delacour-ui/commit/427f6be19ea0860a2895476e7b06f5fbc80c9e3a) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - While a modal overlay is open, the app content behind it is hidden from screen readers (`accessibilityElementsHidden` on iOS, `importantForAccessibility="no-hide-descendants"` on Android), so VoiceOver and TalkBack focus stays inside the overlay.

- [#296](https://github.com/delacournz/delacour-ui/pull/296) [`aabc4d8`](https://github.com/delacournz/delacour-ui/commit/aabc4d84b520ffc8031e9d8e640cdd56972e4154) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Overlays no longer get stuck when `isOpen` flips while an enter or exit animation's finish is still queued: a stale finish is dropped before it moves the phase or calls `onEntered`/`onExited`. Under reduce motion the scrim and content now fade instead of snapping.

- [#309](https://github.com/delacournz/delacour-ui/pull/309) [`427f6be`](https://github.com/delacournz/delacour-ui/commit/427f6be19ea0860a2895476e7b06f5fbc80c9e3a) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Overlay presence timing no longer restarts when the owner re-renders with new inline `onEntered`/`onExited` callbacks: they are read through refs, so only `isOpen` drives the enter and exit animations.

- [#311](https://github.com/delacournz/delacour-ui/pull/311) [`68758cf`](https://github.com/delacournz/delacour-ui/commit/68758cf7d70bef600272d2f5d26e7c5f46e8fafe) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - `Spinner` is now one accessible `progressbar` element, so a screen reader announces it once with its label instead of reaching its inner views separately.

- [#311](https://github.com/delacournz/delacour-ui/pull/311) [`68758cf`](https://github.com/delacournz/delacour-ui/commit/68758cf7d70bef600272d2f5d26e7c5f46e8fafe) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - `Pressable asChild` given a text child now throws its documented error ("text and fragments cannot take props") instead of React's generic `Children.only` message.

- [#311](https://github.com/delacournz/delacour-ui/pull/311) [`68758cf`](https://github.com/delacournz/delacour-ui/commit/68758cf7d70bef600272d2f5d26e7c5f46e8fafe) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Fix form controls reacting while disabled, found by their new render tests:

  - `Checkbox` no longer flips when its `Field` row is pressed while the checkbox is disabled.
  - `OtpInput` no longer takes focus from a `Field` row press while it is disabled.
  - `NumberInput.Field` and `Slider.Thumb` ignore screen-reader increment and decrement actions while disabled.
  - `Slider` no longer calls `onChange` on mount, and calls it once per screen-reader step instead of twice.

- [#311](https://github.com/delacournz/delacour-ui/pull/311) [`68758cf`](https://github.com/delacournz/delacour-ui/commit/68758cf7d70bef600272d2f5d26e7c5f46e8fafe) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Fix screen-reader gaps found by the overlay render tests:

  - `Menu` and `ContextMenu` rows can be chosen with VoiceOver and TalkBack. A row now answers `onAccessibilityTap` on iOS and the `activate` action on Android, and a disabled row still ignores both.
  - `Screen`'s navbar title and `Screen.Error`'s title are announced as headings.
  - The render-test setup marks `AppState` as active. React Native's Jest mock otherwise reads as backgrounded, which kept a toast from ever dismissing itself.
  - A composed `ImageViewer` (Triggers as children, no `images`) opened with `defaultOpen` or a controlled `open` no longer shuts itself on mount before its Triggers register.

- [#311](https://github.com/delacournz/delacour-ui/pull/311) [`68758cf`](https://github.com/delacournz/delacour-ui/commit/68758cf7d70bef600272d2f5d26e7c5f46e8fafe) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Tabs: a bar with no `Tabs.Content` and no `defaultValue` now opens on its first tab, as documented. It used to start with nothing selected, because its order was still empty when the initial value was seeded.

- [#311](https://github.com/delacournz/delacour-ui/pull/311) [`68758cf`](https://github.com/delacournz/delacour-ui/commit/68758cf7d70bef600272d2f5d26e7c5f46e8fafe) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - `Sortable.Item` ignores a Move up / Move down accessibility action on a row that cannot be dragged — a disabled, list-disabled or pinned row. Those rows advertise no actions, but one sent anyway used to reorder them.

- [#311](https://github.com/delacournz/delacour-ui/pull/311) [`68758cf`](https://github.com/delacournz/delacour-ui/commit/68758cf7d70bef600272d2f5d26e7c5f46e8fafe) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - `Post.Author` and `Post.Community` hide their `Avatar` from assistive technology. The parent's one-stop label already names the person or community, so the labelled avatar inside it was announced a second time on Android.

- [#298](https://github.com/delacournz/delacour-ui/pull/298) [`664fb88`](https://github.com/delacournz/delacour-ui/commit/664fb88eab85d6825ac04a4e0b2666629edfa9e2) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - `asChild` keeps the handler it donates when the child forwards an unset one. `<BottomSheet.Trigger asChild><Button onPress={maybe} /></BottomSheet.Trigger>` with `maybe` undefined now opens the sheet; before, the child's `undefined` replaced the trigger's `onPress`.

- [#315](https://github.com/delacournz/delacour-ui/pull/315) [`4e6af39`](https://github.com/delacournz/delacour-ui/commit/4e6af390a70f0f286bd3974bb914da29870b216f) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - `TextAnimation` fixes for font scaling, retargeting and calm motion:

  - `Typing`, `Counting` and the reveal give every text they draw the same font scale cap: cells, the block caret, whitespace and the copies that measure.
  - `Counting` reserves its width from the number on screen. `Rolling` retargets each wheel from where it is now and rounds toward the roll's direction, so an interrupted roll keeps the new direction.
  - When calm motion turns on, `Rolling` settles its wheels and `Rotating` returns to its first phrase.
  - `Typing` calls `onPhraseTyped` for every phrase, even with no hold and no erase or when one frame finishes several, and stops counting the height of a removed phrase.
  - A `line` reveal waits for its lines to be measured before it starts. `onFinished` fires once per play, also when calm motion is turned on or off, and setting `isActive` back to `true` plays the reveal again.
  - `Rolling` retargets a wheel whose direction flips on the same digit. `Rotating` aligns its phrases inside the reserved slot and starts over when its phrase list changes.
  - The clock stops its frame callback once a run finishes.
  - Rows follow the resolved text alignment, so `className` and an inherited alignment count. `capitalize` capitalizes each word, not each letter, in `Typing` and a `character` reveal. Empty lines from hard breaks keep their height.
  - The block caret's fill is generated in every colour.

- Updated dependencies [[`664fb88`](https://github.com/delacournz/delacour-ui/commit/664fb88eab85d6825ac04a4e0b2666629edfa9e2)]:
  - @delacour/react-native-bottom-sheet@0.6.0
  - @delacour/react-native-charts@0.6.0

## 0.5.0

### Minor Changes

- [#252](https://github.com/delacournz/delacour-ui/pull/252) [`56f5d10`](https://github.com/delacournz/delacour-ui/commit/56f5d1026d2884815a71118c34e09ea78a2a9982) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - `Flow` draws its edges, background, connection preview and minimap with Skia instead of `react-native-svg`, so `react-native-skia` is now an optional peer it needs, as `Chart` and `Sketch` do. The background is a runtime shader that stays sharp at any zoom. `useThemeColors` resolves several theme colours in one lookup.

- [#285](https://github.com/delacournz/delacour-ui/pull/285) [`72b02a0`](https://github.com/delacournz/delacour-ui/commit/72b02a0bd707ab22c0bf149ca8c003a6513bfedd) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - `ScrollFade` takes `keyboardAware`, which lifts the end fade above an open keyboard and keeps it there while the content scrolls. Without it the end fade sat under the keyboard, and over a `KeyboardAwareScrollView` it cleared for good after the first scroll. `scrollEdgeOpacity` takes an optional `coveredEnd`, and `resolveKeyboardLift` is the new pure resolver behind the lift.

- [#249](https://github.com/delacournz/delacour-ui/pull/249) [`36b3b80`](https://github.com/delacournz/delacour-ui/commit/36b3b80fe8def84acc3c5a913c576bf32cf92c27) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Signature: the pad draws its strokes with Skia instead of `react-native-svg` — the finished strokes as one recorded picture and the stroke under the finger as a path traced on the UI thread, with no path string built and parsed per frame. `traceStroke` is exported for drawing a stroke into a Skia path builder; `smoothStroke`, `toSVG()` and `toPaths()` are unchanged. `react-native-skia` is now needed by `Signature`.

  Signature: the ref gains `toPNG()`, the signature as a base64 PNG framed and coloured exactly as `toSVG()` with the same options, at `scale` pixels per point. `resolveSignatureExport` and `signaturePngSize` are exported.

- [#251](https://github.com/delacournz/delacour-ui/pull/251) [`73b5b90`](https://github.com/delacournz/delacour-ui/commit/73b5b903a690078dc31764102e57dd64861e309c) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Move to `react-native-skia` 3, the package `@shopify/react-native-skia` was renamed to. The optional `react-native-skia` peer replaces `@shopify/react-native-skia` and needs `>=3.7.3`, which needs Android `minSdkVersion` 26. `Sketch`'s `toPNG()` renders on `Skia.Surface.MakeRaster`.

- [#281](https://github.com/delacournz/delacour-ui/pull/281) [`b6899d6`](https://github.com/delacournz/delacour-ui/commit/b6899d69d8c4eb2397bf24a9943c8cc90f0d5aca) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - SlideButton takes `isLoading`: the handle's glyph gives way to a spinner, the drag is refused and the control announces itself busy — `Button`'s `isLoading`, on the handle.

### Patch Changes

- [#265](https://github.com/delacournz/delacour-ui/pull/265) [`6401689`](https://github.com/delacournz/delacour-ui/commit/6401689a21bcdf39c4d579ee910e6dbf92e50a65) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - An `Attachment` chip stretched wider than its content — a vertical composer tray — now fills its width, so the remove cross sits at the far edge instead of beside the name.

  A chip's upload bar is clipped to the chip's rounded corner, so the end of an indeterminate sweep no longer hangs below the curve.

- [#269](https://github.com/delacournz/delacour-ui/pull/269) [`16f8413`](https://github.com/delacournz/delacour-ui/commit/16f8413724b5468cc2d22a9391ee8a43b9fbc7be) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - `Combobox` opens its sheet at its cap and holds that height while it is open, instead of sizing it to the filtered rows — typing no longer resizes the sheet, and the keyboard arriving no longer moves it. `resolveComboboxSheetHeight` is the new pure resolver behind it.

- [#269](https://github.com/delacournz/delacour-ui/pull/269) [`16f8413`](https://github.com/delacournz/delacour-ui/commit/16f8413724b5468cc2d22a9391ee8a43b9fbc7be) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - `Combobox` keeps its keyboard up while the results scroll; only a drag that carries the sheet down, or a close, puts it away. The sheet's scrollables now take a caller's `keyboardDismissMode` instead of always using `interactive`.

- [#278](https://github.com/delacournz/delacour-ui/pull/278) [`d2c5481`](https://github.com/delacournz/delacour-ui/commit/d2c54818db2e1348dfd97596d995324c8e60cd57) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - `BottomSheet` takes `keyboardLiftLimit="highestSnapPoint"`: the keyboard lifts the sheet no higher than its highest snap point, so a sheet resting there holds still and its body shrinks by the keyboard instead. `Combobox` opens at its full height with it, so its sheet no longer opens half-height, jumps up when the search field's keyboard rises, and drops back as the keyboard leaves on close. `resolveComboboxSheetHeight` takes only `topInset` and `windowHeight` now.

- [#266](https://github.com/delacournz/delacour-ui/pull/266) [`fc37cbd`](https://github.com/delacournz/delacour-ui/commit/fc37cbd9f5e83c28eafb3f1d2af8d07b69390422) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - `Fab.Group`'s actions now grow out of the trigger and collapse back into it along its centre line, instead of scaling about the row's centre and swinging in from the label's side.

- [#283](https://github.com/delacournz/delacour-ui/pull/283) [`f1d20a8`](https://github.com/delacournz/delacour-ui/commit/f1d20a88818994caf23a706238c866cf21c321bd) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - `Input` takes the enclosing `Field.Label`'s text as its `accessibilityLabel` when none is given, so `<Field><Field.Label>Email</Field.Label><Input /></Field>` announces "Email" to a screen reader instead of an unnamed text field. An explicit `accessibilityLabel` still wins. `Textarea` inherits it.

- [#261](https://github.com/delacournz/delacour-ui/pull/261) [`caef9ac`](https://github.com/delacournz/delacour-ui/commit/caef9acdb58e1f6f8f2f5b7065860e1b5188b8ac) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - `Input.Group.Block` no longer stacks the box's vertical padding on its own. A toolbar above the field now sits as far from the border as from its separator, and a footer below it loses the extra space under its counter.

- [#259](https://github.com/delacournz/delacour-ui/pull/259) [`a2cae76`](https://github.com/delacournz/delacour-ui/commit/a2cae763e89421c7db7c1194bc4dd12dfbb54a02) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - MarkdownEditor's preview keeps the write pane's corners: square top corners under a `bar` toolbar, and the write pane's radius at every size.

- [#284](https://github.com/delacournz/delacour-ui/pull/284) [`839fdc5`](https://github.com/delacournz/delacour-ui/commit/839fdc5c9547835ffe59304f847db1d207e2ab84) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Components no longer pass dependency arrays to Reanimated's `useAnimatedStyle`, `useDerivedValue`, `useAnimatedReaction` and `useAnimatedScrollHandler`. Reanimated ignores them on native and warned once per app in development: "Dependencies should only be used on the web and are always ignored on native". Nothing changes at runtime; the worklets still rebuild from their closures.

- [#247](https://github.com/delacournz/delacour-ui/pull/247) [`3090648`](https://github.com/delacournz/delacour-ui/commit/30906486b8cd402a9b0975bbd14a5d2998c5bbad) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - SectionProgress's pill now eases to each section's title width instead of jumping, and the titles slide out and in as the section changes — up for a later section, down for an earlier one. Reduce motion snaps the width and only fades. `useSectionProgress()` gains `index`, the active section's position.

- [#247](https://github.com/delacournz/delacour-ui/pull/247) [`3090648`](https://github.com/delacournz/delacour-ui/commit/30906486b8cd402a9b0975bbd14a5d2998c5bbad) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - SectionProgress's pill now grows into its card as one surface — width, height and corners together, the list fading in as the card opens — instead of swapping a capsule for a scaled-in card. The card hugs a short list and stops at six rows, past which it scrolls. Reduce motion snaps the size and only fades the list.

- [#247](https://github.com/delacournz/delacour-ui/pull/247) [`3090648`](https://github.com/delacournz/delacour-ui/commit/30906486b8cd402a9b0975bbd14a5d2998c5bbad) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - `SectionProgress` draws its ring with Skia instead of `react-native-svg`: a track circle and a fill path trimmed to the progress shared value, with the same size, stroke, colours and twelve o'clock start. `react-native-skia` (already an optional peer) is now needed by `section-progress`. `resolveRingDashOffset` is replaced by `resolveRingTrimEnd` (the clamped 0–1 trim) and `resolveRingOval` (the stroke's centre-line box).

- [#277](https://github.com/delacournz/delacour-ui/pull/277) [`9a556dd`](https://github.com/delacournz/delacour-ui/commit/9a556dd1adebb3c02bc44d732326730a2ac5bfac) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - A searchable `Select` opens its sheet at its cap and holds that height while it is open, instead of sizing it to the filtered rows — typing no longer resizes the sheet, and the keyboard covers its bottom rather than moving its top. A `Select` without search still sizes to its rows. `resolveSelectListMinHeight` is the new pure resolver behind it.

- [#262](https://github.com/delacournz/delacour-ui/pull/262) [`9876ccb`](https://github.com/delacournz/delacour-ui/commit/9876ccbfd6e9dffe801c8c1269cd58818dd4e44f) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - `BottomSheet` takes `keyboardLiftLimit`. Set to `"maxDynamicContentSize"`, a sheet sized to its content is lifted by a keyboard only as far as its cap, decided on the UI thread from the keyboard's first frame. `Select` opts in, so a searchable select no longer shoots to the top of the screen when the keyboard opens and then settles back to its cap.

- [#277](https://github.com/delacournz/delacour-ui/pull/277) [`9a556dd`](https://github.com/delacournz/delacour-ui/commit/9a556dd1adebb3c02bc44d732326730a2ac5bfac) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - A searchable `Select` keeps its keyboard up while the results scroll, as `Combobox` does; only a drag that carries the sheet down, or a close, puts it away.

- [#251](https://github.com/delacournz/delacour-ui/pull/251) [`73b5b90`](https://github.com/delacournz/delacour-ui/commit/73b5b903a690078dc31764102e57dd64861e309c) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Fix Skia canvases — `Chart`, `Flow`, `SectionProgress`, `Signature`, `Sketch`, `Tour` — that came up blank after a JS reload (the dev menu's, or `Updates.reloadAsync` after an OTA update) until something re-rendered them. `react-native-skia` 3.7.3 allocates canvas ids natively, unique for the life of the process, so the optional `react-native-skia` peer now needs `>=3.7.3`.

- [#281](https://github.com/delacournz/delacour-ui/pull/281) [`b6899d6`](https://github.com/delacournz/delacour-ui/commit/b6899d69d8c4eb2397bf24a9943c8cc90f0d5aca) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - SlideButton's trail now fills the whole rail at the end of the travel instead of stopping under the handle's middle.

- [#248](https://github.com/delacournz/delacour-ui/pull/248) [`9ba73a4`](https://github.com/delacournz/delacour-ui/commit/9ba73a442991496cd7a8a93cabb7e9343e54963c) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - `Tour` draws its dimmed mask with Skia instead of react-native-svg: a window-sized rect with the spotlight clipped out, its rounded-rectangle hole derived on the UI thread from the existing shared values rather than rebuilt as a path string every frame. `react-native-skia` is now a peer of `Tour`. `resolveMaskHole` is exported; `buildMaskPath` is deprecated and no longer used by the tour.

  Between steps the hole now crossfades — the old one fades closed while the new one opens — instead of sliding across the screen, and the card stays mounted and glides to its new place instead of blinking out and fading back in. Under reduce motion the card jumps; the hole still fades. Opening the tour now has an entrance: the dim fades up around the first hole and the card follows a beat later, rising a few points into place (reduce motion keeps the fade and drops the rise). `TOUR_CARD_FADE_MS` is now 240. `TOUR_HOLE_FADE_MS`, `TOUR_ENTER_MS`, `resolveTourHoleFadeDuration`, `resolveTourCardEntrance` and `isSameHoleRect` are exported.

- Updated dependencies [[`16f8413`](https://github.com/delacournz/delacour-ui/commit/16f8413724b5468cc2d22a9391ee8a43b9fbc7be), [`d2c5481`](https://github.com/delacournz/delacour-ui/commit/d2c54818db2e1348dfd97596d995324c8e60cd57), [`839fdc5`](https://github.com/delacournz/delacour-ui/commit/839fdc5c9547835ffe59304f847db1d207e2ab84), [`9876ccb`](https://github.com/delacournz/delacour-ui/commit/9876ccbfd6e9dffe801c8c1269cd58818dd4e44f), [`73b5b90`](https://github.com/delacournz/delacour-ui/commit/73b5b903a690078dc31764102e57dd64861e309c), [`73b5b90`](https://github.com/delacournz/delacour-ui/commit/73b5b903a690078dc31764102e57dd64861e309c)]:
  - @delacour/react-native-bottom-sheet@0.3.0
  - @delacour/react-native-charts@0.2.0

## 0.4.1

### Patch Changes

- [#238](https://github.com/delacournz/delacour-ui/pull/238) [`936cff3`](https://github.com/delacournz/delacour-ui/commit/936cff334a7efb28026302bb9f72fe8201667bb0) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Calendar: a `secondary` range's start and end circles are one even colour — the band now runs under the whole circle instead of half of it.

- [#244](https://github.com/delacournz/delacour-ui/pull/244) [`cb11cbb`](https://github.com/delacournz/delacour-ui/commit/cb11cbbcf216dd5fadf2f34300690839fbe77789) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - `add --tests` copies each component's `bun test` suites beside it, records them in the lock, and asks for `@types/bun`; `update` keeps copied tests current and `update --tests` brings them in. The registry ships each item's tests in a separate `tests` list, so older CLIs are unaffected.

- [#246](https://github.com/delacournz/delacour-ui/pull/246) [`292d502`](https://github.com/delacournz/delacour-ui/commit/292d502bbcd141a17c65e62d09defe080afb6a4d) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - `add --tests` writes copied suites for the project's own runner — Vitest, Jest or Bun, read from `package.json` or set with `tests.runner` in `native-components.json` — and asks for that runner's packages instead of `@types/bun`. The shipped suites keep to the API all three share, and the registry build fails on one that does not. `add --tests` and `doctor` check that the runner can run them — its packages, a Jest config or a Vitest alias, and `tsconfigRaw` on Expo's tsconfig — and name the fix.

- [#241](https://github.com/delacournz/delacour-ui/pull/241) [`3c76b6c`](https://github.com/delacournz/delacour-ui/commit/3c76b6cd6cc9242ee04a0ffc3b74f4785c9cc551) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Item, ListGroup.Item and GridItem: `asChild` takes a single child element as written. The text wrap (and GridItem's background ordering) always rebuilt the children as an array, which `Pressable`'s `Children.only` rejects even with one element, so `<Item asChild onPress={…}><View /></Item>` threw. Under `asChild` the children now pass through untouched, and without it a lone element comes back as that same element. The wrap is one shared helper, `lib/wrap-text-children`.

- [#243](https://github.com/delacournz/delacour-ui/pull/243) [`c0b0a87`](https://github.com/delacournz/delacour-ui/commit/c0b0a87b4a32c164eb34f6fc664abd01f821ff6f) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Copied components no longer assume Bun or cite tests that are not copied. `add` strips maintainer-only notes and test-file rows from each component's `AGENTS.md`, the registry build fails on any shipped file that names Bun or an unshipped test, and the CLI prints Expo commands for the project's own package manager. The agent skill shows `npx` with its pnpm, yarn and bun equivalents.

- [#240](https://github.com/delacournz/delacour-ui/pull/240) [`2f6f1d3`](https://github.com/delacournz/delacour-ui/commit/2f6f1d398bfb30c72a24fcfd7e8983f782f5f79a) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Pressable: TalkBack's double-tap-and-hold now reaches `onLongPress` through a `longpress` accessibility action on Android, behind the same `disabled` / `busy` guard as the press. Screen-reader activation and long press are dispatched by `dispatchPressableAccessibilityAction`, which fires each handler once and never on a gated control.

- [#242](https://github.com/delacournz/delacour-ui/pull/242) [`3f1cfb8`](https://github.com/delacournz/delacour-ui/commit/3f1cfb8dbe1b92ecb1ac130113b50f623bc09d1c) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Export every public variant axis from its component's entry point. `BADGE_MATERIALS` / `BadgeMaterial`, `BUTTON_MATERIALS` / `ButtonMaterial`, `SURFACE_MATERIALS` / `SurfaceMaterial` and `SCROLL_SHADOW_ANCHORS` / `ScreenScrollShadowAnchor` were declared but only reachable by importing a component's internal files; `@delacour/react-native-ui/text-animation` now also exports `TextAnimationEffectKind`, `TextAnimationCaretKind`, `TextAnimationSlideFrom` and a new `TEXT_ANIMATION_SLIDE_DIRECTIONS`. A package test now fails for any axis left unexported.

## 0.4.0

### Minor Changes

- [#211](https://github.com/delacournz/delacour-ui/pull/211) [`f8dadbe`](https://github.com/delacournz/delacour-ui/commit/f8dadbeeb5232d4ceff641831481010b451238d7) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Add `Breadcrumb` — the path to the current screen, links back up each level and the current page last.

  - `Breadcrumb.List` counts its direct `Breadcrumb.Item`s and puts a separator between every pair, none after the last. A hand-placed `Breadcrumb.Separator` stands in for the automatic one beside it, and the root's `separator` replaces the chevron everywhere.
  - Past `maxItems` the middle folds into an ellipsis, keeping `itemsBeforeCollapse` and `itemsAfterCollapse` at each end; `onEllipsisPress` makes it a button and hands over the hidden indices. `overflow="scroll"` runs the trail on in a horizontal scroller opened at the current page.
  - `Breadcrumb.Link` is a `Pressable` announced as a link with a 44-point target and takes an `onPress` — no router coupling. `Breadcrumb.Page` is announced selected; separators are hidden from screen readers; chevrons flip in right-to-left layouts.
  - `sm` and `md` sizes, on the caption and body text steps.
  - `delacour add breadcrumb` copies it into a project.

- [#216](https://github.com/delacournz/delacour-ui/pull/216) [`b31b518`](https://github.com/delacournz/delacour-ui/commit/b31b51866b44c109a141f8973f88c42dc0ba6aa5) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Add `CircularText` — text set around a circle, optionally turning

  The text sits on a `react-native-svg` `TextPath`, laid out once by the platform's shaper and closed
  exactly with `textLength`. `span` is a full ring, an arc or natural spacing; `side` stands the glyphs
  outside or inside the circle; `repeat="fill"` repeats a phrase until the ring closes. `spin` is a
  steady `loop` in degrees per second, driven by a frame-callback integrator so a `pause` (by press or
  by state) eases to a halt and resumes without a snap, or a `controlled` angle from a shared value.
  `centerContent` stays upright and independently accessible, the ring reads once with separators
  stripped, and a `loop` holds still under reduce motion or `isMotionCalm`.

- [#182](https://github.com/delacournz/delacour-ui/pull/182) [`93189f8`](https://github.com/delacournz/delacour-ui/commit/93189f853a43a560b532d9971e41c1f7b121f574) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Add `ColorPicker` — pick a colour by dragging, typing or tapping a preset.

  - Compound anatomy: `ColorPicker.Area` (saturation and brightness), `.Hue`, `.Alpha`, `.Preview`, `.Input` (a hex field), `.Swatches` / `.Swatch`, `.Content` and `.Trigger`. A bare `<ColorPicker />` draws the area, the hue track and the field.
  - Every drag runs on the UI thread through one shared value, so nothing re-renders while a finger moves. `onValueChange` fires per frame, `onValueCommit` once a change settles.
  - Accepts hex (3, 4, 6, 8 digits), `rgb()`, `rgba()`, `hsl()` and `hsla()`; reports in `format` — `hex`, `rgb` or `hsl`. Greys and black keep their hue, and a controlled echo never drifts it.
  - `hasAlpha` adds an opacity track whose fade keeps the same RGB end to end. `presentation="sheet"` puts the surface in a `BottomSheet` behind a trigger row drawn on `Input`'s box.
  - Joins `Field`, takes `Input`'s sizes and variants, and is adjustable for screen readers in every axis, announcing on commit.
  - The `color-picker` subpath imports `BottomSheet`, so it needs `@delacour/react-native-bottom-sheet` installed even inline.
  - `delacour add color-picker` copies it into a project.

- [#206](https://github.com/delacournz/delacour-ui/pull/206) [`e6dc71c`](https://github.com/delacournz/delacour-ui/commit/e6dc71c92576381c08253c58aed99de797cd5fa2) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Add `Compare`, two layers of one frame with a seam the finger drags across — before and after, one screen in two themes, a redesign against the original. The front layer is revealed by a sliding mask rather than resized, so both halves stay in register; the handle is an `adjustable` with stepped assistive actions, snap points on release, haptics at stops and bounds, horizontal or vertical orientation, and a `grab` mode that leaves vertical scrolling to the list

- [#190](https://github.com/delacournz/delacour-ui/pull/190) [`bcbaaea`](https://github.com/delacournz/delacour-ui/commit/bcbaaea43d31b30e8c9e67271eb844439962bc98) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Add `Direction`, a per-subtree LTR/RTL wrapper with `useDirection` and `useDirectionSign`.

  - `<Direction dir="rtl">` mirrors its subtree on the next frame — rows reverse, `start`/`end` insets swap — with no restart and no remount, and nests: an inner `<Direction dir="ltr">` holds a phone number's order inside an RTL card.
  - Uniwind's `rtl:` and `ltr:` variants resolve against the nearest `Direction`, not the app.
  - `useDirection()` and `useDirectionSign()` report the direction to gesture and `translateX` maths. Outside any `Direction` they fall back to `I18nManager.isRTL` rather than throwing.
  - Worklet-safe helpers — `resolveDirection`, `directionSign`, `physicalSide`, `mirrorX`, `logicalDelta` — for code that runs on the UI thread.
  - `delacour add direction` copies it into a project.

- [#222](https://github.com/delacournz/delacour-ui/pull/222) [`e4e27d0`](https://github.com/delacournz/delacour-ui/commit/e4e27d07824d617912a37812d1bd0fed10aa0552) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Add ImageViewer: a fullscreen gallery that opens from a thumbnail, with pinch, pan and double-tap zoom, swipe between images and drag-to-dismiss, plus the `media` / `media-foreground` colour tokens.

- [#208](https://github.com/delacournz/delacour-ui/pull/208) [`720b3b8`](https://github.com/delacournz/delacour-ui/commit/720b3b81483e3a9846049454b096d9328a5e7501) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Add `MessageScroller`, a conversation list anchored at the newest message

  It follows new messages while the reader is at the end and leaves them alone once they have
  scrolled up, with a floating "jump to latest" button carrying an unread count. Older history loads
  when the reader reaches the top, guarded to one request per page, and lands without moving the
  viewport. The list rises with the keyboard, draws day separators and an unread divider, and passes
  each message's place in its sender's run to `renderMessage`. `useMessageScrollerState` drives the
  same behaviour on another list, such as `Screen.ChatList`.

- [#218](https://github.com/delacournz/delacour-ui/pull/218) [`ff22d48`](https://github.com/delacournz/delacour-ui/commit/ff22d48e480cb1161d55f7397dc8ee3e56836401) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Add `Message`, a chat bubble with incoming and outgoing sides, run-aware logical corners, an avatar gutter, author and timestamp, delivery receipts with retry, reactions, actions and a typing indicator — read by a screen reader as one composed label

- [#205](https://github.com/delacournz/delacour-ui/pull/205) [`8732bb9`](https://github.com/delacournz/delacour-ui/commit/8732bb9ecc9c94dca439f4cbeca5e7f54b5926ed) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Add `Pagination`, for moving through the pages of a result set. The `numbers` variant draws a
  fixed-length run of page numbers and gaps, so the number under the reader's thumb never slides away
  as the window moves; a gap never hides a single page, and tapping one jumps `pageJump` pages.
  `compact` draws one "3 / 12" readout that VoiceOver swipes a page at a time, and `simple` the two
  labelled arrows alone. `Pagination.Summary` and `Pagination.Status` ("41–60 of 472") sit at the
  leading edge. A controlled `page` outside `[1, count]` is drawn clamped and reported once through
  `onPageChange`. `sm` targets reach 44 points with hit slop. `delacour add pagination` copies it in.

- [#200](https://github.com/delacournz/delacour-ui/pull/200) [`d612861`](https://github.com/delacournz/delacour-ui/commit/d6128617dd7b7cecb274f6811deb8ae5b8dda474) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Add `Post`, a social card in four shapes — feed, vote, compact and media — with an author, a tokenised body with tags, mentions and links, a fixed-shape media frame with a scrim, stats whose glyph fills and whose count rolls, and a score pill; all counts and votes stay caller state

- [#219](https://github.com/delacournz/delacour-ui/pull/219) [`698fd6f`](https://github.com/delacournz/delacour-ui/commit/698fd6f779fff9bb2464008a931913a669d13cf4) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Add `QRCode`: a string a camera can read, drawn as one `react-native-svg` path, with an optional
  `QRCode.Logo` in the middle

  The encoder is in-house and dependency-free — numeric, alphanumeric and UTF-8 byte modes, versions
  1–40, levels L/M/Q/H — and is exported as `encodeQr` and `useQRCode` for custom renderers. Three
  module styles (`square`, `rounded`, `dots`) keep the finders concentric; modules snap to whole device
  pixels; a logo forces level H and grows the version until every block stays recoverable. The tile is
  dark-on-light in both themes, and an inverted or low-contrast pair warns in development. The
  registry now also skips `*.test-helpers.ts` and `*.fixtures.ts` alongside tests.

- [#195](https://github.com/delacournz/delacour-ui/pull/195) [`b2719e6`](https://github.com/delacournz/delacour-ui/commit/b2719e63f7e8ae07ae24b14593ee999e4b740a02) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Add `Questionnaire` — a guided form, one question at a time. Six question kinds (single and multiple choice with a free-text "Other", text, rating, a numbered scale and yes/no), conditional questions that drop their stale answers, Back that follows the questions actually visited, deliberate skips, a dimmed-not-disabled Next that explains a blocked answer, async submit, controlled answers and navigation, and bar, stepper or count progress. The flow's rules are exported as pure functions, so a server can re-validate a submission.

- [#223](https://github.com/delacournz/delacour-ui/pull/223) [`82c569b`](https://github.com/delacournz/delacour-ui/commit/82c569b3d5557937e46a17cbb1b788fcc7c775ce) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Add `SectionProgress` — a floating pill over a long reading screen: a ring filling with scroll progress beside the title of the section being read, opening a card that lists every section.

  - Reads `useScrollSections`: `scroll` drives the ring and the reveal, `value` takes `activeId`, `onValueChange` takes `scrollTo`. The ring runs on the UI thread, so scrolling renders nothing; a jump eases over 180ms.
  - Six placements against the safe area, an `offset`, and a `revealAt` that latches once crossed. The panel grows out of the pill, scrolls past six rows, and closes on an outside tap, the escape gesture or Android back.
  - `SectionProgress.Item` takes a `color` for its marker and for the ring while it is active. `progress` overrides the scroll; `isOpen` / `onOpenChange` control the panel; `haptic` plays on a section change.
  - VoiceOver reads "Sections, Pricing, 42 percent"; opening moves focus to the active section. Reduce motion turns the panel's scale into a fade.
  - `delacour add section-progress` copies it into a project, with `use-scroll-sections`.

- [#214](https://github.com/delacournz/delacour-ui/pull/214) [`d370d83`](https://github.com/delacournz/delacour-ui/commit/d370d83b91d231f6a6bfa8c8d709b5e6cf6943b3) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Add `SectionRail` — a thin rail of bars along a screen edge, one per section of a long screen, that opens into a labelled outline.

  - `SectionRail.Trigger` holds one `SectionRail.Bar` per section and `SectionRail.Content` one `SectionRail.Item` per row; `level` shortens a bar and indents its row by the same step. The active bar's colour eases in, and the active row is drawn in the foreground.
  - Tap the rail to open the outline, or scrub: drag along it and the row under the finger highlights — mapped on the UI thread, with an optional `haptic` tick per section crossed — and releasing jumps there. A pick lingers for `closeDelay` before closing; an outside tap or Android's back closes it.
  - `placement` (`end`, `start`) and `align` (`center`, `bottom`) are logical and mirror in right-to-left; the rail clears the safe area by `offset`. It fills its container and passes every other touch through, so the content under it keeps scrolling.
  - Pairs with `useScrollSections`: `value={sections.activeId}` and `onValueChange={sections.scrollTo}`. `value={undefined}` stays controlled, so a hook's empty first value does not flip modes.
  - One `adjustable` element to VoiceOver, named "Sections" and valued by the active title; swiping steps through the sections and focus lands on the active row when the outline opens.
  - `delacour add section-rail` copies it into a project, along with `use-scroll-sections`. The registry builder now reads a `registryDependencies` list from `ITEM_META` for edges no import records.

- [#221](https://github.com/delacournz/delacour-ui/pull/221) [`44a5182`](https://github.com/delacournz/delacour-ui/commit/44a5182c4cd2c84a9c2a0c5d150fe126b849a9af) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Add `Sortable` — a vertical list the user reorders by dragging.

  - Rows move by transform on the UI thread, so a drag renders nothing; `onReorder(order, { id, from, to })` fires once, after the row lands, and the transforms clear in the commit that renders the new order.
  - `activation="handle"` drags from `Sortable.Handle`; `"long-press"` lifts the whole row after `longPressDelay`. A row changes slot when its edge crosses the next row's midpoint, at any heights.
  - `isPinned` rows never move and the others reorder around them; `isDisabled` rows cannot be lifted.
  - `scrollRef` auto-scrolls the enclosing scroller near its edges. `haptic` plays one feedback on lift and one per slot passed.
  - Screen readers get Move up / Move down actions and "Position 2 of 5", with the new position announced.
  - `reorderItems` and `useSortableItem` are exported. `delacour add sortable` copies it into a project.

- [#179](https://github.com/delacournz/delacour-ui/pull/179) [`a566fa1`](https://github.com/delacournz/delacour-ui/commit/a566fa1dde77e74598a4680c7861336135e24c43) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Add `SplitView`, two stacked panes with a drag row that settles on named snap points.

- [#177](https://github.com/delacournz/delacour-ui/pull/177) [`c7c5930`](https://github.com/delacournz/delacour-ui/commit/c7c59302bf1363236644a4ff074ee704af277928) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Add `Splitter`, resizable panes divided by draggable, adjustable handles, sized in percent.

- [#198](https://github.com/delacournz/delacour-ui/pull/198) [`424b075`](https://github.com/delacournz/delacour-ui/commit/424b0756212fe7b8e08c7ffa8a60ce5de457eded) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Add `TagInput` — free-form tags typed into one field box, each a removable chip

  Return or a delimiter commits the text as a chip and keeps the keyboard up; a paste holding
  delimiters lands as several tags. Duplicates, a `max` and a `validate` hook refuse tags through
  `onReject` with a reason, and `allowOverflow` accepts past `max` while marking the field invalid.
  Backspace on an empty field arms the last chip, and a second removes it. The box is `Input`'s, it
  joins an enclosing `Field`, and tags and draft are each controlled or uncontrolled.

- [#220](https://github.com/delacournz/delacour-ui/pull/220) [`b34c88f`](https://github.com/delacournz/delacour-ui/commit/b34c88f04f23e1a928df4521e0b38265e583571d) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Add `TextAnimation` — five ways a piece of text or a number arrives, on one clock.

  The root reveals a string by word, character or line with a fade, slide or scale, staggered
  forward, in reverse, from the centre or in a seeded random order. `TextAnimation.Typing` types a
  phrase or cycles several with a bar or block caret, `TextAnimation.Rotating` swaps one word in
  place inside a sentence, `TextAnimation.Counting` tweens a formatted number on the UI thread, and
  `TextAnimation.Rolling` rolls an odometer whose wheels take the short way round. Nothing reflows
  while it plays, a screen reader hears the final text once, and under reduce motion every part shows
  its final text on the first frame.

- [#212](https://github.com/delacournz/delacour-ui/pull/212) [`b431d88`](https://github.com/delacournz/delacour-ui/commit/b431d88799fe32e1c43894a6ed75d9a96812a3fc) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Add `Tour` — a guided walkthrough: the screen dims, a hole opens around one control, and a card beside it explains it.

  - Wrap each control in a `Tour.Step` with an `order` and a `title`; the tour sorts the steps, measures the current one in window coordinates and re-measures on rotation. `onStepChange` fires first, so a target can be scrolled into view.
  - The hole is an SVG cutout, `rect` or `circle`, that glides between targets on the UI thread and jumps under reduce motion. `shape`, `padding`, `radius` and `placement` are set on the tour and overridden per step.
  - The card sits below the hole when it fits and above otherwise, centred and clamped to the safe area. Next, Back, Skip and Done, a "2 of 5" progress, and every label replaceable.
  - A React Native `Modal` by default; `isInteractive` draws inside the tour's root and passes touches inside the hole through to the control.
  - Open with `defaultOpen`, the `isOpen` triple or `useTour().start()`. `onFinish` and `onSkip` are where an app records that the tour was seen.
  - Focus moves to the card on each step; VoiceOver's escape and Android back skip when dismissible.
  - `delacour add tour` copies it into a project.

- [#207](https://github.com/delacournz/delacour-ui/pull/207) [`a1079b2`](https://github.com/delacournz/delacour-ui/commit/a1079b25597b5439945b60ac5950da8c20d39fc7) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Add `Tree` — a hierarchy opened one level at a time, with branches that expand and collapse and
  optional single or multiple selection. Depth comes from context, closed groups unmount, and
  `hasChildren` marks a lazy branch before its children load.

- [#183](https://github.com/delacournz/delacour-ui/pull/183) [`4cc10e3`](https://github.com/delacournz/delacour-ui/commit/4cc10e3aab8c323dd5330a244f0b421e4764eb25) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Add AnimatedBadge, a status pill that rolls its content and springs its width when the status changes.

- [#192](https://github.com/delacournz/delacour-ui/pull/192) [`2d0b288`](https://github.com/delacournz/delacour-ui/commit/2d0b28807cb919be250eccbb70ad024d5a0a7049) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Add `Attachment` — a file, image, video or recording with a thumbnail, size, upload state and remove

  `AttachmentMedia` is discriminated by `kind`, so an image without a `source` is a type error. Three
  layouts — `chip` for a composer, `tile` for a photo tray, `card` for inside a message — at three
  sizes. Upload stays the app's: `status` is `idle`, `uploading` (determinate or looping), `error`
  with the app's message, or `done`, and `onRemove` / `onRetry` compose their controls in beside the
  press target so a remove tap never opens the attachment. A screen reader meets one element with a
  composed label, progress in ten-point steps and remove / retry as actions. `Attachment.Group` is a
  horizontal tray that fades attachments in and out and slides the rest along, stilled under calm
  motion. `delacour add attachment` installs it.

- [#175](https://github.com/delacournz/delacour-ui/pull/175) [`0a4b432`](https://github.com/delacournz/delacour-ui/commit/0a4b432644ec8a8b59c83fb6b7d7ab6bbcfe9304) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Add `Combobox` — a long or remote list behind a field-shaped trigger, filtered as you type in a bottom sheet.

  - The sheet opens with its search field focused once it has settled. The default filter matches the label and `keywords` case- and accent-insensitively; `filter={{ kind: "custom", match }}` takes a predicate and `{ kind: "none" }` shows the options as given, for a server. The matched run of each label is bold, through accents.
  - Single selection by default, where a pick closes the sheet; `selectionMode="multiple"` keeps it open and shows removable chips on the trigger (folding into `+N`) and above the search field, with a two-step Backspace remove. `value` and `onValueChange` are typed per mode; `maxSelected` disables the rest once reached.
  - The query is controlled separately with `inputValue` and `onInputValueChange`, which reports `type`, `select`, `clear` or `close`. A picked option stays on the trigger after a server's results move on. `allowCustomValue` offers the typed text as a value.
  - Built from Select's leaves — the same trigger box and option rows — and joins `Field` the same way. `isClearable`, `isReadOnly`, `isLoading`, `Combobox.Empty` and a replaceable `Combobox.Trigger` cover the rest; the result count is announced to screen readers.
  - Needs `@delacour/react-native-bottom-sheet` and `BottomSheetProvider`. `delacour add combobox` copies it into a project, along with `select`, `chip` and `bottom-sheet`.

- [#174](https://github.com/delacournz/delacour-ui/pull/174) [`7557b64`](https://github.com/delacournz/delacour-ui/commit/7557b64dbff0e9a869faee8d66e9b181af48c95e) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Add `Countdown`, the time left until a fixed moment, read from the wall clock on every tick

  It reads the clock rather than decrementing a counter, so it is right after the app was backgrounded or the
  device slept, and it re-reads on returning to the foreground. Seconds round up — the final second shows `0:01`
  and `onComplete` fires once at zero, re-arming when `to` moves into the future. `units` picks which units show,
  the largest absorbing everything above it; `trim` drops leading zero units. `variant` is `segmented` — boxed
  digits that slide per changed digit, with captions from `labels` — or `inline`, one tabular run. `urgentBelow`
  turns the digits destructive. The `timer` label is coarse and names seconds only in the final minute.
  `bunx delacour add countdown` copies it into a project.

- [#172](https://github.com/delacournz/delacour-ui/pull/172) [`7bc6b74`](https://github.com/delacournz/delacour-ui/commit/7bc6b741931907a0bfd651c8a9e517165d8ee234) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Add `DatePicker`, a field-shaped trigger that shows a date (`mode="single"`), a range (`"range"`) or several (`"multiple"`) and opens a `Calendar` in a bottom sheet to change it. The sheet closes when the pick is finished — on a day, on a range's second end, or on Done for several — and a half-picked range is held inside the sheet rather than reported. The trigger is the `Input` box at every `size` and `variant`; its text is formatted from the value through the calendar's `Intl` formatters, with `format` and `formatRange` overrides and a long-form screen-reader value. `minDate`/`maxDate`/`disabledDates`, `locale` and week start pass to the calendar; `isOpen`/`onOpenChange` and the value work controlled or uncontrolled; Clear, read-only, `presentation="inline"`, and `isInvalid`/`isDisabled`/label/label-tap from a `Field`. Needs `BottomSheetProvider`. `bunx delacour add date-picker` copies it.

- [#199](https://github.com/delacournz/delacour-ui/pull/199) [`0a6db15`](https://github.com/delacournz/delacour-ui/commit/0a6db15d372408b2c3e149b9cb550fd96bb7a177) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Add `DateTimePicker`, one field for a date and a time of day picked together: an `Input`-shaped trigger that opens a `Calendar` and `TimePicker`'s wheel in one bottom sheet with one Done, or draws them in place with `presentation="inline"`. The value is a whole `{ date, time }` or `null`, never half — a day picked first takes the time from the clock, rounded up onto `minuteStep`; a time picked first lands on today or the nearest allowed day — and every pick and settle reports it, so Done only closes and announces. `layout="tabs"` (default) puts Date and Time behind tabs and moves to Time once after the first date pick; `layout="stacked"` draws the calendar over a time row that opens the wheel. `minDateTime`/`maxDateTime` are one window that bounds the calendar to its days and the wheel to its times on those days only, re-clamping the time when the date moves; plus `disabledDates`, `hourCycle`, `showSeconds`, `locale`, a custom `format`, `isClearable`, controlled or uncontrolled value and open state, and the `Field` cascade. The subpath exports the pure `DateTimeValue` helpers — `toNativeDate`/`fromNativeDate`, `formatDateTime`, `serialiseDateTime`/`parseDateTime`, `clampDateTime`, `timeBoundsForDate` and more. Needs `BottomSheetProvider`. `bunx delacour add date-time-picker` copies it.

- [#226](https://github.com/delacournz/delacour-ui/pull/226) [`c6f3e76`](https://github.com/delacournz/delacour-ui/commit/c6f3e76b1f0a421d09107793dea1acfcb3c18361) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Move to Expo SDK 58: React Native 0.88, React 19.3, Gesture Handler 3

  The peer floors are now `react-native >=0.88` and `react-native-gesture-handler >=3.3`. React Native
  0.88 types its components through the strict API by default, so every ref is typed as the host
  instance it receives — `ViewInstance`, `TextInputInstance`, `ScrollViewInstance` — rather than as
  the component, and `ScreenScrollViewRef` is now `ScrollViewInstance`. Those types do not exist
  before 0.88. The sheet's and the drawer's pans keep the builder API under Gesture Handler 3's
  `LegacyPanGesture` type. The CLI's
  `verify:expo` scaffolds against SDK 58.

- [#170](https://github.com/delacournz/delacour-ui/pull/170) [`aa15324`](https://github.com/delacournz/delacour-ui/commit/aa15324729cd5d769cf50266e4b29cdea20b2726) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Add `FlipCard` — two faces of one card and a turn between them

  `FlipCard.Front` sits in flow and sizes the card, `FlipCard.Back` fills it, and `FlipCard.Trigger`
  turns it under every trigger. `trigger` is a discriminated union: `"press"` (a tap anywhere),
  `"swipe"` (a drag that scrubs the turn, rubber-bands past either rest and settles on the nearer face
  or the way it was flicked; `swipeDistance` exists only here) and `"manual"` (only `face`, the ref's
  `flip()` / `flipTo()` or a trigger). The face is state and the rotation follows it: the hidden face
  leaves the accessibility tree and stops taking touches the moment a turn is committed, which face is
  drawn is decided by the angle rather than `backfaceVisibility`, the settled face is announced, and a
  gesture card always offers an `activate` action. Under reduce motion or `isMotionCalm` the faces
  crossfade instead of turning. `delacour add flip-card` installs it.

- [#173](https://github.com/delacournz/delacour-ui/pull/173) [`f1d5ff8`](https://github.com/delacournz/delacour-ui/commit/f1d5ff85feb381f3b15901f7ced7ea175c30e94c) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Add `Flow`, a pan-and-zoom canvas of nodes joined by edges that route themselves — handles, groups, drag-to-connect, controls, a minimap and assistive move/connect/delete actions, all reporting to an app that owns the graph.

- [#202](https://github.com/delacournz/delacour-ui/pull/202) [`ccdc785`](https://github.com/delacournz/delacour-ui/commit/ccdc785ff27b161d1c368f20edc50ffa4e8b8b88) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Add Frame, a titled shell with a header action, a divided tray of rows, labelled sections and a footer.

- [#189](https://github.com/delacournz/delacour-ui/pull/189) [`9319bf3`](https://github.com/delacournz/delacour-ui/commit/9319bf3caadc88d56726dea8367cbc3d685cb087) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Add `GridItem` and `GridItem.Group`, a bento tile grid with whole-cell spans

  `GridItem.Group` measures its width, sizes a cell from `columns`, `gap` and `aspect` or `rowHeight`, and
  places each direct child first-fit in writing order from its `colSpan` and `rowSpan`, on pixel-snapped edges
  and the logical `start` inset. It reserves its height before the first measure, so nothing jumps, and glides
  tiles to new cells on a relayout unless reduce motion is on. `GridItem` takes four variants and two sizes,
  renders a `Pressable` only when it has a press handler, and announces itself as one stop labelled from its
  title, value and description. Parts: `Background`, `Media`, `Title`, `Value`, `Description`, `Footer` and
  `Actions`; `useGridItem()` and `useGridItemGroup()` expose the tile's box and the group's cell size, and
  `bunx delacour add grid-item` copies it into a project.

- [#186](https://github.com/delacournz/delacour-ui/pull/186) [`3b9e383`](https://github.com/delacournz/delacour-ui/commit/3b9e38394fae796a20cda65a002ebe5e221cd560) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Add `Input.Group.Button`, `Input.Group.Separator` and `Input.Group.Block`, decorative decorators, and `Textarea` inside a group

  - `Input.Group.Prefix` / `.Suffix` take `isDecorative`, which hides them from screen readers and lets
    touches through to the field. It defaults to true when every child is bare text or an `Icon`.
  - `Input.Group.Button` is a `Button` sized one step below the box (square when icon-only), disabled
    with the group without fading twice, and warns in development when icon-only with no label.
  - `Input.Group.Separator` draws a hairline whose direction comes from where it is written: vertical
    in the row, horizontal between a block and the row.
  - `Input.Group.Block` adds a full-width section above (`position="start"`) or below (`"end"`) the
    field inside the same border and focus ring. The group always renders an inner row, so adding a
    block never remounts the field.
  - `Textarea` reads the group's context and drops its own box, so a message composer is one box.

- [#176](https://github.com/delacournz/delacour-ui/pull/176) [`4b21258`](https://github.com/delacournz/delacour-ui/commit/4b21258b4ef10ff944c9d687160ed25cf3a54023) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Add `Leaderboard`: ranked people or teams with standard competition ties, the top three on a podium of growing bars or lifted cards, a movement column, and the highlighted entry pinned below the `limit` cut with its true rank.

  Its podium and rows read entries in any order and rank them stably, `order="asc"` for times; `unit` is spoken after every value. `bunx delacour add leaderboard` copies it into a project.

- [#191](https://github.com/delacournz/delacour-ui/pull/191) [`500a0c0`](https://github.com/delacournz/delacour-ui/commit/500a0c07e967278d443ef57b55ce6611064877de) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Add `MarkdownEditor`, a Markdown field with a formatting toolbar, a monospaced write pane and a rendered preview

  The toolbar wraps a selection or inserts markers at the caret, toggles a format off when pressed
  again, applies headings, quotes and lists to every touched line, and lights from the caret. Return
  continues a list. The preview draws the toolbar's subset on the `Text` presets and opens a link only
  for http, https, mailto and tel. It joins `Field` like `Input`, comes in a `bar` or `pill` toolbar,
  and ships `applyMarkdownCommand`, `continueMarkdownList` and `parseMarkdown` as plain functions. The
  CLI adds it with `delacour add markdown-editor`.

- [#188](https://github.com/delacournz/delacour-ui/pull/188) [`402ffc7`](https://github.com/delacournz/delacour-ui/commit/402ffc75452df2f3cb5e0b8ca1e2a522fa8b2a66) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Add `Marker`, a centred inline note for steps and day breaks between conversation turns

  It comes as a bare `default` row, a hairline `border` capsule, or a `separator` label ruled to both edges. With no handler it is a plain view read as text; give it `onPress` or `onLongPress` and it becomes a pressable announced as a button. `Marker.Content shimmer` breathes the text on the UI thread while a step runs and announces the marker busy, stilled under reduce motion. `bunx delacour add marker` copies it in.

- [#196](https://github.com/delacournz/delacour-ui/pull/196) [`9f3e5ab`](https://github.com/delacournz/delacour-ui/commit/9f3e5abd8a7544205cae6152ceb6877390aa3df1) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Add `Marquee`: content that travels across its container on a loop at a speed in points per second — horizontal or vertical, edge fades, held on touch, `Marquee.Group` to keep rows in step, and a still, hand-scrollable strip under reduce motion.

- [#203](https://github.com/delacournz/delacour-ui/pull/203) [`136bf8c`](https://github.com/delacournz/delacour-ui/commit/136bf8cc5b9ba231bf774c9ea91f2789dcb71106) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Add `Support`: the chrome around a help conversation — availability, channels, topics, past requests, articles, and a thread's agent, ticket, handoff, suggested replies, note and resolution.

- [#184](https://github.com/delacournz/delacour-ui/pull/184) [`ebb7ed7`](https://github.com/delacournz/delacour-ui/commit/ebb7ed7947478725ed7100e1a2ce5e0334a439e4) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Add `NumberInput` — a number between a minus and a plus

  Tap a stepper to move by `step`, hold it to repeat after 400ms and accelerate, or type: while
  focused the field takes half-typed text (`""`, `"-"`, `"1."`) and commits on blur or submit, so it
  never fights the person typing. Every path goes through one reconcile — snapped to the step, held
  inside `[min, max]`, rounded to the step's precision — and `onValueChange` fires only on a committed
  change. The box is `Input.Group`'s, so it takes `Input`'s variants and sizes and an enclosing
  `Field`'s label, invalid and disabled state. `formatOptions` formats the value at rest through
  `Intl`; `commitMode="validate"` keeps an out-of-range number and flags it instead of clamping. The
  field is `adjustable` with increment and decrement actions for VoiceOver and TalkBack. The parse,
  format and step maths are exported as pure helpers. `bunx delacour add number-input` installs it.

- [#215](https://github.com/delacournz/delacour-ui/pull/215) [`79c4a7c`](https://github.com/delacournz/delacour-ui/commit/79c4a7c29cfd755385efea754dff51bd89f9dcde) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Add `OtpInput`, a one-time code or PIN drawn as a row of cells over one hidden `TextInput`, so the number pad, a paste, iOS's QuickType code from Messages and Android's SMS autofill all fill every cell at once. Every change is sanitised to `pattern` (`digits`, `alphanumeric`, `alphabetic` or a one-character `RegExp`) and cut to `length`; `onComplete` fires once per transition to a full code with a `success` haptic. `groupSize` draws separators between groups, or write the anatomy out with `OtpInput.Group`, `OtpInput.Slot` and `OtpInput.Separator`. `isMasked` draws dots without switching off autofill, the caret holds still under reduce motion, the row is one accessible element, and `isInvalid` / `isDisabled` cascade from a `Field`. `bunx delacour add otp-input` copies it.

- [#217](https://github.com/delacournz/delacour-ui/pull/217) [`6e86b00`](https://github.com/delacournz/delacour-ui/commit/6e86b00e2ac781b6781bef66600fb89f384c69d2) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Add PageHeader: the head of a profile or place screen — a cover that reaches under the status bar, an avatar lifted over its edge, a title block, actions and a strip of stats that compacts on screen and reads in full. Add a `2xl` (96pt) Avatar size.

- [#178](https://github.com/delacournz/delacour-ui/pull/178) [`fdfe40e`](https://github.com/delacournz/delacour-ui/commit/fdfe40e864845850929f5257e1204a021b8cb213) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Add `Planner`: a month of days, each showing what falls on it — category dots and icons, tinted tiles or named blocks — with swipe paging, a virtualised week scroller, a legend with counts and a bottom sheet of the selected day.

- [#194](https://github.com/delacournz/delacour-ui/pull/194) [`9679152`](https://github.com/delacournz/delacour-ui/commit/9679152ab9485be24d46a88ebb8334ab5fb6e0d5) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Add `ScrollBlur` — a progressive blur at a scrollable's edges that keeps floating controls legible over any background, falling back to a gradient wash with no engine or with Reduce Transparency on. Ships with `ScrollBlurLayerProvider`, the `expo/blur-layer` engine (`ExpoBlurLayer`, behind the new optional peer `expo-blur`), `useReduceTransparency` and `withAlpha` in `lib/color`. The CLI gains `scroll-blur`, `blur-layer` and `use-reduce-transparency` registry items, and classifies `expo-blur` as an `expo install` package.

- [#209](https://github.com/delacournz/delacour-ui/pull/209) [`2a4dd77`](https://github.com/delacournz/delacour-ui/commit/2a4dd77c8e21cf6618de905847bddd0188c635da) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Add `ScrollCanvas`, an image in a still frame that moves as the page scrolls — `parallax`, `zoom`, `reveal`, or a `sequence` of frames scrubbed by the scroll. It follows a `Screen` with no wiring or a `useScrollSource` source at any depth, takes a `progress` shared value to drive it directly, and draws each effect's resting state under Reduce Motion.

- [#213](https://github.com/delacournz/delacour-ui/pull/213) [`41e2238`](https://github.com/delacournz/delacour-ui/commit/41e2238cac88b0fd313485036b95e735bfed7b55) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Add `ScrollFade`, a gradient at a scrollable's edges while content runs past them

  `@delacour/react-native-ui/scroll-fade` overlays any scrollable — a card row, a list in a `Card`, a
  sheet body — and fades its start and end edges only while there is content past them, on either
  axis. It reads a `ScrollSource` from `useScrollSource`, or needs no wiring at all inside a `Screen`.
  The fade is a colour, so name the surface with `color`; `edges`, `size`, `fadeInDistance` and
  `insetStart` / `insetEnd` tune it. The CLI registry gains the `scroll-fade` item.

- [#201](https://github.com/delacournz/delacour-ui/pull/201) [`9b5a518`](https://github.com/delacournz/delacour-ui/commit/9b5a518d982b7441d49e62e3646e68d01ec9764a) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Add ScrollHeader, a collapsing large title with a pinned bar, cover and snap.

- [#210](https://github.com/delacournz/delacour-ui/pull/210) [`875e78c`](https://github.com/delacournz/delacour-ui/commit/875e78ca24928d7eb6b0b1ed48266ac5251790fd) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Add `ScrollText`, text that resolves unit by unit as the screen scrolls past it. Four effects —
  `colour`, `fade`, `rise` and `highlight` — over a `word`, `character` (by grapheme) or `line` split,
  staggered by `overlap` inside a viewport `window`. Progress comes from the enclosing `Screen`, from
  any scroll view's offset (read against its own bounds with `viewport`), or from a shared value
  already in 0..1. Every frame runs on the UI thread and writes only opacity, transform and colour;
  un-revealed text never drops below a legible floor, reduce motion and `isMotionCalm` show it fully
  revealed, and the block reads as one accessibility element with the whole string.
  `delacour add scroll-text` copies it in.

- [#197](https://github.com/delacournz/delacour-ui/pull/197) [`7c96aa8`](https://github.com/delacournz/delacour-ui/commit/7c96aa8a10d0f41a184595fc086378aa95fdf952) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Add `SearchBar`, the query field at the top of a list, on `Input.Group` with no chrome of its own. A clear button that keeps focus and the keyboard, a Cancel action shown never, on focus or always that empties the text and dismisses the keyboard, `debounce` with `onDebouncedChange` (flushed by the search key, immediate on clear), `isLoading` swapping clear for a spinner, and `tokens` drawn as removable chips with Backspace removing the last. `pill` and `rounded` shapes over `Input`'s variants and sizes, and it joins an enclosing `Field`. `delacour add search-bar` copies it.

- [#171](https://github.com/delacournz/delacour-ui/pull/171) [`176847d`](https://github.com/delacournz/delacour-ui/commit/176847dbcb8dd8840b662aec2b84bc16ab14e08d) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Add `Select` — a closed set of choices behind a field-shaped trigger, picked from a bottom sheet.

  - Single selection by default, where a pick closes the sheet; `selectionMode="multiple"` keeps it open, draws a box on each row and closes from a Done footer. `value` and `onValueChange` are typed per mode — a string or `null`, or an array — and `maxSelected` disables the remaining rows once reached.
  - Options come as data through `options`, or as `Select.Item` and `Select.Group` children, and both are drawn from one normalised, virtualised list. `isSearchable` adds a search field that matches case- and accent-insensitively, hides groups it empties and clears on close.
  - The trigger is `Input`'s own box at every variant and size. Inside a `Field` the select takes its invalid and disabled state, reads `Field.Label` as its accessible name and sheet title, and opens when the label is tapped. `isReadOnly`, `isLoading`, `renderValue` and a replaceable `Select.Trigger` cover the rest.
  - Rows are radios in single mode and checkboxes in multiple to a screen reader; group headings are headers. `SelectOptionRow` is exported as the leaf a later picker reuses.
  - Needs `@delacour/react-native-bottom-sheet` and `BottomSheetProvider`. `delacour add select` copies it into a project, along with `bottom-sheet`.

- [#187](https://github.com/delacournz/delacour-ui/pull/187) [`44edcd7`](https://github.com/delacournz/delacour-ui/commit/44edcd73a58cad7a15d5236d64da2137a9d0935e) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Add `Signature`, a pad to sign with a finger or a stylus. Strokes are drawn on the UI thread and smoothed into ink, a tap leaves a dot, and React renders once per stroke rather than per move. `Signature.Undo`, `.Redo` and `.Clear` disable themselves when they would do nothing, and `onRequestAlternative` adds a "Can't sign? Type your name" link for anyone who cannot draw. The value is plain JSON that re-fits a pad of another size; the ref adds `toSVG()` and `toPaths()`. Four sizes, two variants, read-only and disabled states, and `isInvalid` / `isDisabled` cascade from a `Field`. `bunx delacour add signature` copies it.

- [#204](https://github.com/delacournz/delacour-ui/pull/204) [`5157898`](https://github.com/delacournz/delacour-ui/commit/515789859513ea24a0ecfea5e85df0705d639ad3) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Add Sketch: a drawing surface with pen, shapes, eraser, colours, size and undo, drawn with Skia and exported as SVG or PNG. Needs `@shopify/react-native-skia`, now an optional peer.

- [#181](https://github.com/delacournz/delacour-ui/pull/181) [`6ac8e95`](https://github.com/delacournz/delacour-ui/commit/6ac8e95f8c8962acb866c7fdd102b85d268a710b) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Add `Table`, rows and columns of short values lined up by one set of column rules

  `columns` on the table declares each column once — `{ flex }` or `{ width }`, with an `align` — and every row's
  Nth cell reads the Nth rule, so a header, the body and a footer line up without a width on any cell. Bare text is
  set in tabular figures. `Table.Head` takes `sort` to become a button that draws and announces its direction while
  the caller owns the order; `Table.Row` takes `onPress` and `isSelected` to become one selectable button named by its
  cells, and each cell announces its column's heading. `size`, `variant="outline"` and `striped` set density and
  chrome; `minWidth` scrolls a wide table sideways with edge fades that dissolve into the surface behind it; rows
  render from a `FlatList` with `index` and `isLast`; `Table.Empty` keeps the header; `Table.Frame` puts the table in a
  card under a title and an action. `bunx delacour add table` copies it into a project.

- [#185](https://github.com/delacournz/delacour-ui/pull/185) [`9dccb2f`](https://github.com/delacournz/delacour-ui/commit/9dccb2f9b10414d328e21298d36aaa7376646db2) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Add `ThemeSelector`, a System, Light or Dark choice read from the live Uniwind theme and applied to
  it. System is selected while the app follows the device, so a theme changed anywhere else
  re-selects it. `segmented` joins the options into one attached run; `cards` stands them apart as
  tiles. `applyTheme={false}` with `value` turns it into a presentation layer so the app can persist
  the preference itself — there is no storage dependency — and `restoreThemeMode` validates a stored
  string before it reaches `Uniwind.setTheme`. `useThemeSelection` reads and sets the mode with no
  selector mounted. `delacour add theme-selector` copies it, with `toggle-button`, `icon` and `field`
  as registry dependencies.

- [#193](https://github.com/delacournz/delacour-ui/pull/193) [`5af1ed2`](https://github.com/delacournz/delacour-ui/commit/5af1ed2b51f073ba867c362cfa3113b8d2442d7e) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Add `TimePicker`, a time of day on snapping wheels — hour, minute, optional second and, on a 12-hour clock, AM/PM. It presents as an `Input`-shaped trigger that opens a `BottomSheet`, or inline with `presentation="inline"`. The value is always a 24-hour `TimeValue`; `hourCycle` and `locale` change only how it reads. It takes `minuteStep`, `minTime`/`maxTime` (out-of-bounds rows dim and a wheel resting on one moves back), `showSeconds`, `visibleRows`, a custom `format`, `clearable`, controlled or uncontrolled value and open state, and joins an enclosing `Field`. Parts are `TimePicker.Trigger`, `.Value`, `.Icon`, `.Content`, `.Wheel`, `.Done` and `.Clear`; `TimePickerWheel` renders the bare wheel on its own, and the subpath exports the pure time helpers (`parseTime`, `serialiseTime`, `formatTime`, `snapTime`, `clampTime` and more). Each wheel column is one adjustable element to screen readers. The subpath imports the sheet engine, so it needs `@delacour/react-native-bottom-sheet` installed. The CLI can now `add time-picker`.

- [#180](https://github.com/delacournz/delacour-ui/pull/180) [`8fad439`](https://github.com/delacournz/delacour-ui/commit/8fad4399d219694825896b77422d5ceab326aca0) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Add `Timeline`, a sequence of dated events down a rail or across a snapping strip

  `Timeline` lays out an order's history, a project's milestones or a match's key moments: each `Timeline.Item` is a
  marker on a rail with a title, a date, a description and optional side columns. One zero-based `value` says how far
  along the sequence is — events before it completed, at it current, after it upcoming — and the rail fills off that
  value alone, so it is never half drawn between two events. `tone` says what kind an event is (`info`, `success`,
  `warning`, `destructive`) and tints its marker whatever its progress. Five variants (`dot`, `icon`, `numbered`, `card`,
  `compact`) and two sizes. Horizontally it is a swipeable strip of columns that can snap, fires `onColumnChange` and a
  selection haptic as each column reaches the reading edge, and collapses an empty column to a tick. `Timeline.List`
  virtualises a long history over a `FlatList` and supplies each item's position itself. `Timeline.Masthead` and
  `Timeline.Stats` head the sequence. Each event is one VoiceOver stop, read as "Event 2 of 6, completed, success".

  `bunx delacour add timeline` copies it into your project.

### Patch Changes

- [#233](https://github.com/delacournz/delacour-ui/pull/233) [`4ed1b06`](https://github.com/delacournz/delacour-ui/commit/4ed1b063d76644a21febf620ff3d1609d6e2fd6b) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Fix `Item` and `ListGroup.Item` throwing with `asChild` and one child. Their text wrapping always returned an array, and `Pressable`'s `asChild` path calls `Children.only`, which rejects an array of one — so `<Item asChild onPress={…}><View /></Item>` threw. A single child now passes through as itself.

- [#234](https://github.com/delacournz/delacour-ui/pull/234) [`6ca108f`](https://github.com/delacournz/delacour-ui/commit/6ca108fb7e4566b8cf299228e76dd56f2b508521) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - `ListGroup.Item` renders a plain view when it has neither `onPress` nor `onLongPress`, so a static row is no longer announced as a button and runs no press feedback. Rows with a handler keep button semantics, disabled ones included.

- [#235](https://github.com/delacournz/delacour-ui/pull/235) [`b1cc1bc`](https://github.com/delacournz/delacour-ui/commit/b1cc1bc0307d3db3b59e9085ba000a9ea594dda9) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - `Pressable` wires screen-reader activation to `onPress` behind the same `disabled` / `busy` guard as the tap: `onAccessibilityTap` on iOS, so a VoiceOver double-tap no longer relies on UIKit synthesising a touch, and an `activate` action on Android, where a TalkBack double-tap previously fell through to a click with no listener. A caller that lists `activate` itself still owns it, and a caller's other actions are merged in. Every control built on `Pressable` — `Button`, `ListGroup.Item`, back and close buttons — inherits it.

- [#232](https://github.com/delacournz/delacour-ui/pull/232) [`266f5bf`](https://github.com/delacournz/delacour-ui/commit/266f5bffa062c688483e8198d8faafebdf5ea726) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Screen scrollables compose a caller's `onScroll` with their own scroll tracking. `Screen.FlatList`, `SectionList` and `LegendList` used to drop it; `Screen.ScrollArea` let it replace the tracking, freezing `ScrollShadow` and the navbar border. A plain callback and a `useAnimatedScrollHandler` result are both accepted.
- Updated dependencies [[`c6f3e76`](https://github.com/delacournz/delacour-ui/commit/c6f3e76b1f0a421d09107793dea1acfcb3c18361)]:
  - @delacour/react-native-bottom-sheet@0.2.0

## 0.3.0

### Minor Changes

- [#126](https://github.com/delacournz/delacour-ui/pull/126) [`2f720c5`](https://github.com/delacournz/delacour-ui/commit/2f720c588b43e0d1a036ed1be5d3e81b744a3f9e) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Add Carousel: swipeable slides with peek, loop, vertical, coverflow, autoplay, dots and arrows. Adds `lib/paging`, the shared worklet-safe paging maths.

- [#163](https://github.com/delacournz/delacour-ui/pull/163) [`870cb5c`](https://github.com/delacournz/delacour-ui/commit/870cb5ce9988bfa46887ec66dbaa9abbb0a19791) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Add the scroll family's shared base: `useScrollSource`, `scroll-maths` and `scroll-edges`

  `@delacour/react-native-ui/hooks/use-scroll-source` gives any scrollable a `ScrollSource` — its
  offset, content size and layout size as shared values, plus its axis — and the props to spread onto
  it; `ScrollSourceProvider` shares one and `useResolvedScrollSource` is how an effect finds it.
  `lib/scroll-maths` holds the worklet maths an edge affordance needs (`scrollEdgeOpacity`,
  `scrollProgress`, `readScrollEvent`) and `lib/scroll-edges` the band geometry. A `Screen` now
  publishes its own body as a scroll source, so scroll-linked effects inside one need no wiring. The
  CLI registry gains the three items, and `screen` now depends on `use-scroll-source`.

- [#164](https://github.com/delacournz/delacour-ui/pull/164) [`9ea878d`](https://github.com/delacournz/delacour-ui/commit/9ea878de09b3623cb8ba7b1631f9ee4f20563d08) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Add `useScrollSections` — section-aware scroll tracking for long screens.

  - `useScrollSections({ readingLine })` returns a `scrollHandler` for an `Animated.ScrollView`, a `register(id)` that hands back each section's `onLayout`, the `activeId` (React state that changes only when the reader crosses into another section), `progress` and `scrollY` as shared values, and `scrollTo(id)`.
  - The active section is resolved on the UI thread and crosses to React only on a change, so scrolling never re-renders the screen.
  - The pure resolvers behind it — `resolveActiveSection`, `resolveScrollProgress` and `resolveSectionScrollTarget` — are worklet-safe and exported from `lib/scroll-sections`.
  - `delacour add use-scroll-sections` copies the hook and its resolvers into a project.

## 0.2.0

### Minor Changes

- [#159](https://github.com/delacournz/delacour-ui/pull/159) [`db7f90d`](https://github.com/delacournz/delacour-ui/commit/db7f90de243b919bc2ef73202c4d3ac9a1b31395) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Add `Map` — a themed map for places and paths, at `@delacour/react-native-ui/map`

  Markers that are React views and anchor on their pin's tip, labels, themed popups, routes, arcs and
  floating zoom, compass, recenter and locate controls, on MapLibre (`@maplibre/maplibre-react-native`).
  The basemap is OpenStreetMap vector tiles from OpenFreeMap — free, no key — painted from the theme's
  tokens on both platforms, so light, dark and any retuned theme carry through to the map; `mapStyle`
  or `buildMapStyle` swap in other tiles. Props set the opening view; a ref moves the camera with
  `flyTo`, `fitBounds` and `recenter`. `@maplibre/maplibre-react-native` is a new optional peer,
  resolved only by an app that imports `/map`; `delacour add map` copies the component into a project
  and `expo install`s it.

- [#131](https://github.com/delacournz/delacour-ui/pull/131) [`1bb7d69`](https://github.com/delacournz/delacour-ui/commit/1bb7d69c169b541a41c0943a69d94fc25022f36d) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - `cn()` now runs on [`cn`](https://github.com/shadcn-ui/cn) instead of `clsx` + `tailwind-merge`: the same output (held to tailwind-merge's on every variant class), much faster on repeated render calls. `clsx` is no longer a dependency; `tailwind-merge` stays, as `tailwind-variants`' peer for `tv()`. Components added with `delacour add` now install `cn`.

- [#131](https://github.com/delacournz/delacour-ui/pull/131) [`1bb7d69`](https://github.com/delacournz/delacour-ui/commit/1bb7d69c169b541a41c0943a69d94fc25022f36d) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Add the etched material, the tray and the kicker — opt-in, the default look is unchanged

  `Surface` and `Card` take `material`: `flat` (default), `etched` (a one-pixel highlight set into the edge, with a very soft drop) and `tray` (a muted frame, 4pt padding, 2xl corner, whose panels take the xl corner and the card fill). `Button` and `Badge` take `material="etched"` — the primary button gains a white inset top edge, the quiet fills the light/dark edge, and an etched badge squares to the small corner with 8%/16% alpha soft status fills. `Input` and `Textarea` gain an `etched` variant that rings on focus. `Text.Kicker` is the ten-point, 0.2em-tracked uppercase mono label.

  New tokens in `tokens.css`: `--text-kicker`, `--tracking-kicker`, `--shadow-etched`, `--shadow-etched-dark`, `--shadow-etched-primary`, `--shadow-focus` and `--shadow-focus-dark`, registered with `tailwind-merge`. `theme.css` is untouched.

## 0.1.0

### Minor Changes

- [#97](https://github.com/delacournz/delacour-ui/pull/97) [`638f2d9`](https://github.com/delacournz/delacour-ui/commit/638f2d9e2093f1b2e62144bb8d3f53cb9a62c965) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Add `Meter` — a measurement on a fixed scale, coloured by where it falls.

  - Built on `Progress`: `Meter.Header`, `Meter.Label`, `Meter.Output`, `Meter.Track` and `Meter.Fill` are the progress bar's parts, with a root that clamps the reading and judges it. A bare `<Meter value={68} />` draws the scale on its own.
  - Judge a reading by `low`, `high` and `optimum` — good, worse and worst regions painted success, warning and destructive, with `optimum` saying which end is good — or by a `thresholds` list naming the colour from points along the scale. The prop type allows one or the other, never both.
  - `segments` draws the scale as whole blocks that fade on and off; any reading above the floor lights at least one.
  - `valueLabel` takes a function handed the judged reading and its `region`, so the judgement is put into words that are drawn and spoken alike rather than left to colour. One accessible element with the `progressbar` role, spoken the way `Progress` speaks its value.
  - `delacour add meter` copies it into a project, along with `progress`.

- [#88](https://github.com/delacournz/delacour-ui/pull/88) [`ebaf127`](https://github.com/delacournz/delacour-ui/commit/ebaf127930b1b3fecdbd497ebc1d7e3f5885dbe3) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Add `Progress` — a bar showing how far a task has got, or a looping segment while it is under way.

  - Compound anatomy: `Progress.Header`, `Progress.Label`, `Progress.Output`, `Progress.Track` and `Progress.Fill`; a bare `<Progress value={40} />` draws the track and fill on its own.
  - The fill animates on the UI thread as a clipped `translateX`, with no layout pass per frame. `isIndeterminate` sweeps a segment across the track, and breathes in place instead when Reduce Motion is on.
  - Six colours and three sizes, shared with `Slider`. `formatOptions`, a function child on `Progress.Output`, or `valueLabel` word the readout.
  - One accessible element with the `progressbar` role: the value is spoken as a percentage over 0–100 and as a count (`18 of 24`) over any other range, and an indeterminate bar reports busy with no value.
  - `delacour add progress` copies it into a project.

- [#137](https://github.com/delacournz/delacour-ui/pull/137) [`a71dc63`](https://github.com/delacournz/delacour-ui/commit/a71dc63815e3a33110f19b9fc2ec9505ba9d0398) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Add `SelectionMode` — pick several things at once, then act on them from a bar. A long press enters the mode with the pressed item picked; taps then toggle. `SelectionMode.Item` wraps any row, avatar or swatch with a round `leading` mark, a `ring` or nothing; `.Header` counts the picks and offers select-all and the way out; `.Bar` and `.Action` act on the selection; `.Group` lays items out as a stacked card, a grid or a horizontal strip. Selection is a set of ids, controllable alongside the mode, with an optional `max`.

  `delacour add selection-mode` copies it into a project.

- [#135](https://github.com/delacournz/delacour-ui/pull/135) [`57d6320`](https://github.com/delacournz/delacour-ui/commit/57d63202634494f2b85aad040624137d70a5e1b2) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Add `SlideButton`, a control confirmed by dragging a handle across a rail

  The handle tracks the finger exactly and only the release is sprung. A release confirms past
  `threshold` (0.9 by default) with a small look-ahead, but a flick from halfway never does, and
  `threshold={1}` demands the far end. Controlled, the handle waits at the end until `isCompleted`
  answers; a rejected `onComplete` promise takes it home. Variants `secondary`, `destructive` and
  `success`; sizes match `Button`. Screen readers confirm with one named action, and the control
  flips under RTL.

- [#132](https://github.com/delacournz/delacour-ui/pull/132) [`5f7b6e4`](https://github.com/delacournz/delacour-ui/commit/5f7b6e4fce36a746690478c4407226d0b5c450b1) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Add `StackCard` — a deck taken one card at a time by throwing the top one off.

  - Compound anatomy: `StackCard.Card`, `StackCard.Stamp`, `StackCard.Empty`, `StackCard.Actions` and `StackCard.Action`. The root sorts its children by type, and anything it does not recognise is a card.
  - One shared value — the top card's offset — drives the drag, the tilt, the stamps and the cards behind, so nothing re-renders during a drag and the next card is already in place when the top one leaves.
  - `directions` picks which ways a drag throws; a horizontal-only deck lets vertical scrolls through. A flick throws from a short drag, and a disallowed direction gives a little and returns.
  - `layout` draws the cards behind as a `stack`, a `fan` or `flat`, `depth` of them. Only a window around the top card is mounted, so a deck of five hundred costs what a deck of five does.
  - Undo brings the last card back from the side it left, and a controlled deck that leaves `index` where it was declines the throw and the card flies back.
  - Each allowed direction, and undo, is a screen-reader action on the top card, named by `directionLabels`; the cards behind are hidden. Under Reduce Motion a card fades rather than flies.
  - `delacour add stack-card` copies it into a project.

- [#94](https://github.com/delacournz/delacour-ui/pull/94) [`8e6fedd`](https://github.com/delacournz/delacour-ui/commit/8e6fedd7aff8a274325ca2e85cdf41511eb65ea3) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Add `Alert`, a status message on a `Surface`

  Five statuses — `default`, `info`, `success`, `warning` and `destructive` — pick the leading glyph
  and colour it and the title from one token, while the description stays muted. `variant="soft"`
  washes the surface in the status's soft fill; `variant="surface"` keeps a neutral fill that steps
  off whatever it sits in. Three sizes move padding, type and glyph together. Composed from
  `Alert.Indicator`, `Alert.Content`, `Alert.Title`, `Alert.Description`, `Alert.Action` and
  `Alert.CloseButton`; `isDismissible` adds the close control, uncontrolled or through `isOpen` /
  `onOpenChange`, and `useAlert().dismiss` closes it from an action. `bunx delacour add alert` copies
  it into a project, with `surface` alongside.

- [#92](https://github.com/delacournz/delacour-ui/pull/92) [`d4b4b89`](https://github.com/delacournz/delacour-ui/commit/d4b4b893df4bcc7f4dfe0e0787ba7e68f983095b) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Add `Avatar`

  A person as a picture. The initials of `name` are painted first and the image goes on top, so the circle is never
  empty while a picture loads or after it fails, and a failed source retries on its own when its URI or headers change.
  `variant` and `color` paint the fallback on the six colours `Badge` takes; `sm`, `md`, `lg` and `xl` are fixed edges.

  `Avatar.Badge` pins a count or, left empty, a presence dot to a corner without the circle clipping it. `Avatar.Group`
  overlaps its faces with the first on top, rings each in the page background, and counts the people past `max` — or
  up to `total` — in a trailing `+N` tile that `onOverflowPress` can make a button.

  `delacour add avatar` copies it in.

- [#139](https://github.com/delacournz/delacour-ui/pull/139) [`3ac4ac4`](https://github.com/delacournz/delacour-ui/commit/3ac4ac48e6037c3af09b46dcb97d95b19869a025) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - `Button.Group` takes `isAttached` and `isFullWidth`. `isAttached={false}` keeps the shared
  `variant`, `size`, `isDisabled` and `feedback` but drops the joined shape: every member keeps its
  own corners, no seam overlaps, the run takes a gap, and a press scales again. `isFullWidth` spans
  the parent and splits it equally between members, whatever their labels say. A custom member reads
  both through `useButtonGroupItem()`, as `isAttached` and `isStretched`.

- [#124](https://github.com/delacournz/delacour-ui/pull/124) [`7eedbec`](https://github.com/delacournz/delacour-ui/commit/7eedbecacc2a9a6f9dbc4a24644bef3c390185cb) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Add `Calendar`, an always-visible month grid for picking one day (`mode="single"`), several (`"multiple"`) or a range (`"range"`), controlled or uncontrolled. Always six weeks, so the height never moves; swipe or tap the arrows to page, and tap the caption for month and year jump views. `minDate`/`maxDate` and `disabled` matchers (a date, a span, weekdays or a predicate) limit what can be picked; names and the first day of the week come from the locale. Two variants, three sizes on the input scale, optional `Surface` chrome, custom day content, and `isInvalid` / `isDisabled` / the label cascade from a `Field`. Days are plain `CalendarDate`s — `{ year, month, day }`, no time zone — with the helpers to compare, add, format, parse and serialise them, so no date library is needed. `bunx delacour add calendar` copies it.

- [#117](https://github.com/delacournz/delacour-ui/pull/117) [`2ee3fa2`](https://github.com/delacournz/delacour-ui/commit/2ee3fa29a51646a7d7e6b0d5bcc429864dd85ea5) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Add `isMotionCalm` to `DelacourProvider`, and `useCalmMotion()`

  An E2E build passes `isMotionCalm` and every decorative loop holds still, exactly as it does under
  the OS reduce-motion setting — so a test runner that waits for the screen to settle before each
  gesture (Argent, Detox, Maestro) never waits out a shimmering `Skeleton`. Motion that is the
  behaviour keeps moving: `Spinner` and an indeterminate `Progress` are untouched.

  `useCalmMotion()` (`@delacour/react-native-ui/hooks/use-calm-motion`) is the one question a
  component asks before it loops — reduce motion, or the app asking — and `CalmMotionProvider` sets
  the app's half for a hand-composed root. `Skeleton` and `Skeleton.Group` now read it.

- [#95](https://github.com/delacournz/delacour-ui/pull/95) [`e84ab6d`](https://github.com/delacournz/delacour-ui/commit/e84ab6dd133ef99510878a216bbd5cbaa525e97a) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Add `Card`, a content surface with a header, a body and a footer

  Built on `Surface`, so it takes the same four fills and steps to the next one when nested. Six parts —
  `Card.Header`, `Card.Title`, `Card.Description`, `Card.Action`, `Card.Content` and `Card.Footer` —
  share one inset through context across three sizes, and the padding lives on the parts, so media placed
  straight in the card reaches its edges. `Card.Action` is pinned to the header's corner wherever it is
  written, the title follows the foreground token of the card's fill, and `Card.Footer variant="band"`
  sets the footer into the card on the next fill down. `useCard()` exposes the size and fill to custom
  parts, and `bunx delacour add card` copies it into a project, with `surface` alongside.

- [#90](https://github.com/delacournz/delacour-ui/pull/90) [`f600b93`](https://github.com/delacournz/delacour-ui/commit/f600b93678e5baf9c7d73ba33327cb525e9eaa92) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Add `Chip`, an interactive pill for filters, tags and removable tokens

  What a chip does follows from its props. With no handler it is a plain tag; with `onPress` it is
  a button; with `isSelected`, `defaultSelected` or `onSelectedChange` it is a filter that toggles —
  controlled or uncontrolled, with a `selection` haptic, announced to a screen reader as selected or
  not. `onClose` adds a remove control with a press of its own, so removing a chip never also toggles
  it.

  ```tsx
  import { Chip } from "@delacour/react-native-ui/chip";

  <Chip isSelected={open} onSelectedChange={setOpen} variant="outline">
    <Icon icon={IconFilter1} />
    <Chip.Label>Open only</Chip.Label>
  </Chip>;
  ```

  It shares `Badge`'s colours, sizes and tones — an unselected `soft` or `outline` chip is painted
  exactly as the badge beside it — and selection swaps in a solid fill in the chip's colour without
  changing its size, so a wrapping row never reflows. Parts: `Chip.Label`, `Chip.StartContent`,
  `Chip.EndContent`, `Chip.CloseButton`, and `useChip()` for a child that restyles itself on
  selection.

  `bunx delacour add chip` copies it in, along with `badge`, whose tones it reads.

  `Pressable` now multiplies a `className`'s opacity into its press feedback instead of overwriting it,
  so a disabled `Button`, `Badge` or `Chip` fades as its variant says it should.

- [#87](https://github.com/delacournz/delacour-ui/pull/87) [`d999f83`](https://github.com/delacournz/delacour-ui/commit/d999f83f0d8c34cfcd7c7240f0ab9935bac5c78e) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Add `Collapsible` — one section of content shown and hidden by its own trigger. Controlled (`isOpen` / `onOpenChange`) or uncontrolled (`defaultOpen`), with `Collapsible.Trigger`, `.Title`, `.Description`, `.Indicator` and `.Content`. The panel's height is measured and sprung, so whatever sits below follows it; the panel mounts on first open and stays mounted, and a closed panel leaves the accessibility tree. Shares `Accordion`'s variants, sizes and motion, and `bunx delacour add collapsible` copies it without pulling in an accordion.

- [#134](https://github.com/delacournz/delacour-ui/pull/134) [`7d4385e`](https://github.com/delacournz/delacour-ui/commit/7d4385eb18b74a8c9533b3e57f4da8b769d254e8) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Add `ContextMenu` — the actions that belong to a piece of content, reached by holding it. A hold opens the menu at the finger or against the whole trigger; a short press runs the trigger's `onPress`, and never both. `ContextMenu.Preview` lifts a copy of the held content over the scrim, with the panel beside it. The rows and the panel are Menu's own, and `Menu.Content` gains a `backdrop` prop for drawing over its scrim.

- [#125](https://github.com/delacournz/delacour-ui/pull/125) [`1c4284b`](https://github.com/delacournz/delacour-ui/commit/1c4284b916dfceb20a097f19e926e640dc0672f2) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Add `Dialog`, a centred card over a dimmed app that asks for a decision or a short input

  `@delacour/react-native-ui/dialog`, and `delacour add dialog`. A compound root with `Trigger`,
  `Content`, `Close`, `Header`, `Title`, `Description`, `Body` and `Footer`, drawn through the overlay
  foundation, so it sits above every bottom sheet and the navigator's header. `isOpen` /
  `defaultOpen` / `onOpenChange`, and `isDismissible={false}` for an alert dialog that only its own
  actions close. Four sizes (`sm`, `md`, `lg`, `full`), a `plain` or `panel` footer that stacks on
  `sm`, a card that lifts just clear of the keyboard, a fade-only entrance under Reduce Motion, and
  accessibility focus that moves to the title on open and back to the trigger on close.

  Also: `Overlay.Portal`'s missing-provider warning no longer names the npm package, so a copied
  overlay carries no reference to it.

- [#129](https://github.com/delacournz/delacour-ui/pull/129) [`41506f8`](https://github.com/delacournz/delacour-ui/commit/41506f844caa291d9dd14ec63652b4d80b726333) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Add `Drawer`, a panel that slides in from an edge and covers the app until dismissed

  `@delacour/react-native-ui/drawer`, and `delacour add drawer`. A compound root with `Trigger`,
  `Content`, `Header`, `Title`, `Description`, `Body`, `Footer` and `Close`, drawn through the overlay
  foundation, so it sits above every bottom sheet and the navigator's header. Four sides — `start` and
  `end` swap under RTL, plus `top` and `bottom` — and four sizes as a capped fraction of the window.
  Swipe toward the edge to dismiss: past 40% or on a fling it carries on from the finger, short of that
  it eases back, a selection haptic marks the threshold and the scrim thins with the drag. The panel
  pads the safe-area insets on its screen sides, fades instead of sliding under Reduce Motion, and
  moves accessibility focus to the title on open and back to the trigger on close.

- [#86](https://github.com/delacournz/delacour-ui/pull/86) [`1d02f49`](https://github.com/delacournz/delacour-ui/commit/1d02f49b03e8c07064296892c504bbe247646a35) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Add `EmptyState`

  A placeholder for a list or screen with nothing in it. `EmptyState.Header` stacks `Media`, `Title` and
  `Description`, and `EmptyState.Content` holds the actions. `variant="card"` draws a dashed block for an
  empty section beside populated ones, and `size` scales the padding, media and type together. A bare
  `Icon` in `Media` inherits its size and colour, and `Media variant="icon"` tints a box behind it.

  `delacour add empty-state` copies it into a project.

- [#136](https://github.com/delacournz/delacour-ui/pull/136) [`c03d5bb`](https://github.com/delacournz/delacour-ui/commit/c03d5bb4ff0c18a5f19ba8430dd94db081e9ae0d) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Add `Fab`, one primary action floating over the screen it belongs to. `placement` pins it to the
  bottom start, centre or end of its nearest positioned ancestor, clear of the safe area, or leaves it
  in flow when omitted; sizes are 44, 56 and 64pt from new `--spacing-fab-*` tokens, in `primary`,
  `secondary`, `surface` and `destructive`. `isExtended` with `Fab.Label` makes a labelled stadium.
  `Fab.Group` unfolds a dial of `Fab.Action`s over a scrim from one spring with a stagger, turns its
  plus into a cross, unmounts the actions once closed, closes on the scrim, an action or Android back,
  and takes `isOpen` / `defaultOpen` / `onOpenChange`. `delacour add fab` copies it in.

- [#130](https://github.com/delacournz/delacour-ui/pull/130) [`b646977`](https://github.com/delacournz/delacour-ui/commit/b6469779f61d090262f95c4f9b17ae796850ad9b) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Add `Feedback`, a dialog for writing — the field in a recessed well, the actions on the band around it

  `@delacour/react-native-ui/feedback`, and `delacour add feedback`. Built on `Dialog`, so open state,
  portal, scrim, back, escape, focus and the keyboard lift are Dialog's. A compound root with
  `Trigger`, `Content`, `Panel`, `Title`, `Close`, `Field`, `Footer`, `Action`, `Cancel` and `Submit`,
  and `useFeedback()`. The draft is `value` / `defaultValue` / `onValueChange` on the root and survives
  close and reopen until `clear()`. `Submit` is gated by `canSubmitFeedback` (empty and whitespace are
  empty, `canSubmitEmpty` for chips or a rating), passes the trimmed text, shows its loading state and
  makes the field read-only while a returned promise is in flight, and never closes on its own. The
  well eases to its measured height when a multi-step flow swaps its content, so the card never
  jumps; under Reduce Motion it changes height at once. The field grows from `minRows` (6) to
  `maxRows` (12) before it scrolls, and takes the title's text as its label.

- [#93](https://github.com/delacournz/delacour-ui/pull/93) [`3c33ec0`](https://github.com/delacournz/delacour-ui/commit/3c33ec0acd6b1665f93c7f500f1b74b2f7ea23bf) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Add `Item`, a row of media, text and actions for lists and settings. It renders as a `Pressable` when given `onPress` and as a plain view otherwise, has `default`, `outline` and `muted` surfaces, `sm`/`md`/`lg` sizes, a `vertical` orientation for cards, `isDisabled` and `isSelected` states, and `Item.Media` (bare icon, icon tile or clipped image), `Item.Content`, `Item.Title`, `Item.Description`, `Item.Actions`, `Item.Header`, `Item.Footer`, `Item.Group` and `Item.Separator`. Dropped into a `ListGroup` it takes the group's size, draws no surface of its own and lines up with the group's dividers. The CLI can now `add item`.

- [#98](https://github.com/delacournz/delacour-ui/pull/98) [`d5944d4`](https://github.com/delacournz/delacour-ui/commit/d5944d4004e987797a2994dc6a62e0f327946dcc) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Add `Kpi`, one number, its change and a sparkline of how it got there

  Built on `Card`, so it takes the card's four fills and three sizes and sits on the card's inset. `Kpi.Trend`
  takes a signed percentage and colours it by what it means rather than by its sign — `goodDirection` on the
  card says whether up, down or neither is good news, and every trend inside follows it — as a line of text or
  a badge with an arrow, announced as one string. `Kpi.Sparkline` is a `Chart` line with no axes in the card's
  series colour, under the number or in a fixed column beside it, and holding it scrubs a point: the KPI keeps
  the scrubbed index as controllable state that `useKpi()` reads. `isLoading` holds placeholders of each part's
  size, and `Kpi.Group` lays several metrics out in a row or a column, optionally on one surface with rules
  between. `Chart` gains `frameClassName`, which sizes the plot's frame. `bunx delacour add kpi` copies it into a
  project, with `card` and `chart` alongside.

- [#85](https://github.com/delacournz/delacour-ui/pull/85) [`4383198`](https://github.com/delacournz/delacour-ui/commit/438319823f65968c8551a8260fbe862d324066b8) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Add `Label`, a form control's name with required, invalid and disabled states

  `Label` renders `Text.Label` and takes a colour, never a scale, so it keeps the type scale the rest
  of a form uses. `isRequired` appends a destructive asterisk as a nested run behind a no-break space,
  so a label that wraps carries the mark after its last word, and announces the label as
  "Email, required" rather than reading the asterisk aloud. `isInvalid` turns it destructive and
  `isDisabled` fades it and reports it disabled to assistive technology.

  ```tsx
  import { Label } from "@delacour/react-native-ui/label";

  <Label isRequired>Email</Label>;
  ```

  `bunx delacour add label` copies it in, bringing `text` and `tv` with it.

- [#133](https://github.com/delacournz/delacour-ui/pull/133) [`ad21e13`](https://github.com/delacournz/delacour-ui/commit/ad21e137d99b87f0f58bb32956c855f23cd82e83) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Add `Menu` — a list of actions anchored to the control that opens it. Rows run an action and close; checkbox rows stay open, radio rows close; `Menu.Sub` expands in place. The panel flips above the trigger near the bottom of the screen, stays inside the safe area and scrolls past the room. `resolveMenuPlacement` is exported for a later popover to adopt.

- [#120](https://github.com/delacournz/delacour-ui/pull/120) [`033b774`](https://github.com/delacournz/delacour-ui/commit/033b7743238fbdc3fa2aef46f1c2613cf78f4a5f) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Add `OverlayProvider`, the layer every overlay is drawn on

  `@delacour/react-native-ui/overlay` mounts the one teleport host that overlays and bottom sheets
  share, and a registry that orders them in bands — every overlay above every sheet, an anchored
  panel above the dialog that opened it, a toast above both — and gives Android's back button to the
  topmost overlay only. `Overlay.Portal`, `Overlay.Scrim`, `useOverlayPresence` (keeps an overlay
  mounted through its exit animation) and `useOverlayBackHandler` are exported for building more.
  `BottomSheetProvider` now detects an `OverlayProvider` above or below it and mounts teleport's
  provider only once; the engine's provider takes `hasPortalProvider` to make that possible.
  `bunx delacour add overlay` copies it into a project.

- [#127](https://github.com/delacournz/delacour-ui/pull/127) [`927ab21`](https://github.com/delacournz/delacour-ui/commit/927ab21f808163c5ccea7b8f379df7b9a9dec2bf) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Add `Popover` — a small panel anchored to its trigger that flips and shifts to stay inside the safe area and above the keyboard, with an arrow that keeps pointing at the trigger, a title, a description, a close control, an optional scrim, `width="trigger"` and a scrollable body. Its anchoring pieces — `resolveAnchoredPosition`, `useAnchorMeasure`, `useAnchoredContent` and `AnchoredArrow` — are exported for other anchored overlays. `delacour add popover` copies it.

- [#138](https://github.com/delacournz/delacour-ui/pull/138) [`7d260fd`](https://github.com/delacournz/delacour-ui/commit/7d260fdf6101311b592315b2e490f41b12a7f809) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Add `ProgressButton`, a button held rather than tapped to confirm. A fill grows from the leading
  edge over `holdDuration` (2000 ms by default) and `onComplete` fires only when it reaches the end,
  read from the animation's own finish rather than a timer. Released early, the fill plays back at the
  same rate, and a second press resumes from where it is. Every variant (`primary`, `secondary`,
  `destructive`, `success`) rests on the same surface and carries its colour in a label drawn twice,
  so the text stays readable across the wipe. It takes the button's sizes and a `pill` or `rounded`
  shape, draws a tick on completion or a caller's `ProgressButton.Done`, rewinds by travelling back
  with `isAutoReset` or a controlled `isCompleted`, steps in fifths under reduced motion, and
  completes on a screen reader's activate. `delacour add progress-button` copies it in.

- [#91](https://github.com/delacournz/delacour-ui/pull/91) [`ecf81ca`](https://github.com/delacournz/delacour-ui/commit/ecf81ca23b5d6baca611a4e4cf6de4438719e974) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Add `Rating`, a row of stars that reads or sets a score. Tap a star or drag along the row to set it, in whole stars or any step that divides one (`step={0.5}` for halves); a read-only rating draws any value, filling a fraction of a star. `allowClear` lets a tap on the value held withdraw it, `Rating.Output` shows the value, and the row is one adjustable control to screen readers. Six colours, three sizes, and `isInvalid` / `isDisabled` cascade from a `Field`. `bunx delacour add rating` copies it.

- [#116](https://github.com/delacournz/delacour-ui/pull/116) [`e9ef1d4`](https://github.com/delacournz/delacour-ui/commit/e9ef1d4055a8159c5edab24658d03bedd6057b6f) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - `BottomSheet` is rewritten on `@delacour/react-native-bottom-sheet`, this repository's own headless engine, with the same compound shape — `Trigger`, `Portal`, `Overlay`, `Container`, `Content`, `ScrollView`, `Footer`, `Close`, `Title`, `Description` — and eight new parts: `Background`, `Handle`, `FlatList`, `SectionList`, `LegendList`, `TextInput`, `Steps` / `Step`, `Host` and `Provider`. `@gorhom/bottom-sheet` is no longer imported anywhere; its peer entry leaves in the next release.

  **Install.** The engine is an optional peer, like `@delacour/react-native-charts`: `bun add @delacour/react-native-bottom-sheet@alpha` and `expo install react-native-teleport`, then rebuild the dev client — teleport is a native module and needs the new architecture. `delacour add bottom-sheet` does both.

  **Provider.** `DelacourProvider` no longer mounts a sheet provider. Mount `BottomSheetProvider` from `@delacour/react-native-ui/bottom-sheet` once, inside `DelacourProvider` and around the navigator. Without it a `Portal` renders where it is written, as an inline sheet.

  **Renamed and moved props.** The engine's names win, and sizing and behaviour move from `Container` to the root:

  - `<BottomSheet.Container enableDynamicSizing={false} snapPoints={…} maxDynamicContentSize={…}>` → `<BottomSheet dynamicSizing={false} snapPoints={…} maxDynamicContentSize={…}>`. `Container` takes `className`, `style` and the three `*ClassName` props only.
  - `keyboardBehavior`, `keyboardBlurBehavior`, `enablePanDownToClose`, `enableOverDrag` and the other gorhom modal props move to the root under the same names; `android_keyboardInputMode` is gone (keyboard-controller owns the window). New on the root: `keyboardScope`, `detached`, `topInset`, `bottomInset` (defaults to the safe-area bottom), `stackBehavior`, `closeOnBack`, `keepMounted`, `animation`, `onSnapPointHaptic` / `onCloseHaptic` / `onOverDragHaptic`.
  - `<BottomSheet.Overlay isCloseOnPress={false}>` → `<BottomSheet.Overlay pressBehavior="none">`. Omitting `Overlay` still draws no scrim.
  - `BottomSheet.ScrollView` no longer needs `dynamicSizing={false}` or `snapPoints`: a list's content size is the dynamic snap point, capped by `maxDynamicContentSize`.
  - `BottomSheetHandle` (the ref type) is now `BottomSheetRef`; the old name is a deprecated alias. `useBottomSheetInput()` stays as an alias of the engine's `useBottomSheetTextInput()`. `resolveSheetBottomInset` / `resolveSheetScrollEndPadding` are re-exported from the engine's `./core`.
  - Removed: `BOTTOM_SHEET_KEYBOARD_DEFAULTS`, `resolveFooterPlacement`, and the container and portal contexts.

- [#96](https://github.com/delacournz/delacour-ui/pull/96) [`8da14c4`](https://github.com/delacournz/delacour-ui/commit/8da14c4248ae6ea2f75f35969d62b4978b26cad9) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Add `Skeleton`, a placeholder for content that is still loading

  It comes in three shapes — `rect`, `line` and `circle` — and either shimmers a glint across itself or pulses its opacity, on the UI thread. Pass the real content as children and the placeholder takes its exact size, then fades the content in when `isLoading` flips off with nothing moving. `Skeleton.Lines` draws a paragraph, and `Skeleton.Group` keeps every skeleton inside it on one clock and one loading flag. Motion stops under the OS reduce-motion setting, and a placeholder stays hidden from screen readers unless it has a `label`. `bunx delacour add skeleton` copies it in.

- [#118](https://github.com/delacournz/delacour-ui/pull/118) [`77e6f73`](https://github.com/delacournz/delacour-ui/commit/77e6f73efca451681d4a34c83825f7f0c0865564) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Detents are snap points everywhere, matching the `snapPoints` prop. `DetentSpec` is `SnapPointSpec`, `onDetentHaptic` is `onSnapPointHaptic`, `useBottomSheetAnimated()`'s `detents` is `snapPoints`, the internal `detentCount` is `snapPointCount`, and the core helpers follow (`normalizeSnapPoints`, `parseSnapPoint`, `dynamicSnapPoint`, `crossedSnapPoint`, `snapPointUnder`). The handle's accessibility value reads "Snap point 1 of 2". The docs page moves to `/docs/bottom-sheet/snap-points`.

- [#99](https://github.com/delacournz/delacour-ui/pull/99) [`1de172e`](https://github.com/delacournz/delacour-ui/commit/1de172e68c91530f7e737bf1008dc2fa26ccad24) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Add `Steps`, a stepper for multi-step flows

  `Steps` shows where someone is in a flow: numbered indicators joined by a line, each step completed, current or
  upcoming against one zero-based `value`. It runs horizontally, with titles under the indicators, or vertically, with
  titles and descriptions beside them, in two variants and three sizes. The connectors are drawn for you — the root
  counts its `Steps.Item`s and every one but the last draws a line to the next, filled once the value has passed it.

  A step can be loading (a spinner in the indicator), invalid (a cross and a destructive title) or disabled, and
  `completed` overrides whether it reads as done. Steps take presses and move the value there; `isLinear` keeps the
  steps ahead closed, and a controlled `value` with no `onValueChange` is a read-only progress display whose steps are
  not announced as buttons. `Steps.Panel` holds a step's form or summary below its title, outside the tap target, so its
  controls stay reachable by a screen reader. Each step is announced as its title with a value such as "Step 2 of 3,
  completed".

  `bunx delacour add steps` copies it into your project.

- [#83](https://github.com/delacournz/delacour-ui/pull/83) [`fd2209e`](https://github.com/delacournz/delacour-ui/commit/fd2209e0a73141f4e9676be5c8d2ce1a73dc8258) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Add `Surface`, a rounded container on the theme's fill ladder

  Four fills — `default`, `secondary`, `tertiary` and `transparent` — and four padding steps. A
  surface that names no variant steps to the next fill from the one it sits in, so a panel inside a
  card never vanishes into it, and a transparent surface passes the plane beneath it through.
  `useSurface()` exposes the resolved fill to custom children, and `padding="none"` clips, for
  content bled to the corners. `bunx delacour add surface` copies it into a project.

- [#123](https://github.com/delacournz/delacour-ui/pull/123) [`0261acc`](https://github.com/delacournz/delacour-ui/commit/0261acc0f8d15137f06de8cc6effe5f6be62f191) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Add `Swipe`, a row that slides aside to reveal actions behind it. `Swipe.Start` and `Swipe.End` hold `Swipe.Action` tiles; a drag far past them fires the outermost (`isFullSwipe`, on by default), `Swipe.Group` keeps one row open at a time, and a ref opens or closes the row from code. Every action is also published as an accessibility action on the row.

- [#89](https://github.com/delacournz/delacour-ui/pull/89) [`f24334f`](https://github.com/delacournz/delacour-ui/commit/f24334f1882d10553b920d8db4ce10e231f76865) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Add `Textarea`, a multiline text field sized in rows. It renders `Input`'s box — variants, sizes, focus, invalid, disabled and the `Field` cascade — and adds a height derived from `rows` and the size's line height, `autoGrow` up to `maxRows`, and a `showCount` character count against `maxLength` that turns destructive at the limit. `delacour add textarea` copies it, with `input` and `text` as registry dependencies.

- [#122](https://github.com/delacournz/delacour-ui/pull/122) [`2937efb`](https://github.com/delacournz/delacour-ui/commit/2937efbf85072786ceb18853ce5f7c90d686d628) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Add `Toast` — a brief message shown with `toast()` from anywhere, including outside React, and drawn by one `<ToastViewport />` mounted inside `OverlayProvider`. Toasts stack at the top or bottom edge, three drawn with the newest in front and the rest queued; they sit above the home indicator and the keyboard, pause their clock while touched or backgrounded, and swipe away toward their edge or sideways. Statuses, glyphs and title colours are `Alert`'s; `toast.promise` turns one loading toast into the success or the failure in place; `render` composes a custom card from `<Toast>`'s parts. Each toast is announced as it appears and stays at least ten seconds under a screen reader. Alert's status glyphs move to the `alert-glyphs.ts` leaf so the two share them. `delacour add toast` copies it.

- [#84](https://github.com/delacournz/delacour-ui/pull/84) [`0377ff9`](https://github.com/delacournz/delacour-ui/commit/0377ff9299c669ea073643434ff5e0afc5c06a38) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Add `ToggleButton`, a button that stays pressed. On its own it is controlled with `isSelected` and
  `onSelected` or holds its own state from `defaultSelected`; inside `ToggleButton.Group` the group
  owns one array of selected values, in `multiple` or `single` selection mode, with
  `isSelectionRequired` to keep the last choice from being cleared. Each state draws with one of the
  button's own variants (`default`, `outline`, `ghost`), so sizes, icons, loading and press feedback
  are the button's. An attached group joins into one run like `Button.Group`; a detached one wraps
  with a gap. The state is announced as a toggle button that is checked, or as a selected radio in a
  single-choice group. `delacour add toggle-button` copies it in.

- [#128](https://github.com/delacournz/delacour-ui/pull/128) [`dd83873`](https://github.com/delacournz/delacour-ui/commit/dd83873544ef43ae2db1f12372398fc9528f4466) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Add `Tooltip` — a short label anchored to its control that opens on a long press (or a press, with `openOn="press"`), hides itself after `duration`, and closes on any outside tap while letting that tap through to what it landed on. It flips and shifts like `Popover`, has an inverted and a surface variant, an arrow that points at the trigger, and reads its `label` to a screen reader on the trigger without opening. `OverlayProvider` now hears every touch that starts beneath it, through `subscribeTouchStart`, without claiming any. `delacour add tooltip` copies it.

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

- [#21](https://github.com/delacournz/delacour-ui/pull/21) [`d9a7473`](https://github.com/delacournz/delacour-ui/commit/d9a7473cd5acee4113a59d16799feecd16a4fcc0) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Add `Button.Group`, which joins several controls into one segmented run — with
  `Button.Group.Separator` for a rule between two members and `Button.Group.Text`
  for a chunk that says something rather than doing something. An `Input` joins the
  same way.

  ```tsx
  <Button.Group variant="outline">
    <Button onPress={archive}>Archive</Button>
    <Button onPress={report}>Report</Button>
    <Button onPress={snooze}>Snooze</Button>
  </Button.Group>

  <Button.Group>
    <Button onPress={save}>Save</Button>
    <Button.Group.Separator />
    <Button accessibilityLabel="More" size="icon-md" onPress={openMenu}>
      <Icon icon={IconChevronDownSmall} />
    </Button>
  </Button.Group>
  ```

  Each member squares the pair of corners crossing a seam and overlaps its
  neighbour by a point, so two adjacent borders draw as one hairline. React Native
  has no sibling selector, so a member's place is computed in JavaScript and
  published through context rather than matched with CSS — which also means a
  control this package has never heard of can join a run by reading
  `useButtonGroupItem()`.

  The group owns its members' axes: their step outright, since controls of
  different heights do not join, and `variant`, `isDisabled` and `feedback` as
  defaults a member may override. A member keeps its own _shape_, so a square
  button still works inside a run — an `icon-md` member of an `sm` group comes out
  `icon-sm`.

  Nothing existing changes behaviour: a button outside a group draws exactly the
  corner it drew before.

  - New exports: `BUTTON_GROUP_ORIENTATIONS`, `BUTTON_GROUP_POSITIONS`,
    `BUTTON_GROUP_SEPARATOR_ORIENTATION`, `BUTTON_FEEDBACK`,
    `BUTTON_GROUP_FEEDBACK`, `useButtonGroup`, `useButtonGroupContext`,
    `useButtonGroupItem`, `useButtonGroupItemContext`, `ButtonGroupProvider`,
    `ButtonGroupItemProvider`, and the pure resolvers `resolveGroupPositions`,
    `resolveGroupSeams`, `resolveButtonFeedback`, `resolveGroupedButtonSize` and
    `resolveButtonSizeStep`.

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

- [#25](https://github.com/delacournz/delacour-ui/pull/25) [`c0a7ca4`](https://github.com/delacournz/delacour-ui/commit/c0a7ca4dfb4e97e09c97b6335f19c657c7535616) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - One theme file, the same shape everywhere

  `theme.css` is now the one file in `styles/` that is yours, and its header says so. What
  `delacour init` ships, what the docs site's `/theme` page emits with no preset, and what
  `delacour theme` writes are held to the same shape, declaration for declaration.

  **`delacour theme` converts `theme.css` in place.** Paste a shadcn or tweakcn `globals.css` over
  the file and run the command with no argument: a file already in Uniwind's shape is left alone, a
  shadcn-shaped one is rewritten, and anything else is named. `delacour doctor` fails on a `theme.css`
  still in shadcn's `:root` / `.dark` shape, which Uniwind reads as a utility class named `dark` and a
  dark theme that never arrives.

  **The converter fills what shadcn v4 stopped declaring.** `--destructive-foreground` — which
  `Button`, `Badge`, `Switch`, `Slider` and `Checkbox` all paint with — and the shadow scale are now
  derived when a source omits them, and the light `--elevated` derivation follows the card, as the
  shipped file already did.

  **The shipped defaults are shadcn's current ones.** The chart ramp is the neutral greys `shadcn
init` writes today, and the default typeface is each platform's own sans rather than Geist, which a
  fresh app had never loaded. The `/theme` page shows `theme.css` first, with shadcn's `globals.css`
  in a second tab for a web app sharing the theme.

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

- [#19](https://github.com/delacournz/delacour-ui/pull/19) [`dea1a7c`](https://github.com/delacournz/delacour-ui/commit/dea1a7c30963629cb8581b6ea1ade7f266a70b57) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - **Breaking.** `Button`'s `isIconOnly` prop is removed. A square footprint is now a
  size: `size="icon-sm"`, `size="icon-md"` or `size="icon-lg"`.

  ```tsx
  // before
  <Button accessibilityLabel="Favourite" isIconOnly size="sm" variant="ghost">

  // after
  <Button accessibilityLabel="Favourite" size="icon-sm" variant="ghost">
  ```

  Each `icon-*` size is its labelled step with the horizontal padding traded for a
  width off the same token, which is shadcn's spelling and makes padding and width
  mutually exclusive by construction rather than by rule.

  - `BUTTON_SIZES` now holds all six values, and is derived from the new
    `BUTTON_LABEL_SIZES` and `BUTTON_ICON_SIZES` tuples. `ButtonSize` widens to
    match; `ButtonLabelSize` and `ButtonIconSize` are exported alongside it.
  - `buttonVariants` no longer accepts `isIconOnly`; pass the size instead. Its
    signature now matches the public prop exactly, so
    `buttonVariants({ size: "icon-md" })` works.
  - `ButtonLayout` loses `isIconOnly`, and `resolveButtonLayout` no longer takes
    it — it now folds only `isLoading` and `spinnerPlacement`.
  - `useButton()` reports `size` verbatim, so an icon button returns `"icon-lg"`
    rather than `"lg"`. Match against `BUTTON_ICON_SIZES` where a child needs to
    know it sits inside a square one.

### Patch Changes

- [#117](https://github.com/delacournz/delacour-ui/pull/117) [`2ee3fa2`](https://github.com/delacournz/delacour-ui/commit/2ee3fa29a51646a7d7e6b0d5bcc429864dd85ea5) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Fix `Accordion` and `Collapsible` panels that never opened on their first expand in Release builds

  The item's effect decided "has the panel measured?" by reading the measured height's shared value
  on the JS thread, straight after the panel's `onLayout` had written it. That write is queued onto
  the UI runtime and the read does not drain the queue, so a Release build read the unmeasured
  sentinel every time, bailed, and nothing re-ran it — the trigger said expanded and the panel stayed
  shut. Debug builds were slow enough to hide it. "Measured" is now React state, the decision is a
  pure `accordionTravelTarget` / `collapsibleTravelTarget`, and a test sweeps both components for any
  JS-thread read of the height.

- [#112](https://github.com/delacournz/delacour-ui/pull/112) [`f74bc73`](https://github.com/delacournz/delacour-ui/commit/f74bc73f7c0d3582d5ca85609c35a62c76ef0356) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - `Chip`, `Badge` and `Alert` take a `closeTestID` and forward it to the close control they compose in, so a test or automation can press "Remove" or "Dismiss" by id rather than by its label.

- [#103](https://github.com/delacournz/delacour-ui/pull/103) [`96e65cd`](https://github.com/delacournz/delacour-ui/commit/96e65cd3d0dd824215cfab6bfdd12a32cf47bf0b) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Pressable multiplies a className's opacity into its press feedback instead of overwriting it, so a disabled Button, Badge, Checkbox, ListGroup.Item or Input.Group now fades as its variant asks.

- [#62](https://github.com/delacournz/delacour-ui/pull/62) [`cef6a2a`](https://github.com/delacournz/delacour-ui/commit/cef6a2a81a7b97034768c229ea87b8c11e768071) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - End `BottomSheet.ScrollView` at a sticky footer's top edge, so the scroll indicator and the overscroll bounce stop above the footer instead of running on underneath it

- [#100](https://github.com/delacournz/delacour-ui/pull/100) [`f0df6bd`](https://github.com/delacournz/delacour-ui/commit/f0df6bddbfe8e7ccee0e651c4224000eb2f74b74) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - `Slider.Thumb` now has an accessible name. It defaults to the enclosing `Field.Label`'s text — the label alone for one thumb, "…, minimum" and "…, maximum" for a range's two — and an `accessibilityLabel` on the thumb wins outright. A range with no label still reads "Minimum" and "Maximum". `Field.Label` registers its text with the field's context (`label` / `registerLabel`), so any control can read it; `resolveFieldLabelText` and `resolveThumbAccessibilityLabel` are exported.

- [#46](https://github.com/delacournz/delacour-ui/pull/46) [`77f41f1`](https://github.com/delacournz/delacour-ui/commit/77f41f1aeb271d24baee77a7b1a5240bbb2cf03d) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Fix the corner seam on a checked `Checkbox`

  The fill sat exactly inside the border, so its outer curve and the border's inner
  curve were the same curve rasterised on two layers. Antialiased independently
  they under-cover where they meet, letting the box's own `bg-card` bleed through
  as a dull arc at each corner — on iOS and Android alike, and at every size. The
  straight edges are pixel-aligned, which is why only the corners showed it.

  The fill now overlaps the border ring instead of meeting it: `-inset-px` reaches
  past the padding box, and it wears the box's own corner rather than one a border
  width tighter. There is no longer a shared edge to leave a seam.

- Updated dependencies [[`e9ef1d4`](https://github.com/delacournz/delacour-ui/commit/e9ef1d4055a8159c5edab24658d03bedd6057b6f), [`033b774`](https://github.com/delacournz/delacour-ui/commit/033b7743238fbdc3fa2aef46f1c2613cf78f4a5f), [`77e6f73`](https://github.com/delacournz/delacour-ui/commit/77e6f73efca451681d4a34c83825f7f0c0865564), [`04bc15b`](https://github.com/delacournz/delacour-ui/commit/04bc15b32e86416bf32f4cece2fdf4e6af495f5b), [`16175b8`](https://github.com/delacournz/delacour-ui/commit/16175b800122c5732bcff0673aebbb3f7450ca80), [`cc9fb6a`](https://github.com/delacournz/delacour-ui/commit/cc9fb6afb7e2e4babe83653a9bf38c3278fc9c25), [`e76311f`](https://github.com/delacournz/delacour-ui/commit/e76311f8a8f9ff6956bca6aa8361fb7ac2856cbe), [`f05da78`](https://github.com/delacournz/delacour-ui/commit/f05da7876dcf7b63a99c3ec18dfe47f9d50c6657), [`16175b8`](https://github.com/delacournz/delacour-ui/commit/16175b800122c5732bcff0673aebbb3f7450ca80), [`840a3af`](https://github.com/delacournz/delacour-ui/commit/840a3af7e5dc4f0c0d98ee88a8e3fa9742406e5f)]:
  - @delacour/react-native-bottom-sheet@0.1.0
  - @delacour/react-native-charts@0.1.0

## 0.1.0-alpha.5

### Patch Changes

- [#103](https://github.com/delacournz/delacour-ui/pull/103) [`96e65cd`](https://github.com/delacournz/delacour-ui/commit/96e65cd3d0dd824215cfab6bfdd12a32cf47bf0b) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Pressable multiplies a className's opacity into its press feedback instead of overwriting it, so a disabled Button, Badge, Checkbox, ListGroup.Item or Input.Group now fades as its variant asks.

- [#100](https://github.com/delacournz/delacour-ui/pull/100) [`f0df6bd`](https://github.com/delacournz/delacour-ui/commit/f0df6bddbfe8e7ccee0e651c4224000eb2f74b74) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - `Slider.Thumb` now has an accessible name. It defaults to the enclosing `Field.Label`'s text — the label alone for one thumb, "…, minimum" and "…, maximum" for a range's two — and an `accessibilityLabel` on the thumb wins outright. A range with no label still reads "Minimum" and "Maximum". `Field.Label` registers its text with the field's context (`label` / `registerLabel`), so any control can read it; `resolveFieldLabelText` and `resolveThumbAccessibilityLabel` are exported.

## 0.1.0-alpha.4

### Patch Changes

- [#62](https://github.com/delacournz/delacour-ui/pull/62) [`cef6a2a`](https://github.com/delacournz/delacour-ui/commit/cef6a2a81a7b97034768c229ea87b8c11e768071) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - End `BottomSheet.ScrollView` at a sticky footer's top edge, so the scroll indicator and the overscroll bounce stop above the footer instead of running on underneath it

## 0.1.0-alpha.3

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

### Patch Changes

- Updated dependencies [[`f05da78`](https://github.com/delacournz/delacour-ui/commit/f05da7876dcf7b63a99c3ec18dfe47f9d50c6657)]:
  - @delacour/react-native-charts@0.1.0-alpha.4

## 0.1.0-alpha.2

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

### Patch Changes

- [#46](https://github.com/delacournz/delacour-ui/pull/46) [`77f41f1`](https://github.com/delacournz/delacour-ui/commit/77f41f1aeb271d24baee77a7b1a5240bbb2cf03d) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Fix the corner seam on a checked `Checkbox`

  The fill sat exactly inside the border, so its outer curve and the border's inner
  curve were the same curve rasterised on two layers. Antialiased independently
  they under-cover where they meet, letting the box's own `bg-card` bleed through
  as a dull arc at each corner — on iOS and Android alike, and at every size. The
  straight edges are pixel-aligned, which is why only the corners showed it.

  The fill now overlaps the border ring instead of meeting it: `-inset-px` reaches
  past the padding box, and it wears the box's own corner rather than one a border
  width tighter. There is no longer a shared edge to leave a seam.

- Updated dependencies [[`04bc15b`](https://github.com/delacournz/delacour-ui/commit/04bc15b32e86416bf32f4cece2fdf4e6af495f5b)]:
  - @delacour/react-native-charts@0.1.0-alpha.3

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

- [#21](https://github.com/delacournz/delacour-ui/pull/21) [`d9a7473`](https://github.com/delacournz/delacour-ui/commit/d9a7473cd5acee4113a59d16799feecd16a4fcc0) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - Add `Button.Group`, which joins several controls into one segmented run — with
  `Button.Group.Separator` for a rule between two members and `Button.Group.Text`
  for a chunk that says something rather than doing something. An `Input` joins the
  same way.

  ```tsx
  <Button.Group variant="outline">
    <Button onPress={archive}>Archive</Button>
    <Button onPress={report}>Report</Button>
    <Button onPress={snooze}>Snooze</Button>
  </Button.Group>

  <Button.Group>
    <Button onPress={save}>Save</Button>
    <Button.Group.Separator />
    <Button accessibilityLabel="More" size="icon-md" onPress={openMenu}>
      <Icon icon={IconChevronDownSmall} />
    </Button>
  </Button.Group>
  ```

  Each member squares the pair of corners crossing a seam and overlaps its
  neighbour by a point, so two adjacent borders draw as one hairline. React Native
  has no sibling selector, so a member's place is computed in JavaScript and
  published through context rather than matched with CSS — which also means a
  control this package has never heard of can join a run by reading
  `useButtonGroupItem()`.

  The group owns its members' axes: their step outright, since controls of
  different heights do not join, and `variant`, `isDisabled` and `feedback` as
  defaults a member may override. A member keeps its own _shape_, so a square
  button still works inside a run — an `icon-md` member of an `sm` group comes out
  `icon-sm`.

  Nothing existing changes behaviour: a button outside a group draws exactly the
  corner it drew before.

  - New exports: `BUTTON_GROUP_ORIENTATIONS`, `BUTTON_GROUP_POSITIONS`,
    `BUTTON_GROUP_SEPARATOR_ORIENTATION`, `BUTTON_FEEDBACK`,
    `BUTTON_GROUP_FEEDBACK`, `useButtonGroup`, `useButtonGroupContext`,
    `useButtonGroupItem`, `useButtonGroupItemContext`, `ButtonGroupProvider`,
    `ButtonGroupItemProvider`, and the pure resolvers `resolveGroupPositions`,
    `resolveGroupSeams`, `resolveButtonFeedback`, `resolveGroupedButtonSize` and
    `resolveButtonSizeStep`.

- [#25](https://github.com/delacournz/delacour-ui/pull/25) [`c0a7ca4`](https://github.com/delacournz/delacour-ui/commit/c0a7ca4dfb4e97e09c97b6335f19c657c7535616) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - One theme file, the same shape everywhere

  `theme.css` is now the one file in `styles/` that is yours, and its header says so. What
  `delacour init` ships, what the docs site's `/theme` page emits with no preset, and what
  `delacour theme` writes are held to the same shape, declaration for declaration.

  **`delacour theme` converts `theme.css` in place.** Paste a shadcn or tweakcn `globals.css` over
  the file and run the command with no argument: a file already in Uniwind's shape is left alone, a
  shadcn-shaped one is rewritten, and anything else is named. `delacour doctor` fails on a `theme.css`
  still in shadcn's `:root` / `.dark` shape, which Uniwind reads as a utility class named `dark` and a
  dark theme that never arrives.

  **The converter fills what shadcn v4 stopped declaring.** `--destructive-foreground` — which
  `Button`, `Badge`, `Switch`, `Slider` and `Checkbox` all paint with — and the shadow scale are now
  derived when a source omits them, and the light `--elevated` derivation follows the card, as the
  shipped file already did.

  **The shipped defaults are shadcn's current ones.** The chart ramp is the neutral greys `shadcn
init` writes today, and the default typeface is each platform's own sans rather than Geist, which a
  fresh app had never loaded. The `/theme` page shows `theme.css` first, with shadcn's `globals.css`
  in a second tab for a web app sharing the theme.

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

- [#19](https://github.com/delacournz/delacour-ui/pull/19) [`dea1a7c`](https://github.com/delacournz/delacour-ui/commit/dea1a7c30963629cb8581b6ea1ade7f266a70b57) Thanks [@UrbanChrisy](https://github.com/UrbanChrisy)! - **Breaking.** `Button`'s `isIconOnly` prop is removed. A square footprint is now a
  size: `size="icon-sm"`, `size="icon-md"` or `size="icon-lg"`.

  ```tsx
  // before
  <Button accessibilityLabel="Favourite" isIconOnly size="sm" variant="ghost">

  // after
  <Button accessibilityLabel="Favourite" size="icon-sm" variant="ghost">
  ```

  Each `icon-*` size is its labelled step with the horizontal padding traded for a
  width off the same token, which is shadcn's spelling and makes padding and width
  mutually exclusive by construction rather than by rule.

  - `BUTTON_SIZES` now holds all six values, and is derived from the new
    `BUTTON_LABEL_SIZES` and `BUTTON_ICON_SIZES` tuples. `ButtonSize` widens to
    match; `ButtonLabelSize` and `ButtonIconSize` are exported alongside it.
  - `buttonVariants` no longer accepts `isIconOnly`; pass the size instead. Its
    signature now matches the public prop exactly, so
    `buttonVariants({ size: "icon-md" })` works.
  - `ButtonLayout` loses `isIconOnly`, and `resolveButtonLayout` no longer takes
    it — it now folds only `isLoading` and `spinnerPlacement`.
  - `useButton()` reports `size` verbatim, so an icon button returns `"icon-lg"`
    rather than `"lg"`. Match against `BUTTON_ICON_SIZES` where a child needs to
    know it sits inside a square one.

### Patch Changes

- Updated dependencies [[`16175b8`](https://github.com/delacournz/delacour-ui/commit/16175b800122c5732bcff0673aebbb3f7450ca80), [`16175b8`](https://github.com/delacournz/delacour-ui/commit/16175b800122c5732bcff0673aebbb3f7450ca80)]:
  - @delacour/react-native-charts@0.1.0-alpha.1
