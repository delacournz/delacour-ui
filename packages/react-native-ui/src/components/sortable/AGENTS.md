# Sortable

A vertical list the user reorders by dragging — a playlist, a shortcut list, priorities, checklist
steps. Compound root plus `Sortable.Item` (the row that is measured, lifted and moved) and
`Sortable.Handle` (the grip). `reorderItems` is exported for a caller that needs the same move
outside the gesture.

`import { Sortable, reorderItems } from "@delacour/react-native-ui/sortable";`

## Files

| File | What it holds |
| --- | --- |
| `index.ts` | → `@delacour/react-native-ui/sortable` |
| `sortable.tsx` | Root — every shared value a drag touches, the `drag` worklets, the landing store, auto-scroll, the `Object.assign` |
| `sortable-item.tsx` | `Sortable.Item` — measures itself, follows the finger or its shift over its rest offset, owns the row's context and its `top` |
| `sortable-handle.tsx` | `Sortable.Handle` — the 44pt pan surface and, in `handle` mode, the accessible element |
| `use-sortable-drag-gesture.ts` | The `usePanGesture` both parts build — a relay to the root's worklets |
| `sortable.context.tsx` | The list and row contexts, `useSortableItem` and the part hooks |
| `sortable.types.ts` | `SortableReorderDetails` and `SortableDrag`, shared by root, context and gesture |
| `sortable.variants.ts` | Pure `tv()` slots + every resolver, worklet-safe, no RN imports |
| `sortable.variants.test.ts` | |
| `sortable.render.test.tsx` | Mounted under Jest — handle and long-press modes, Move up / Move down actions and `onReorder` details, pinned and disabled rows, caller-owned order, parts outside their root. The drag itself is not driven (its result lands through a UI-thread animation callback) |

## Design

- **A drag renders nothing.** Rows keep their laid-out positions and move by `translateY` on the UI
  thread. The root owns every shared value (`activeId`, `dragY`, `lift`, `shifts`, `rest`, `phase`,
  `heights`) and builds three worklets — `begin`, `update`, `end` — that the gesture on a row or a
  handle only forwards to. One owner is what lets one finger move every row without any of them
  re-rendering. The lifted row renders twice, at lift and at landing, to swap in `itemActive`.
- **The order is the caller's.** `value` is the ids in render order; the list never reorders
  itself. `onReorder(order, { id, from, to })` fires **once, after the spring settles**
  (`scheduleOnRN` from the animation callback), never per slot passed.
- **No one-frame jump: a landing is folded, never zeroed.** Clearing the transforms after the new
  order renders cannot be made to land with it. React Native commits the new layout before any
  effect runs, and Reanimated copies its current animated props onto that commit, so the frame that
  first shows the new order also shows the old transforms — every moved row drawn a second shift
  away — until the UI thread hears about it. That was a visible one-frame jump on a drop. So a row
  draws at its layout, plus `top`, plus `translateY`, and the three always agree:
  - At rest `translateY` is the row's **rest offset** (`rest`, on the UI thread) and `top` is minus
    the same number (`restOffsets`, in React), so the two cancel.
  - While dragging, `translateY` is the rest offset plus the row's shift — or plus `dragY` for the
    lifted row.
  - At landing, `settle` publishes `{ order, shifts }` to the root's landing store **before** calling
    `onReorder`. The render that lays out that order reads it (`resolveRestOffsets`) and moves each
    row's `top` by its shift in the same commit as the layout, so the commit's stale transform is
    exactly right. Its layout effect then stores the fold and hands the same shifts to the UI
    thread, which folds them into `rest` and clears `shifts` — the same sum, so nothing moves
    whichever lands first, and a passed row's spring still in flight carries on to the same target.
  - The store is read with `useSyncExternalStore`, not `useState`: a caller storing the order in a
    store of its own (zustand, Redux) renders it in the sync lane, and a `useState` landing would
    miss that render. A render of the old order with the landing ignores it — the order must match.
  - A caller that does not store the order (rejecting the move) still gets a resting list: after
    `UNCOMMITTED_RESET_DELAY` the landing is dropped and the shifts zeroed, back to the old layout.

  The cost is that a row keeps a `top` once it has moved — bounded by the list's height, and
  cancelled by its transform. **`Sortable.Item` owns `top`**: one passed in `style` is overwritten.
  And **a row's `onLayout` reports its size, not its place**: a landing moves its slot and its `top`
  by the same amount, so the layout frame stays where the row was first laid out. A reorder alone
  fires no `onLayout`, and `layout.y` is not where the row is drawn; `height` is still right, so
  `computeOffsets(value, heights, gap)` gives each row's resting top. Adding the rest offset back to `y` would only fix the number
  on the events that still fire. The rest offsets themselves are pruned to the rows in `value` on
  every kept landing, and React and the UI thread are handed the same record, so a long-lived list
  whose rows come and go does not grow them.
- **Slot rule: midpoint crossing, not nearest slot.** `resolveTargetIndex` moves the row to the
  furthest slot whose midpoint its leading edge has passed. Nearest-slot feels stuck when a short
  row passes a tall one. Every comparison is against resting geometry, so the answer for a finger
  position does not depend on how the neighbours happen to be animating.
- **Shifts are a layout difference, not `± (height + gap)`.** `resolveShifts` lays the current and
  the projected order out from the same heights and subtracts. That one rule is right for a passed
  row, for the dragged row's landing, and for a pinned row inside the span — which keeps its index
  but moves by whatever now sits above it. `± (height + gap)` is right only for the first.
- **Pinned rows never move; the others reorder around them.** `reorderItems(order, from, to,
  pinned)` moves among the free indices only and writes them back in order. A drag skips over a
  pinned slot; `resolveMoveAction` steps past it. Which rows are pinned is read from the rows' own
  props during render (`collectPinned`, the way `Steps` counts items), so the first render already
  knows each row's actions. A row behind a wrapper component is not found and counts as unpinned.
- **Disabled is per row or for the list.** A disabled row cannot be lifted; the others still move
  past it. The handle fades through `isDisabled` on the `handle` slot.
- **`gap` is laid out by the list**, as a style, not a class — the drag math has to know the
  number.
- **The lifted row is opaque.** `itemActive` is `bg-card` + `rounded-lg` + `shadow-md` + `z-10`, so
  a transparent row never shows the one beneath through it. This is the one shadow in the package:
  a dragged row floats over a sibling of the same fill, and a fill step alone cannot say that.
  `activeClassName` is appended after it.
- **Haptics are an object** — `{ lift, pass }`, default `{ lift: "medium", pass: "selection" }`,
  `false` for neither — played from the worklet with `playHaptic`. `resolveSortableHaptics`
  destructures it to primitives so a rebuilt object does not rebuild the gesture.
- **Auto-scroll is opt-in through `scrollRef`.** A `useFrameCallback`, active only while dragging,
  measures the scroller and the list each frame; `resolveAutoscrollStep` tapers linearly from 0 at
  `autoscrollThreshold` to `autoscrollSpeed` at the edge, and `clampAutoscrollStep` stops once the
  list's own edge is in view — which keeps `scrollTo` inside the content without knowing its height.
  The scroll delta is folded into `dragY` in `retarget`, the one function both the pan and the frame
  callback call, so the row stays under the finger while the content moves.

## Accessibility names and merged rows

- **A `label` names the row.** `Sortable.Item label="Milk"` makes the handle "Reorder Milk" and the
  actions "Move Milk up" / "Move Milk down" (`resolveSortableHandleLabel`,
  `resolveSortableMoveActions`). Without it every handle is "Drag to reorder" and every action
  "Move up", which a rotor lists as identical entries. Unlabelled strings are unchanged. An explicit
  `Sortable.Handle accessibilityLabel` still wins.
- **The spoken strings are the `labels` prop, not literals.** Seven keys (`handle`, `handleFor`,
  `moveUp`, `moveUpFor`, `moveDown`, `moveDownFor`, `position`) come from `lib/labels` through
  `useLabels("sortable", labels)` at the root, and ride the list context as `labels`. Precedence is a
  handle's `accessibilityLabel` ← the root's `labels` ← `DelacourProvider` `labels` ← English. A row's
  `label` is app text and feeds the `*For` functions. `Sortable.Item` (actions, position) and
  `Sortable.Handle` read `root.labels`; `resolveSortableHandleLabel`, `resolveSortableMoveActions`
  (a `labels` field) and `resolveSortablePosition` take labels as a defaulted trailing argument.
  `SORTABLE_DEFAULT_HANDLE_LABEL` is an alias of the default `handle`.
- **A `long-press` row is one stop.** A control composed into it (a checkbox, a delete button) is
  unreachable, so `Sortable.Item` warns in development (`warnInteractiveChildInAccessible`). Mirror
  the control as an entry in the row's own `accessibilityActions`, and hide the drawn one with
  `accessibilityElementsHidden` and `importantForAccessibility="no-hide-descendants"`.
- **Caller actions merge, never clobber.** The row's `accessibilityActions` are Move up / Move down
  followed by the caller's; `onAccessibilityAction` handles the two move names itself and forwards
  every other name to the caller's handler. A caller action must not reuse `moveUp` / `moveDown`.
- **A handle is drag-only.** It carries role `button` for its Move actions and has no tap: it is a
  pan, so there is no activate path to wire.

## Gesture

- **`handle` (default)** puts the pan on `Sortable.Handle` with `minDistance: 0`, the
  `Slider.Track` reasoning: a React Native scroll view races the pan, and one that activates on
  touch wins its slop. The rest of the row stays free for taps and scrolls.
- **`long-press`** puts `activateAfterLongPress: longPressDelay` on the row; a move before the hold
  completes belongs to the scroll view.
- **`shouldCancelWhenOutside: false`** — a drag leaves the handle's 44pt square at once.
- **`onFinalize` drops the row**, since it is the one callback every path reaches — a cancelled gesture and one that never activated included.
- **The handle is not a `Pressable`.** A tap recogniser inside would race the pan for the touch, and
  a press means nothing here.

## Accessibility

- **A drag is invisible to a screen reader**, so the accessible element — the handle in `handle`
  mode, the row in `long-press` mode — publishes `accessibilityActions` Move up / Move down and
  `accessibilityValue.text` "Position 2 of 5". An action calls `onReorder` immediately and announces
  the new position with `AccessibilityInfo.announceForAccessibility`.
- **A row ignores an action it did not advertise.** `onAccessibilityAction` returns early when the row cannot be dragged.
- **Only the actions a row can perform.** None for a disabled or pinned row; no Move up at the top;
  a step skips pinned slots.
- **The handle** is `accessibilityRole="button"`, labelled "Drag to reorder", 44pt (`size-11`). In
  `long-press` mode it is a visual hint only and is hidden, so the row is not announced twice.

## Motion

Lift and drop of the scale (`SORTABLE_LIFT_SCALE`, 1.02) over `SORTABLE_LIFT_DURATION` (150ms).
Shifts and the landing ride `SORTABLE_SHIFT_SPRING`, critically damped — a test holds
`damping = 2√(stiffness·mass)` so a retune cannot make a row overshoot into its neighbour. Reduce
motion: shifts assign, the landing and lift take `duration: 0`; the finger-following row is direct
manipulation and is never reduced.

## Deviations from the design spec

- **`resolveShifts(order, projected, heights, gap)` replaces `resolveShift(index, …)`** and returns
  every row's shift at once — see Design for why the per-row `±` formula is wrong around pinned rows.
- **`resolveMoveAction` returns `{ kind: "move"; from; to }`**, carrying `from` so the dispatcher
  does not look the row up twice.
- **Added resolvers:** `clampAutoscrollStep`, `resolveSortableHaptics`, `resolveSortablePosition`.
- **`useSortableItem()` also exposes** `count`, `isPinned`, `isDisabled`, `canDrag`, `positionText`,
  `accessibilityActions` and `onAccessibilityAction`, so a custom handle can be as accessible as the
  built-in one.
- **`sortableVariants` has no `isActive` axis.** The lifted surface is the `itemActive` slot, added
  by `cn()` beside `item`, because the row learns it is lifted from a shared value, not a prop.

## What it does not do

- **Vertical only.** Horizontal and grid are out of scope for v1.
- **No virtualisation.** Every row is mounted and measured; comfortable to about a hundred rows.
- **No drag between lists**, no drop zones, no multi-select drag.
- **No nested scroller discovery.** Auto-scroll needs the caller's `scrollRef`
  (`useAnimatedRef<Animated.ScrollView>()`); `Screen` is untouched.
