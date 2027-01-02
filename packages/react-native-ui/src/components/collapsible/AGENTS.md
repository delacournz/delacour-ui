# Collapsible

One section of content, shown and hidden by its own trigger. Compound root plus
`Collapsible.Trigger`, `Collapsible.Title`, `Collapsible.Description`,
`Collapsible.Indicator` and `Collapsible.Content`. It is a single
[Accordion](../accordion/AGENTS.md) item without the group — the same row, the
same measured panel, the same spring — so read that file's **The measured panel**
section first. What follows is only where a standalone disclosure differs.

`import { Collapsible } from "@delacour/react-native-ui/collapsible";`

## Files

| File | What it holds |
| --- | --- |
| `index.ts` | → `@delacour/react-native-ui/collapsible` |
| `collapsible.tsx` | Root — owns the open state, `progress`, the measured height and the spring; the `Object.assign` |
| `collapsible-trigger.tsx` | `Collapsible.Trigger`, and the row it assembles from its children |
| `collapsible-title.tsx` | `Collapsible.Title` |
| `collapsible-description.tsx` | `Collapsible.Description` |
| `collapsible-indicator.tsx` | `Collapsible.Indicator`, the one rotation |
| `collapsible-content.tsx` | `Collapsible.Content` — the measured clip |
| `collapsible.context.tsx` | `CollapsibleContext`, `useCollapsible` and the internal part hook |
| `collapsible.types.ts` | `CollapsibleTextProps`, shared by the title, description and trigger |
| `collapsible.variants.ts` | Pure `tv()` slots, the constants, the toggle and the accessibility resolver — no RN imports |
| `collapsible.render.test.tsx` | Mounted under Jest — trigger role and expanded/disabled state, controlled and uncontrolled `isOpen`, `onOpenChange`, `toggle()` from outside, indicator render function, out-of-root errors |
| `collapsible.variants.test.ts` | `collapsibleTravelTarget`, pinned equal to the accordion's, and the JS-thread `contentHeight.value` sweep |

## Design

- **It looks exactly like a one-item `Accordion`, and a test holds it there.**
  Variants (`default`, `secondary`, `tertiary`, `transparent`), sizes (`sm`,
  `md`, `lg`), the trigger's metrics, the type scale, the glyph step and the
  panel's inset are `Accordion`'s class for class. A collapsible and an accordion
  on one screen are the same control at two scales; if either retunes, the test
  fails until the other follows.
- **Its constants are restated, not imported from `../accordion`.** The registry
  derives an item's dependencies from its imports, so importing even the
  accordion's leaf would make `delacour add collapsible` copy an accordion in
  too. The spring, fade, rotation, variants, sizes and glyph step are written
  again here and must stay equal to the accordion's.
- **The root owns the state and the travel.** With no item layer, what
  `Accordion.Item` owns — `progress`, `contentHeight`, the spring, the
  `isMeasured` state `onMeasured` flips — lives on the root. The race it closes
  (`onLayout` landing either side of React's effects) is the same one, so the
  panel reports its first measurement and never starts the spring itself. A
  caller's `onLayout` is called from the measuring handler, never spread over it.
- **Nothing on the JS thread reads `contentHeight.value`** — the accordion's
  Release-build bug, in the same shape: a JS read can lag the panel's queued
  write, see `COLLAPSIBLE_UNMEASURED`, and leave the panel shut. "Measured" is
  React state and the decision is `collapsibleTravelTarget`; the test sweeps both
  files. See the accordion's AGENTS.md.
- **The disabled fade lands on the root.** Never on the trigger, which is a
  `Pressable` whose `Animated.View` writes `opacity` every frame; the accordion
  fades its item for the same reason, and a collapsible's root is its item.

## Calm motion

- **Under calm motion the spring becomes a 150 ms `withTiming`.** The root asks
  `useCalmMotion()` (reduce motion, or `isMotionCalm`) and
  `resolveCollapsibleTravel` returns `spring` or `timing`. This is a transition,
  not a loop, so it is not held at rest: the section still opens, just without
  the spring's sweep. The 150 ms is `Carousel`'s calm convention
  (`CAROUSEL_CALM_DURATION_MS`), restated as `COLLAPSIBLE_CALM_DURATION_MS`.
- **What a reader sees depends on which half of calm motion is on.** Under the OS
  reduce-motion setting Reanimated finishes any animation at once
  (`ReduceMotion.System`), so the panel snaps, as the spring already did. Under
  `isMotionCalm` alone it runs the 150 ms eased timing, short enough that a UI
  test's idle wait does not pay for a spring's settle.
- **One change covers every part.** The panel's height, its fade and the
  indicator's rotation all read the root's `progress`, so none carries a calm
  branch of its own.

## State

- **`isOpen` / `defaultOpen` / `onOpenChange`, `BottomSheet`'s names.** One
  boolean through `useControllableState`, so it is controlled or uncontrolled
  from one hook and `onOpenChange` hears the trigger and `toggle()` alike.
- **Disabled refuses the tap in both directions.** `toggleCollapsibleOpen`
  returns the current state while disabled, so a disabled section that is open
  stays open. A disabled control is one that cannot be used, not one that undoes
  itself. The trigger is also a disabled `Pressable`; the pure rule is the second
  line, and it is what keeps a caller's own `useCollapsible().toggle()` honest.
- **A refused toggle reports nothing.** The root compares the next state with
  the current and skips `setOpen`, so `onOpenChange` never fires for a change
  that did not happen.
- **`toggle` and the change callback are ref-backed**, so the context keeps its
  identity across a caller passing a fresh arrow. `Accordion`'s trampoline.

## The trigger

- **A `Pressable` with `fade` and `haptic="selection"`**, `Accordion.Trigger`'s
  two defaults for its two reasons. `onPress` is `Omit`ed: the press *is* the
  toggle, and a side effect belongs on `onOpenChange`, which also hears changes
  the trigger never sees.
- **It assembles its own row** — bare strings become one `Collapsible.Title`,
  titles and descriptions stack in a column, anything else stays on the row, and
  the indicator moves to the end or is composed in when absent. Same rule, same
  limitation: an indicator must be a *direct* `Collapsible.Indicator` child, so
  the indicator takes a render function (`({ isOpen }) => …`) rather than asking
  for a wrapper.

## Accessibility

- **`resolveCollapsibleAccessibility` is the one source.** The trigger announces
  `expanded` and `disabled` from it; the panel takes
  `accessibilityElementsHidden` and `importantForAccessibility` from it. Pure, so the matrix is unit-testable.
- **A closed panel is out of the tree, not just clipped.** It stays mounted after
  its first open, and mounted content is content a screen reader reads. A
  disabled but open panel is still on screen and still read.
- **The root is a plain `View` with no role**, the accordion's rule.
- **Reduce motion is Reanimated's default `System` policy.** With it on, the
  spring completes instantly: the panel snaps between its two states. The state
  is carried by whether the panel is there, so that is the right degradation.
