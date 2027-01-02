# Overlay

The layer under every overlay in this library — Dialog, Drawer, Popover, Tooltip, Toast,
Feedback. Not a component anyone renders on its own: the provider an app mounts once, and the
parts and hooks an overlay is drawn with.

`import { Overlay, OverlayProvider, useOverlayBackHandler, useOverlayModalAccessibility, useOverlayPresence } from "@delacour/react-native-ui/overlay";`

`react-native-teleport` is an **optional peer**, as it is for `BottomSheet`: an app that never
imports an overlay never resolves it. The consequence is the same one thing to do — **mount
`OverlayProvider` once**, inside `DelacourProvider`, around `BottomSheetProvider` and the navigator.

## Files

| File | What it holds |
| --- | --- |
| `index.ts` | → `@delacour/react-native-ui/overlay` |
| `overlay.tsx` | `Overlay` — the root is the provider: teleport's `PortalProvider` (skipped when one is already above), the registry, the hosts, the window layer and the touch-start fan-out; the `Object.assign` names `Host`, `Portal` and `Scrim`. `OverlayProvider` is the same component, under the name a root layout reads best with |
| `overlay-portal.tsx` | `Overlay.Portal` — registers while mounted, reports `isExiting`, takes `isPassive` for an overlay read past (a tooltip), teleports to the host `useOverlayHost` picks in a `box-none` absolute fill carrying the registry's `zIndex`; inline without a provider |
| `overlay-host.ts` | **Pure.** `resolveOverlayHost` and `resolveFloatingHost` — which host an overlay draws in — plus `ROOT_OVERLAY_HOST`, `WINDOW_OVERLAY_HOST`, `isBesideApp` |
| `overlay-host-view.tsx` | `Overlay.Host`, and `OverlayNativeModalHost`, the same thing handed to `Screen` and `ImageViewer` by context |
| `overlay-window.tsx` | `OverlayWindow` — the iOS window layer, a teleport host in `react-native-screens`' `FullWindowOverlay`. Nothing on Android, or without `react-native-screens` |
| `use-overlay-host.ts` | `useOverlayHost` — `resolveOverlayHost` fed from the provider, the nearest host and the native-modal probe |
| `overlay-scrim.tsx` | `Overlay.Scrim` — `bg-overlay`, opacity follows presence, hidden from assistive technology |
| `overlay-touch-blocker.tsx` | `OverlayTouchBlocker` — internal. The clear view that makes a full-screen React Native `Pressable` block touches on Android whatever its colour; `Overlay.Scrim` and `Popover.Content` render it |
| `overlay.context.tsx` | **Leaf.** `OverlayContext`, `OverlayHostContext`, `TeleportProvidedContext` and their hooks. `bottom-sheet/` imports it |
| `overlay-registry.ts` | **Pure.** The z-order reducer, `zIndexOfOverlay`, `topOverlay`, `isTopOverlay`, `hasModalOverlay`, `hidesAppContent`, `topModalOverlay`, `isBelowTopModal`, `isModalOnTop`, `liveTopBand`, `modalHostNames`, `OVERLAY_LAYER_BASE` |
| `overlay-presence.ts` | **Pure.** `reducePresence` — `closed → entering → open → exiting → closed`; `isCurrentFinish` |
| `overlay-teleport.ts` | **Pure.** `TELEPORT_INLINE`, `isTeleportInline` — whether teleport draws an overlay in place, as its Jest mock does |
| `overlay.variants.ts` | `overlayVariants` (`scrim`), `OVERLAY_MOTION`, `OVERLAY_SCRIM_TOKEN` |
| `use-overlay-presence.ts` | `useOverlayPresence` — keeps an overlay mounted through its exit, drives `progress` 0 → 1 |
| `use-overlay-modal-accessibility.ts` | `useOverlayModalAccessibility` — `hooks/use-modal-accessibility` with `isOnTop` read from the registry by `isModalOnTop` |
| `use-overlay-back-handler.ts` | `useOverlayBackHandler` — Android back, only while the overlay is the top |
| `overlay.render.test.tsx` | Mounted under Jest — provider and portal mounting, registry entry and z-order while mounted, scrim semantics, dismiss and touch blocker, app content hidden behind a modal only when teleport moves it out and reachable again while it exits, a dialog under another dialog hidden, presence unmount after exit and one timing per transition under owner re-renders, back handler (top-only, toast excluded), touch fan-out |
| `overlay-host.render.test.tsx` | Mounted under Jest — which host each layer teleports to in the app, in a native modal with and without a host, and in the window layer; hosts registering and unregistering; what the screen reader is held in |
| `*.test.ts` | The registry, host resolution, the presence machine, the scrim token and the motion constants |

## Design

- **There is exactly one teleport `PortalProvider` in an app, and this is why the folder
  exists.** Teleport registers its hosts natively by name, and the bottom-sheet engine's
  provider already mounts one with a `"root"` host. Six overlays each mounting their own would
  mean seven hosts called `"root"`. So `OverlayProvider` and this library's `BottomSheetProvider`
  each mount teleport's provider only when `TeleportProvidedContext` says none is above, and set
  it when they do — either mount order works, and the engine's provider learned
  `hasPortalProvider` to make the skip possible. That is one provider, not one host: see [Hosts](#hosts).
- **One z-order, so the layers are bands.** Sheets are stamped from 1 by the
  engine's registry; overlays take `modal` 1000+, `anchored` 2000+, `toast` 3000+. Every overlay
  draws over every sheet, a popover over the dialog that opened it, a toast over both. Within a
  band the later open is on top, and a re-open brings an overlay forward. The number is base plus
  **rank** in the band, never the raw open counter, so a long session cannot walk a dialog into
  the popover band — a test opens five thousand to prove it. A sheet opened while
  a dialog or popover is up joins this registry in the band that overlay draws in, so it is
  over the dialog it was opened from. A sheet opened with nothing over it stays in its own.
- **The registry entry lives exactly as long as `Overlay.Portal` is mounted.** Mount the portal
  only while `useOverlayPresence().isPresent`, and the registry, the z-order and the back button
  all follow presence with nothing else to keep in sync.
- **Back closes only the top overlay.** `useOverlayBackHandler` takes the portal's `id` and
  subscribes only while that id is `topOverlay` among `modal` and `anchored` — a toast never takes
  the back button. React Native calls the most recent listener first, and an overlay over a sheet
  subscribed after it, so the overlay answers first and returns `true`.
- **Presence is a reducer so an interrupted animation is boring.** A re-open mid-exit goes back
  to `entering` from wherever `progress` is; a close mid-entrance goes to `exiting`. The finish
  callback reaches React only when the timing ran to the end, and a stale finish (`entered` while
  `exiting`) is a no-op in the reducer. A finish can also be queued for React just as the owner
  flips `isOpen`, before the new phase renders, so each timing carries its transition generation
  and `isCurrentFinish` checks it and the requested state before the hook sends the finish or calls
  `onEntered`/`onExited`.
- **Overlay motion is behaviour, not decoration.** `isMotionCalm` does not still it — an overlay
  that did not appear would change what the screen says — but every animation is finite, so an E2E
  runner's settle wait ends anyway. Under reduce motion the fade still runs (opacity is not
  motion): both timings set `ReduceMotion.Never`, or Reanimated's default `System` policy would
  snap the scrim, and `isReduced` tells the component to drop its transforms. Exit (160 ms) is quicker
  than entrance (220 ms): a dismissed overlay should get out of the way.
- **The scrim is `bg-overlay` at opacity 1**, the token carrying its own alpha, for
  `BottomSheet.Overlay`'s reason. It is React Native's `Pressable`, not this library's: it wants
  no feedback or haptic, and a Gesture Handler tap there would race a drawer's pan for the touch.
  It always takes the touch, even with no `onDismiss`, because the app under a non-dismissible
  dialog must not be pressable. It is hidden from assistive technology; a screen reader user
  dismisses through the panel's `onAccessibilityEscape` or the back button.
- **A clear scrim still blocks.** On Android, Gesture Handler searches the views under a touch by
  itself, and one with no handler stops the search only when it has a background drawable. React
  Native makes none for `transparent`, so a `Pressable` row behind a clear scrim took the tap that
  closed the overlay. `OverlayTouchBlocker`, inside the scrim, is a `collapsable={false}` view in
  white at zero alpha: it has the drawable and paints nothing. Any new full-screen catcher built on
  React Native's `Pressable` needs it; one built on this library's has a handler and does not.
- **A modal overlay hides the app from screen readers.** Teleport's `"root"` host is a sibling of
  the provider's content `View`, so a panel's `accessibilityViewIsModal` hides only its siblings in
  the host, and VoiceOver or TalkBack could still reach the app behind a dialog. While
  `hidesAppContent` is true the provider sets `accessibilityElementsHidden` and
  `importantForAccessibility="no-hide-descendants"` on that `View`. Overlays and sheets draw in the
  host, outside it, and stay reachable. **An exiting modal does not count.** Pass
  `isExiting={phase === "exiting"}` to `Overlay.Portal`, as Dialog and Drawer do: the registry keeps
  the entry, and its place in the z-order, until the portal unmounts, but the app is reachable again
  from the start of the exit, so `onExited` can move focus back to the trigger. **Not when teleport draws inline.** `react-native-teleport`'s
  Jest mock renders a portal in place, inside that `View`, so hiding it would hide the dialog too
  and every query for it would fail. The test kit sets the global `TELEPORT_INLINE` symbol to say
  so, and the provider then leaves the app visible. It is a symbol on `globalThis`, not an import, so
  the test kit installs without Overlay. **The `View` is `collapsable={false}`**, so hiding and showing the
  app never moves it in the native tree, which would take the focus from a field given it as the
  overlay closes; `BottomSheetProvider`'s is the same. **Not for a modal drawn in the app.** A portal with
  `isInline`, or in any host but the root and the window layer (`isBesideApp`), may be inside that
  `View`, so it registers with `isInApp` and does not hide the app. Its host holds the screen reader
  instead: `accessibilityViewIsModal` on the host while a modal is open in it. It still stacks and takes the back button.
- **Screen readers stay inside the top modal.** Hiding the app content does not hide a dialog under
  another dialog: both draw in the `"root"` host. So each portal reads the registry: the top open modal's frame sets `accessibilityViewIsModal`, and every frame drawn
  under it sets `accessibilityElementsHidden` and `importantForAccessibility="no-hide-descendants"`.
  A popover or toast above the top dialog is in a higher band and stays reachable. When the top
  dialog starts to exit, the one under it is the top again. A bottom sheet is in this
  registry only while it was opened over an overlay, so a sheet under a dialog is not hidden yet.
- **Every modal container goes through `useModalAccessibility`; an overlay through
  `useOverlayModalAccessibility`.** Dialog, Drawer, Menu, Popover, Fab.Group, SectionProgress,
  SectionRail, Tour and ImageViewer each held VoiceOver, wired the escape scrub and moved focus in
  and out by hand, and each had drifted: one used the deprecated `setAccessibilityFocus`, one
  forgot to restore focus, one had no escape. `hooks/use-modal-accessibility.ts` owns the three
  things they share — `containerProps` (`accessibilityViewIsModal` and `onAccessibilityEscape`,
  only while the owner's `isOpen` and `isOnTop` are both true), `focusInitial` (the first mounted
  of its `initialFocus` refs: title, first item, container) and `restoreFocus` (the trigger).
  Focus moves through `sendAccessibilityEvent(node, "focus")`, not the deprecated
  `setAccessibilityFocus` + `findNodeHandle`. Both callbacks read their refs when they run and are
  stable, so `useOverlayPresence` never restarts a timing for them; pass them as `onEntered` and
  `onExited`, which is why an exiting modal stops hiding the app.
- **`isOnTop` is the registry's, and only a portal needs it.** `useOverlayModalAccessibility`
  takes the portal `id` and reads `isModalOnTop`: the top `modal`/`anchored` overlay that is not
  exiting and not `isPassive` holds VoiceOver, so a dialog lets go while its own popover is up and
  two modal siblings never fight. `Tooltip.Content` is `isPassive`: it is read past, so a dialog
  stays modal under an open tooltip, while Android back still closes the tooltip first. An id the registry has not recorded yet is its own top. Android containment is not
  the hook's job — the provider and portal already hide everything outside the top modal.
- **The hook lives in `hooks/` and its pure parts in `lib/modal-accessibility.ts`, not here,** so
  Menu (a React Native `Modal`), Fab.Group, SectionProgress, SectionRail, Tour and ImageViewer —
  none drawn through `Overlay.Portal` — use it without depending on this folder. A component here
  imports `react-native-teleport`, a native optional peer, and a copied component takes every
  folder it imports: had the hook lived here, adding a Menu would install teleport. The
  bottom-sheet engine cannot import this package at all, so it carries the same three rules in its
  own code.
- **The portal's wrapper is `box-none`.** An overlay with no scrim — a toast, a tooltip — leaves
  the app under it interactive.
- **The provider hears every touch that starts beneath it, and claims none.** Its children sit in a
  `flex: 1` `View` whose `onTouchStart` fans out to `subscribeTouchStart` listeners. `onTouchStart`
  is a bubbling touch event, not a responder negotiation, so it never stops the touch reaching its
  target or a Gesture Handler gesture; and React Native bubbles it through the React tree rather
  than the native one, so a touch inside a teleported overlay arrives too. It exists for Tooltip,
  whose outside tap must close it *and* still press what it landed on — a full-screen catcher
  under the panel, Popover's way, would swallow that tap, and nothing but a common ancestor of the
  whole app can hear a touch on a view the tooltip knows nothing about.
- **No provider, no teleport.** Without `OverlayProvider` a portal renders inline, in an absolute
  fill of the nearest positioned ancestor, and warns once in development; it may be clipped. That
  is a working fallback for a `delacour add` copy in an app that has not mounted the provider yet,
  not a supported layout.
- **`DelacourProvider` cannot mount this** — the peer decision in
  [DelacourProvider](../provider/AGENTS.md): teleport is optional. `apps/playground/src/app/_layout.tsx`
  is the reference mount.

## Hosts

A host is where teleport puts the native view. An iOS native modal — a route presented as `modal`,
`fullScreenModal`, `formSheet`, `pageSheet` or `transparentModal`, or a React Native `Modal` — is a
view controller presented over the app's, so the `"root"` host is behind it: an overlay there was
drawn under the modal, or not at all under a full-screen one. `resolveOverlayHost` takes the first
that applies:

| # | Host | When |
| --- | --- | --- |
| 1 | The portal's `hostName` | It has one |
| 2 | The window layer | It is a toast, on iOS |
| 3 | The nearest `Overlay.Host` | One is above it in React — `Screen` and `ImageViewer` mount one in a native modal |
| 4 | The window layer | It is written in a native modal with no host, on iOS |
| 5 | The topmost native modal's host, else `"root"` | Everything else: an overlay in the app, or beside the navigator |

- **Dialogs go in a host inside the modal, not in the window layer.** Drawing everything in the
  window layer was tried on a simulator and is visible, but a view there has no view controller, so a
  React Native `Modal` opened from it never presents: a `Menu` in a dialog did nothing. The window
  layer is right for a toast, which opens nothing, has to draw over a modal opened later, and has to
  outlive the one it was raised in.
- **`useNativeModalProbe` asks the host tree, not the navigator.** A ref walks `parentElement` for
  `RNSModalScreen` or `ModalHostView`. It needs no navigation library, holds at any depth, and
  teleport does not disturb it. On Android `react-native-screens` draws a modal route in the app's own
  window, so only React Native's `Modal` matches there.
- **`Screen` and `ImageViewer` get the host by context** (`hooks/use-native-modal.tsx`), because an
  import of this folder would make every `Screen` install teleport. A `Screen` inside a host adds none;
  the viewer `startsModal`, so it adds one over whatever host is above it.
- **`layer` is what an overlay is, `band` is where it draws.** They differ for a modal opened over a
  higher band. Only `zIndexOfOverlay` and `liveTopBand` read the band; back, focus, what is hidden and
  which host is held read `layer`, so a dialog raised to the popover band is still a modal.
- **A sheet opened over an overlay is in this registry.** It is a `modal` in the band the top overlay
  draws in, through `presentAbove`, under an id `BottomSheetRoot` makes, so the root can tell its own entry from one over
  it and keep Android back while it is on top. A modal opened while another
  modal is in the popover band joins that band too, or it would draw behind the one it came from: a dialog
  from a sheet over a popover, and a sheet or dialog from that dialog once the sheet is gone.
- **An open overlay keeps its host.** One written outside every modal takes the topmost host when it
  opens, and moves only if that host unmounts. A modal presented over an open dialog covers it.
- **The window layer is mounted for as long as the provider is.** Mounting it posts a layout-changed
  notification that moves VoiceOver's focus, which a toast must never do. Empty, it takes no touch.
- **A popover subtracts its host's origin.** Anchors are measured in the window and a host in a form
  sheet does not start at the window's corner, so `Popover` places against `OverlayHostContext`'s
  `measure`.

What is left to the app is a native modal with no `Screen` in it. On iOS its overlays fall back to
the window layer, where a `Menu` or a system picker opened from a dialog cannot present, and in a form
sheet a popover sits off its anchor. On Android a React Native `Modal` has no fallback. Both want
`Overlay.Host` around the content, and on Android a `GestureHandlerRootView` around that, or no
press in the modal is heard at all.

A written `Overlay.Host` always wins. In an Android modal route, which is in the app's own window, it
therefore draws inside the route and under any root-level sibling of the navigator, where the root
host would have drawn over both.

`apps/playground/src/app/native-modals/` has a route per presentation, and
`warden e2e overlays --platform ios|android` drives them. It compares pixels where each overlay
should be: on iOS a press reaches a button that is covered, so a press proves nothing.

## Testing

The registry, the presence machine, the scrim token and the motion constants are pure and unit-tested.
The render tests mount the provider and portals under Jest: registry entry
and z-order, scrim, presence, back handler and touch fan-out, and what screen readers can reach while
a modal is open, exiting, or under another modal. `useOverlayPresence` is also tested with an owner
that re-renders every frame: one timing per transition and one on-time finish. The native teleport
host is not in Jest, so the provider, the portal and the hooks are also checked on a simulator through
every overlay's gallery — the foundation has no gallery of its own, the way `DelacourProvider` has none.
