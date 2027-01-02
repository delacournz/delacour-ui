# Screen

A screen's frame: pinned chrome, a content region, and whatever scrolls between
them. Compound root plus `Screen.Navbar` (itself compound), `Screen.Content`,
`Screen.View`, `Screen.Header`, `Screen.Footer`, four scrollables, and the two
whole-screen states.

`import { Screen } from "@registry/ui/screen";`

## Files

| File | What it holds |
| --- | --- |
| `index.ts` | → `@registry/ui/screen` |
| `screen.tsx` | The `Object.assign` compound surface |
| `screen.render.test.tsx` | Mounted under Jest — navbar, back button (veto, disabled, the app's own back), `hideOnScroll` and `hasBorder`, Loading/Error and retry, scroll bodies, parts outside a Screen throw |
| `screen-root.tsx` | The root box, its provider and the overlay host of a native modal — see below for why it is split out |
| `screen-scroll-source.tsx` | The bridge publishing the screen's scroll values as a `ScrollSource` — internal |
| `screen-navbar.tsx` | `Screen.Navbar`, plus its own nested surface |
| `use-navbar-hide.ts` | `hideOnScroll` on the UI thread: reads the scroll, times the slide, publishes `navbar.offset` |
| `screen-navbar-hide.ts` | `stepNavbarHide` — when the bar is away, as a pure worklet. No RN imports |
| `screen-navbar-hide.test.ts` | Directions, thresholds, overscroll, short pages, list corrections, a changed body |
| `screen.warn.ts` | Development warnings: an unwired back button, `hideOnScroll` on a static bar |
| `screen-navbar-title.tsx` | `Screen.Navbar.Title` |
| `screen-navbar-subtitle.tsx` | `Screen.Navbar.Subtitle` |
| `screen-navbar-back-button.tsx` | `Screen.Navbar.BackButton`, and `SCREEN_BACK_BUTTON_GLYPHS` |
| `screen-navbar-background.tsx` | The navbar's opaque backing and its bottom hairline — internal |
| `use-screen-labels.ts` | `useScreenLabels` — the enclosing screen's labels, else the resolved ones |
| `screen-content.tsx` | `Screen.Content` |
| `screen-view.tsx` | `Screen.View` |
| `screen-header.tsx` | `Screen.Header` |
| `screen-footer.tsx` | `Screen.Footer` |
| `screen-footer-background.tsx` | The footer's backing and its top hairline — internal |
| `screen-footer-touch-band.tsx` | The strip `touchBandHeight` adds — internal |
| `screen-scroll-shadow.tsx` | `Screen.ScrollShadow`, and its two axes — `SCROLL_SHADOW_EDGES` and `SCROLL_SHADOW_ANCHORS` |
| `screen-scroll-area.tsx` | `Screen.ScrollArea` |
| `screen-flat-list.tsx` | `Screen.FlatList` |
| `screen-section-list.tsx` | `Screen.SectionList` |
| `screen-legend-list.tsx` | `Screen.LegendList` |
| `screen-chat-list.tsx` | `Screen.ChatList` |
| `screen-loading.tsx` | `Screen.Loading` |
| `screen-error.tsx` | `Screen.Error` |
| `screen-list-component.tsx` | A list header/footer prop, as a node — internal |
| `screen-scroll-handler.ts` | `classifyScrollHandler` — sorts a caller's `onScroll` into JS or worklet, no RN imports |
| `screen-scroll-handler.test.ts` | |
| `screen-debug.ts` | `SCREEN_DEBUG_COLORS` |
| `screen.context.tsx` | `ScreenProvider`, `useScreen()`, `useScreenContext()`, `useScreenPart()`, `useScreenDebug()` |
| `screen.types.ts` | Prop types shared by two or more parts |
| `screen.variants.ts` | Pure `tv()` slots + the footer maths, no RN imports |
| `screen.variants.test.ts` | |
| `use-screen-scroll-insets.ts` | The reserve every scrollable shares |
| `hooks/use-screen-bottom-inset.tsx` | `Screen.BottomInsetProvider` and `useScreenBottomInset()` — outside the folder, so a list component can read it without pulling in `Screen` |
| `hooks/use-screen-bottom-edge.ts` | `useScreenBottomEdge()` — the edge a keyboard-lifted list clears, held while the keyboard is up. Needs no `Screen`, so another component's chat list can call it |
| `lib/bottom-inset.ts` | `resolveBottomEdge` and `resolveBottomObstruction`, the arithmetic every bottom reserve is built from |

## Design

- **A screen in a native modal hosts the overlays opened from it.** `ScreenRoot` probes its own
  box with `useNativeModalProbe` and, for the outermost `Screen` in a modal, turns on
  `NativeModalHost`. The provider is mounted either way, so finding out does not remount the
  screen. Both come from `hooks/use-native-modal.tsx`: importing `overlay/` would make every
  `Screen` install `react-native-teleport`. See [Hosts](../overlay/AGENTS.md#hosts).
- **The navbar and footer measure themselves into a Reanimated context**, and
  every scrollable reserves exactly that. This is the whole point of the
  component: no screen carries a hand-tuned padding number that is right on one
  device and wrong on the next. The reserves are spacer *views* whose height is
  an animated style, not content-container padding — padding cannot animate on
  the UI thread, and the heights are only known after layout.
- **`placement`, not `variant`.** `overlay` (the default) floats the chrome over
  the content, which insets itself to match; `static` puts it in the flow. In
  this package `variant` always means a visual variant, so the axis that decides
  where a part *sits* gets its own name.
- **Every scrollable forwards its ref through `React.forwardRef`.** `ScrollArea`
  hands back `ScreenScrollViewRef`, `FlatList` a `FlatList<ItemT>`, `SectionList`
  a `SectionList<ItemT, SectionT>`, `LegendList` and the chat list's `legend`
  variant a `LegendListRef`, and the chat list's `flat` variant a `FlatList`. The
  `*Props` types carry no `ref` member — `RefAttributes<T>` on the component type
  carries it now — so do not add one back.

  These — and the chat list's two private variants — are the **only** `forwardRef`
  components in the package; everything else (`Input`, `Pressable`,
  `Tabs.ScrollView`, `lib/slot`) is on React 19's ref-as-prop. The split is deliberate rather than half-finished. What it bought
  here is that the ref is *named*: `FlatList`, `SectionList`, `LegendList` and
  `ChatList`'s flat variant used to declare `ref?:` and never destructure it, so
  it rode `{...props}` into the JSX — and in `LegendList` that spread is cast to
  `AnimatedLegendListProps<ItemT>`, a type with no `ref` member, so nothing
  checked that the ref arrived at all.
- **`forwardRef` erases type parameters, so every generic scrollable is cast to a
  hand-written component type.** `forwardRef`'s result is a
  `ForwardRefExoticComponent` over one concrete instantiation, so `data` and
  `renderItem` would check against `unknown` and stop constraining each other.
  `ScreenFlatListComponent` and its siblings restate the signature — the same
  move `StyledAnimatedLegendListComponent` already makes for `withUniwind`. Each
  carries a `displayName?: string` member, which is what keeps the trailing
  assignment legal after the cast.
- **`ChatList`'s two ref types are correlated with `variant` by hand.**
  `forwardRef<T, P>` has a single `T`, so the union arms in
  `ScreenChatListComponent` and the two casts in the dispatcher are the only
  thing holding `variant: "flat"` to a `FlatList<ItemT>` and `legend` to a
  `LegendListRef`. Nothing checks them. Edit the arms and the branches together
  or not at all.
- **`ChatList`'s legend variant composes its ref through `composeRefs`, memoised
  on the caller's ref.** It needs an inner handle of its own for the
  `scrollToEnd` fallback, so the caller's ref is fanned rather than passed
  through. `composeRefs` mints a new callback per call and React detaches and
  reattaches a ref whose identity changed, so calling it inline would null the
  inner handle and re-resolve the native one on every render — with the
  `scrollToEnd` effect firing against a ref mid-swap.
- **`ScrollArea` branches on `keyboardAware` rather than picking a component
  into a variable.** A `cond ? A : B` component types its `ref` as the two
  refs' intersection, which is neither engine's, so `forwardRef` could not name
  a single instance type at all. The one cast in that branch is variance and not
  a guess: `RefObject.current` is mutable and so invariant, while
  `KeyboardAwareScrollViewRef` is genuinely `ScreenScrollViewRef` plus
  `assureFocusedInputVisible`.
- **`ScreenScrollViewRef` is React Native's `ScrollView`, not
  `ComponentRef<typeof Animated.ScrollView>`.** Reanimated's animated component
  types carry no `RefAttributes`, so that expression collapses to `never` — and
  `Ref<never>` still compiles at every call site, silently accepts any ref, and
  hands the caller a `.current` with nothing on it. Both engines forward to the
  same RN instance, so naming it directly is both truthful and usable from a
  JS-thread `useRef` and a UI-thread `useAnimatedRef` alike.

## Reserves and occupancy

- **The footer's padding is a style, not a class**, and that is load-bearing.
  `footerOccupancy()` has to add the same band to a height measured at runtime,
  and a class is unreadable from JS. `SCREEN_FOOTER_PADDING` and
  `SCREEN_FLOATING_BOTTOM_GAP` therefore stay numbers in `screen.variants.ts`
  rather than joining the tokens in `tokens.css` — one constant drives both the
  render and the reserve, so they cannot drift. Do not "tidy" them into
  utilities.
- **An overlay footer takes touches only where its children are.** It spans the
  screen, and its boxes paint nothing, so a touch in a margin belongs to the row
  showing through it. All four — the positioned view, the sticky view, the
  safe-area view and the content box — carry `pointerEvents="box-none"`
  (`resolveFooterPointerEvents`); one left out takes the touch for the rest. It
  needs a device to see: Android's `ReactViewGroup.onTouchEvent` consumes a touch
  on any view that is not `box-none`, so a scroll could not start in a margin,
  while Gesture Handler there already skips a view with no background and iOS
  hit-tests both the same way. Tap and drag beside a raised pill on each platform
  after touching any of them. A `static` footer
  is opaque chrome and keeps its touches. A `View` the caller stretches across
  the footer still takes them: the footer cannot know which of its children is a
  margin, so a row that only positions its content needs its own `box-none` or
  `self-center`.
- **`touchBandHeight` is a `GestureDetector` around an empty view, not an empty
  view.** Gesture Handler on Android ignores a view with no background unless it
  is a detector's direct child, so a bare band would stop a scroll and still let a
  `Pressable` row behind it fire. `resolveFooterTouchBand` measures it up from the
  bottom of the footer's CONTENT and adds the floating gap and the safe-area
  inset beneath, so one number means the same reach on every phone. It is mounted
  behind the content, inside the sticky view so it rides the keyboard, and never
  reaches above the footer's own box.
- **Two occupancy numbers, differing by exactly the safe-area inset.**
  `footerOccupancy` is what the footer covers in list-content space and is the
  same in both keyboard states; `footerAboveKeyboard` is what it covers above an
  open keyboard and excludes the band the sticky shift parks behind it.
  Conflating them is a real bug — the derivation is in the block comment above
  them, and the tests pin both.
- **`keyboardOffset` stacks a sticky footer on a bar riding the keyboard.** A
  form's previous / next / done toolbar sits on top of the keyboard, and a
  sticky footer that only knew the keyboard's height parked its submit button
  behind that bar. `resolveFooterLift` adds it to the lift,
  and the footer publishes the value on the screen context
  (`footer.keyboardOffset`) — reset to 0 on unmount — so
  `useScreenFooterKeyboardClearance` adds the same distance and a keyboard-aware
  scroll area keeps the focused field clear of the lifted footer. The value is
  the distance from the keyboard's top edge to the bar's top edge — the bar's
  height plus any gap it floats at (keyboard-controller's `KeyboardToolbar`
  floats 11pt above a keyboard with rounded corners) — built from the bar's own
  constants, never a literal: a literal drifts the day the bar is restyled, and
  the footer then overlaps it or floats a gap above it. A footer that is not
  sticky publishes 0, because it does not lift.
- **Two scrollables do not read `keyboardOffset` yet.** `resolveScrollBottomInset`
  does not add it, so with the keyboard open and a list scrolled to its very end
  the last `keyboardOffset` points of content sit under the footer. And
  `Screen.ChatList` lifts its content by the keyboard minus its own `offset`
  (the bottom edge by default) and never reads the footer's, so a sticky
  composer given a `keyboardOffset` covers the newest messages by that much —
  pass the chat list `offset={bottom - keyboardOffset}` until it reads the
  context.

## A bar outside the screen

- **`Screen.BottomInsetProvider` is for a bar no screen can measure.** A floating
  tab bar belongs to a navigator's layout: it is drawn over every `Screen` and
  is inside none, so the footer's trick of measuring itself into the screen
  context cannot reach it. Whoever draws the bar publishes its height above them
  all. The context is separate from `ScreenContext` for that reason, and because
  a nested `<Screen>` passes its parent's context through.
- **The height includes the safe area, so the bottom edge is
  `max(inset, safeAreaBottom)`, never the sum.** That is `resolveBottomEdge`, and
  it stands wherever `safeAreaBottom` alone used to: the scroll reserves,
  `Screen.View`, the band under a footer's content, the touch band and the chat
  spacer. It also makes a bar that hides leave content on the safe area.
- **A keyboard covers the bar, it does not push it up.** `resolveBottomObstruction`
  runs from the bottom edge to the keyboard's height, so the two are never added,
  and it stays on the bar for a keyboard shorter than it (a hardware keyboard's
  shortcut strip). The footer's lift (`resolveFooterLift`) and the scroll reserve
  both come from it, which is what keeps the last row on the footer's top edge in
  every state in between.
- **The footer has its own sticky view, not `KeyboardStickyView`.** That one takes
  its `offset` as a plain number, so following a hiding bar would be a re-render
  per frame.
- **A chat list holds the inset still while the keyboard is up.** It is lifted by
  the keyboard less its `offset`, over a spacer that already holds `offset`, and
  the lift is fixed when the keyboard starts to open. A bar that hides BECAUSE the
  keyboard opened would shrink the spacer and drop the newest message behind the
  composer. `useScreenBottomEdge` freezes the edge until the keyboard has closed;
  behind it the bar changes nothing on screen.
- **With no footer the scroll shadow uses the bar's height itself**, not the
  larger of it and the safe area, so a bar sliding away takes the fade to the
  screen edge, where it sits with no bar, and does not jump at the end.
- **`insets` on `Screen.Content` and `Screen.Header` stay the device's safe area.**
  They name physical edges. Do not combine `insets={["bottom"]}` with a bar: the
  scrollable or view inside already clears it.
- **Hiding the bar near the end of a list moves the offset.** The reserve shrinks,
  the list gets shorter and the offset is clamped, which reads as a scroll up. A
  hide-on-scroll handler has to ignore the last bar's height of the list, or the
  bar hides and returns in a loop. The `floating-bar` demo does.

## Lists

- **A caller's `onScroll` is composed with the screen's tracking, never
  swapped for it.** Every scrollable but `ChatList` takes one, and hands it to
  `useScreenScrollInsets` rather than spreading it. Spread before the screen's
  handler it never ran; spread after, it replaced the handler and froze
  `scrollY`, `contentHeight` and `layoutHeight` — so `ScrollShadow`, the
  navbar's scroll border and every `ScrollSource` effect stopped moving the
  moment a consumer listened to the scroll. A `useAnimatedScrollHandler` result
  runs beside the tracking on the UI thread through `useComposedEventHandler`; a
  plain function is called back on the JS thread with `{ nativeEvent }` only,
  because a worklet holds the native payload, not React Native's synthetic
  wrapper. Prefer the worklet form for anything frame-bound.
- **`Screen.ChatList` takes no `onScroll`.** Its engines own the scroll for
  anchoring and the keyboard lift, so the prop is omitted from its types rather
  than half-supported.
- **`Screen.ChatList` is a discriminated union on `variant`.** `legend`
  (default) takes chronological oldest-first data and LegendList's own
  `renderItem`; `flat` is an inverted `FlatList` with newest-first data and RN's.
  The two `renderItem` contracts genuinely differ, so each variant exposes its
  engine's own rather than adapting one into the other — an adapter would have to
  fabricate the `separators` object RN's signature promises, and nothing would
  honour it.
- **Seed a chat list with `composerBaseHeight`.** The footer publishes its real
  height a commit or two after the list's first layout, and the list has already
  scrolled to the end by then. Without the seed the newest message hides under
  the composer — intermittently, which is the worst kind of wrong.

## Debug

- **`<Screen debug>` paints every layer.** Opt-in per screen and deliberately
  *not* gated behind `__DEV__`, so a reserve can still be inspected on a release
  build. The green occupancy band's edge must land on the footer's red one; a red
  sliver past it means the reserve is short. `SCREEN_DEBUG_COLORS` is exported so
  a composer can paint matching bands. These are raw `rgba()` literals rather
  than theme tokens on purpose — a debug layer in a semantic colour would be
  invisible against the surface it sits on.

## Chrome

- **Safe-area insets come from `useSafeAreaInsets()`, never from uniwind's
  `*-safe` utilities.** `pt-safe` and friends compile to
  `env(safe-area-inset-top)`, which resolves to **zero** on React Native — the
  class applies, nothing moves, and a navbar draws over the status bar with no
  error anywhere. Verified on a simulator, not assumed. The hook is also the
  source the footer's occupancy maths already reads, so a container's inset and
  the reserve computed against it cannot disagree. `resolveScreenEdgePadding`
  turns an `insets` prop into a style object.
- **A `static` footer is opaque; an `overlay` footer is not.** The backing lives
  INSIDE the sticky view so it travels with the keyboard translation — put it on
  the positioned outer view instead and a static footer lifted over the content
  lets that content show straight through it, its buttons legible only where
  they happen to overlap blank space. An overlay footer stays transparent on
  purpose: content is meant to scroll under it, and whatever the caller puts
  inside brings its own surface.
- **Both hairlines are drawn at rest**, and `fadeBorderOnScroll` — the same prop
  name on `Screen.Navbar` and `Screen.Footer` — opts into a scroll-linked ramp
  instead. The two read **opposite ends of the scroll**: the navbar's answers
  "is there content above?" and brightens as you leave the top, while the
  footer's answers "is there content below?" and fades out as the content runs
  out. A footer line driven by `scrollY` would be brightest exactly where there
  is nothing left to scroll to. One `SCREEN_BORDER_FADE_DISTANCE` drives both,
  because two numbers that should always agree are two numbers that can drift.
- **A worklet cannot rely on a module-scope helper.** `resolveNavbarBorderOpacity`
  and `resolveFooterBorderOpacity` write their `Math.min(1, Math.max(0, …))`
  clamp out separately rather than sharing one. Factoring it into a `clampUnit`
  helper — itself marked `"worklet"` — crashed the UI thread with `undefined is
  not a function`: it was not captured into the worklet's closure. No unit test
  sees it, because on the JS thread the helper resolves perfectly. Keep a
  worklet's body self-contained, or call only a worklet imported from another
  module or declared above it, as the footer maths does, and see it run on a
  device.
  That default is the way round it is because a screen whose content starts
  flush against the chrome wants the line from the first frame — with the fade
  always on, screens re-added a border by hand, which is the signal the default
  was wrong. Both ramps are written out rather than calling Reanimated's
  `interpolate`, so they stay unit-testable, and both clamp at each
  end because a rubber-banded overscroll reports a negative offset.
- **`hasBorder={false}` removes the navbar's hairline**, and wins over `fadeBorderOnScroll`.
- **`Screen.Navbar.BackButton` goes back through the app's own router without importing one.**
  `onPress` first, else `useNavigationBack()`, which `DelacourProvider`'s `onBack` or a nearer
  `NavigationBackProvider` fills. `onBeforeBack` vetoes either. With neither, the press does nothing
  and development warns once. `Screen.Loading` and `Screen.Error` still draw a back button only when
  given `onBack`.

## Hiding the navbar

`hideOnScroll` slides the bar away on the way down and back on a small scroll up, from anywhere in
the page. It is not `ScrollHeader`, whose large title collapses at the top and opens only there.

- **It switches, it does not track the finger.** A bar tied to the offset stops half drawn when the
  finger does and needs a second animation to settle. `stepNavbarHide` flips one boolean after
  `NAVBAR_HIDE_DISTANCE` down or `NAVBAR_SHOW_DISTANCE` up, and a timing does the rest.
- **The reserve never changes.** Content starts below `navbar.height` whether or not the bar is
  there, so nothing jumps. That is also why the bar stays within its own height of the top:
  hiding it there would uncover an empty gap.
- **Two boxes move.** The whole bar slides by its height less the safe-area band, so its backing
  and hairline come to rest over the status bar. The row slides on by that band too, off the screen:
  resting under the status bar, it would take a tap meant to scroll to the top as a press on Back.
- **`navbar.offset` is the bar's slide in points.** Anything drawn against the bar's lower edge sits
  at `height - offset`, as `ScrollShadow`'s top fade does.
- **The offset is clamped to where the page can rest**, so a pull to refresh, its settle and a bounce
  at either end are not scrolls.
- **A body's first move is where it opens, not a scroll.** A list with an `initialScrollIndex`, or a
  bar measured after the page has moved, goes from 0 to its offset in one step, and counting that
  opened the page with no title and no back button. A finger loses one frame to this.
- **A recycling list correcting itself is not a scroll.** Rows above the viewport that measure taller
  than estimated grow the content and the offset by the same amount, in one frame or the next. Rows
  below it grow the content and move nothing. Taking growth out of every move read a scroll down as
  one up, so `stepNavbarHide` picks the reading that best continues the last frame's scroll.
- **`bodyId` says which scrollable is publishing.** A pager turning to a page already far down
  would otherwise read as one long scroll. A new body, or none, shows the bar.
- **A screen reader holds it in place.** A control that leaves when the page moves cannot be found
  by swiping.
- **Calm motion keeps the option and drops the slide.** The bar fades, then is gone; it returns in
  place with a fade.
- **`Screen.ChatList variant="flat"` counts its offset from the newest message**, so there the bar
  leaves while reading back. Keep a conversation's bar in place.

## ScrollShadow

A scrollable with a hard edge looks finished. A row cut exactly in half by the
bottom of the viewport reads as a layout bug; the same row fading out reads as
more to come. `Screen.ScrollShadow` draws that fade, and it matters most under
chrome that floats over the content, where the cut lands mid-component and there
is no bar edge to explain it.

**It is a sibling of the body, never a wrapper around it.** The screen context
already publishes `scrollY`, `contentHeight` and `layoutHeight` from whichever
scrollable is mounted, so this reads the numbers instead of intercepting them.
Wrapping would mean cloning the child to attach an `onScroll`, and every
scrollable here already has one — `use-screen-scroll-insets` drives the reserve
animations from it — so a second writer would take a handler already spoken for.
The dividend is that one component works over `ScrollArea`, `FlatList`,
`SectionList`, `LegendList` and `ChatList` alike, because they all publish to the
same context.

**It places itself against the chrome.** The top fade starts at the navbar's
measured height — its outer box, safe-area band included — and the bottom at the
footer's top edge, so it is correct under either placement with the caller
measuring nothing. A fade at zero would sit behind the navbar and be visible
nowhere, which is a component that silently does nothing.

**The footer's top edge is its occupancy, not its measured height.**
`Screen.Footer` publishes only its *content* height, and the bottom band once
anchored there — 28 points plus the safe-area inset too low, hidden behind the
footer and peeking out at a floating tab bar's rounded ends. `resolveScrollShadowBottom`
adds the padding, floating gap and inset back through `footerOccupancy`, the same
sum the scroll areas reserve, plus any `overlayHeight` the footer's content draws
above itself. With no footer measured it returns 0, not the empty footer's chrome.

**Under an `overlay` footer it paints solid down to the screen edge.** That footer
draws no backing, so a fade ending at its top edge would let rows run crisp again
behind it and through the home indicator. The fill shares the band's opacity, so
a short page or the end of a long one shows neither. A `static` footer is opaque
chrome and gets no fill. **Mount the shadow before the footer**: paint order is
source order, and a fill mounted after an overlay footer covers it.

**`coverTop` extends the band, it does not move it.** For chrome this package
cannot see — a bar floating between the navbar and the body — the content should
already be gone where it passes behind, so those points are painted solid and the
gradient begins below them. Offsetting the fade past the chrome instead leaves
content crisp behind whatever parts of it are transparent, then cuts abruptly
where the fade finally starts: a floating pill is mostly transparent row, so rows
slid behind it at full contrast and were chopped underneath. `coverBottom` is the
same for chrome floating at the end *above* the footer; the footer itself needs none.

**`anchor` decides what it measures from, and chrome drawing this behind itself
needs `parent`.** Paint order is source order: a fade mounted as a sibling of the
body lands on top of anything mounted after it, so chrome that floats over the
content — a tab bar inside a navigator, where nothing outside can slot between
the pages and the bar — has to render the fade as its own first child and anchor
it to that container rather than to the screen.

**The sizes it reads are measured at rest, not only on scroll.** `ScrollArea`,
`FlatList`, `SectionList` and `LegendList` write `contentHeight` and `layoutHeight`
from their own `onLayout` and `onContentSizeChange` as well as from scroll events,
composed with any the caller passes. Fed by scroll events alone, an overflowing
list read as empty until the first drag, so the bottom fade was missing on every
first paint and rows ran crisp behind an overlay footer. `ChatList` still learns
its sizes from scroll events only: it runs its own layout choreography around the
footer and the keyboard.

**Only the scrollable on screen publishes — `isActive`.** A pager or tab navigator
that mounts several scrollables in one `Screen` makes them all writers on one
`scrollY`, `contentHeight` and `layoutHeight`, and at rest the page off screen
overwrote the one on it whenever it re-measured: a fitting Preview tab hid the
Design tab's fade, a taller one left it on at the end of the page. Every Screen
scrollable takes `isActive` (default `true`). An inactive one keeps measuring into
its own values and publishes nothing; when it turns active it publishes its offset
and sizes at once, so the page that arrived is described before its first scroll.
The library imports no navigator, so the app passes the focus state — `/theme`'s
tabs pass `useIsFocused()`.

**Each end fades only when there is something past it.** The top is out at rest
and arrives over the first `size` points; the bottom is there from the start and
leaves over the last. Content shorter than its viewport never scrolls, so
`maxScroll` is zero and both stay out — a fade over a short page promises content
that does not exist.

**The gradient is `expo-linear-gradient`, and it is the one hard peer this
component adds.** `screen.tsx` imports it through the compound, so every app that
touches `Screen` resolves it whether or not it draws a fade — that is the price
of a native gradient view over drawing one in SVG, and it is paid by consumers
rather than by this package.

**The far stop is the near colour at zero alpha, never `transparent`.** The
keyword is transparent *black*, so interpolating toward it drags every stop
between through grey — a dark bloom over a light ground, a milky one over a
dark. `transparentOf` in `lib/color.ts` takes the alpha off instead, and returns
`undefined` for a notation it cannot take apart; the component then declines to
draw rather than reaching for the keyword after all.

**Opacity ramps over a quarter of `size`, not all of it.** A fade that takes its
own height to arrive reads as lagging the finger; a quarter puts it there while
the first row is still leaving.

## Accessibility

- **The spoken strings are the `labels` prop, not literals**: `back` (the back button's name),
  `loading` (`Screen.Loading`'s spinner name and announcement), `errorTitle` (`Screen.Error`'s
  heading) and `errorAnnouncement(title, message)` (what is spoken when the error appears; it gets
  trimmed parts) come from `lib/labels` through `useLabels("screen", labels)`. Precedence is the
  explicit prop (`BackButton`'s `accessibilityLabel`, `Loading`'s `label`, `Error`'s `title`) ← the
  `labels` prop ← `DelacourProvider` `labels` ← English. `ScreenRoot` resolves once and publishes
  `labels` on the screen context; `BackButton` reads it, falling back to `useLabels("screen")`
  outside a screen. The root, `Loading` and `Error` share one rule, `useScreenLabels`: with no
  `labels` of their own they keep the enclosing screen's, so a `Screen.Loading` inside a translated
  `<Screen>` speaks what its back button does; with their own, those sit over the provider's.
  `Loading` and `Error` hand the result to the root they render. A nested screen with its own
  `labels` gets a context copy (same shared values, new `labels`) for its subtree.
  `resolveScreenLoadingLabel` and `resolveScreenErrorAnnouncement` take `labels` as their last
  parameter; `SCREEN_LOADING_LABEL` is a deprecated alias of the English default.
- **A page's title is a heading.** `Screen.Navbar.Title` (a string child) and `Screen.Error`'s title
  render with `accessibilityRole="header"`, so a screen reader can land on the page title and
  rotor through headings. `Screen.Loading` takes its title through `Navbar.Title`, so it gets the
  same role. A non-string `Navbar.Title` child is passed through untouched — give it the role
  yourself. `Navbar.Subtitle` is not a heading.
- **`Screen.Loading` and `Screen.Error` speak once when they appear, by one route per platform.** A
  screen that swaps its content for a spinner or an error is otherwise silent to a screen reader,
  and on iOS a live region alone says nothing. Both use `useAnnouncement` with `onMount` and
  `channel: "announcement"`, so Android's live region is `none` and the announcer speaks — never
  both. `Loading` is a single busy `progressbar` stop named by `label` (default "Loading"; the
  Spinner's own default would double it if the wrapper were a second stop). `Error`'s content is
  `role="alert"` and announces `title. message` assertively. `announce={false}` opts out of the
  speech on either. Loading settling into content or error unmounts it, which drops pending speech.

## API

- **There is no `Navbar.Action`.** [`Button`](../button/AGENTS.md) already owns that vocabulary —
  loading swap, icon inheritance, haptics, accessibility — so a navbar action is
  written as `<Button size="icon-sm" variant="secondary">`. A second
  definition of props a component does not change is one that can drift.
- **`Screen.Navbar.BackButton` reaches the minimum touch target with `hitSlop`, not padding.** The
  glyph is 20pt, so the control tops itself up to 44pt (48dp under `isMaterialHitTarget`) without
  moving a pixel; a caller's own `hitSlop` wins.
- **`Screen.Navbar.BackButton` is handed its back.** This library has no
  navigation dependency and must not gain one for a chevron. The app passes
  `router.back()` once, as `DelacourProvider`'s `onBack`, or per button as
  `onPress`. `Screen.Footer`'s `isFocused` prop is the same trade: an app
  with a router passes `useIsFocused()`, and without one the footer behaves as
  focused.

## Structure

- **The root lives in `screen-root.tsx`, not `screen.tsx`.** `Screen.Loading`
  and `Screen.Error` are whole screens — they render the root — so putting it in
  the file that runs the `Object.assign` naming them would close a cycle. This is
  rule 3 applied inside a folder.
- **The root is `collapsable={false}` and its first child is an empty view, for a form sheet on iOS.**
  react-native-screens resizes the first scroll view it finds in a `formSheet` route: one beside the
  screen's root (`RNSScreenContentWrapper`'s `coerceChildScrollViewComponentSizeToSize`, which takes the
  sibling ahead of it for a header), else one down the chain of first subviews (`RNSScreen`'s
  `tryFindDescendantScrollView`, which gives it the sheet's whole frame). A `View` with only a background
  forms no stacking context, so Fabric mounts its children beside it: the background passed for a header
  as tall as the sheet and the scroll area got a height of zero. The flag alone sends the search down the
  chain, because the navbar's `z-50` mounts it after the scroll area, and rows start under a static
  navbar. The empty view ends the chain. `onLayout` reports the right height throughout, so only the
  drawn frame shows it.<!-- registry:omit --> The playground's `form-sheet` spec holds it on a device.<!-- /registry:omit -->
- **A nested `<Screen>` passes the outer context through** rather than shadowing
  it, so `Screen.Loading` returned from inside a screen does not start a second,
  unread set of measurements.
- **A screen publishes a `ScrollSource`.** `ScreenRoot` mounts
  `ScreenScrollSourceBridge` inside its provider, which hands the same
  `scrollY` / `contentHeight` / `layoutHeight` to a `ScrollSourceProvider`
  (`hooks/use-scroll-source.tsx`) as `offset` / `contentSize` / `layoutSize`,
  vertical, with no ref. That is what lets the scroll family — `ScrollFade`,
  `ScrollBlur`, `ScrollCanvas`, `ScrollHeader`; see [The scroll family's shared
  code](../../../AGENTS.md#the-scroll-familys-shared-code) — work inside a
  `<Screen>` with no wiring. It adds no handler and no new shared value — the
  scrollables write exactly what they did — and the import points one way,
  screen to hook, so installing the hook never pulls `Screen` in after it.

## Dependencies

- **One optional peer, and one hard one.** `@legendapp/list` is
  `peerDependenciesMeta.optional`, so an app that never imports `Screen` never
  resolves it. `expo-linear-gradient` is not optional: `Screen.ScrollShadow`
  imports it at module scope and the compound imports that, so every consumer of
  `Screen` needs it installed.
  `react-native-keyboard-controller` used to be the second — see
  [DelacourProvider](../provider/AGENTS.md) for why it stopped.
- **The app must mount `DelacourProvider` at its root.** It supplies the gesture
  root, `SafeAreaProvider`, `KeyboardProvider` and — the one that is not optional
  polish — `<KeyboardStateSync />` inside the keyboard provider.
  `KeyboardProvider` owns exactly one pair of shared animation values for the
  whole app, and on iOS they are written only from the `will` events. Any
  teardown that skips one — an interactive dismiss interrupted by navigation, a
  stack pop, an app suspend — pins them open app-wide, and every screen then
  renders "keyboard open" over a keyboard that is not there. `Screen.Footer` runs
  the same repair on mount as a backstop.

