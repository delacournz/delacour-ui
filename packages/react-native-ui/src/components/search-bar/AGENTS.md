# SearchBar

The query field at the top of a list or screen — a search glyph, a clear button, an
optional Cancel action and debounced change reporting, over `Input.Group`. Root plus
`SearchBar.Cancel`.

`import { SearchBar } from "@delacour/react-native-ui/search-bar";`

## Files

| File | What it holds |
| --- | --- |
| `index.ts` | → `@delacour/react-native-ui/search-bar` |
| `search-bar.tsx` | Root + the `Object.assign` surface; the debounce, focus, clear and cancel wiring |
| `search-bar-cancel.tsx` | `SearchBar.Cancel`, the default ghost `Button` |
| `search-bar-cancel-reveal.tsx` | Internal: measures Cancel and animates its width in and out |
| `search-bar-clear.tsx` | Internal: the clear button in the box's trailing slot |
| `search-bar-tokens.tsx` | Internal: the horizontal row of token chips |
| `search-bar.context.tsx` | `SearchBarProvider`, `useSearchBar()`, `useSearchBarContext()`, `useSearchBarPart()` |
| `search-bar.responder.ts` | `claimSearchBarTouch` — why clear and the chips keep the keyboard |
| `search-bar.types.ts` | `SearchBarToken`, `SearchBarHandle` |
| `search-bar.variants.ts` | Pure `tv()` slots, size maps and the resolvers — no RN imports |
| `search-bar.variants.test.ts` | |
| `search-bar.debounce.ts` | `createDebouncer`, a debounce state machine with the clock injected |
| `search-bar.debounce.test.ts` | |
| `search-bar.render.test.tsx` | Mounted under Jest — search role and name, typing, debounce, clear, Cancel modes, disabled, tokens, handle, parts outside the root |

## Design

- **The box is `Input.Group`'s, and nothing here redraws it.** Border, fill, height,
  padding and focus ring all come from `inputVariants`' `root` slot; the `field` slot adds
  only the shape's corner. A second border or height would be a second definition of one
  box — exactly the drift [`Input`](../input/AGENTS.md) forbids — so a test asserts the
  slot carries no `border`, `bg-*`, `h-*` or padding.
- **Sizes and variants are `Input`'s tuples, not copies.** `SEARCH_BAR_SIZES` *is*
  `INPUT_SIZES`, so a search bar beside a plain field is the same height and a size added to
  `Input` arrives here with no edit. The default variant is `secondary`, the filled box
  with no heavy border, because a search bar is chrome at the top of a list rather than a
  form field waiting for an answer.
- **`pill` is a capsule; `rounded` adds nothing.** `resolveSearchBarCorner` returns
  `rounded-full` or an empty string, so `rounded` keeps the exact ramp a lone field draws —
  `rounded-md` at `sm`, `rounded-lg` above — rather than a restated copy of it.
- **The debouncer is a pure state machine with its clock injected.** `createDebouncer`
  takes `schedule` and `cancelSchedule`, so every rule — last value once, reset on change,
  `flush`, `cancel`, synchronous at `0`, `fireNow`, `sync` — is tested exactly with a fake clock and
  no real timer. The component keeps one for its whole life and reads the latest
  `onDebouncedChange` and `debounce` through refs: it is a dispatcher, not a query, so the
  stale-function hazard React Compiler creates for a memoised query does not apply.
- **A new `debounce` applies from the next change.** A search already waiting keeps the wait it
  started with, `0` included, and is reported once. A debouncer per `debounce` value would lose
  it: the old one is cancelled and the new one has nothing pending.
- **Three paths skip the wait.** The search key flushes whatever is pending; clear and
  Cancel fire `""` at once. A results list that lagged 300 ms behind an emptied field would
  show a query nobody is searching for any more.
- **A waiting search follows the field.** When a controlled `value` changes to something other
  than the pending text — a reset, or a caller that rewrites input — `debouncer.sync` replaces
  the pending search with the new text and restarts the wait. Replacing rather than cancelling is
  what lets a caller that upper-cases still get its search. An echo of the typed text does
  nothing, and neither does an outside change while nothing is waiting. The rule follows
  *changes*: a caller that refuses a keystroke, or rewrites it back to the `value` it already
  holds (trimming a trailing space), changes nothing, so the typed text is still reported.
- **Clear keeps focus; Cancel ends the search.** Clearing is the start of the next query,
  so focus and the keyboard stay — and the field is refocused explicitly, because a bar in a
  scroll view whose taps dismiss the keyboard would otherwise lose it. Cancel empties the
  text, blurs the field and calls `Keyboard.dismiss()`; an already-empty field only drops a
  pending debounce, since it has nothing to report. A read-only field (`readOnly` or
  `editable={false}`) keeps its text and its pending debounce, as it shows no clear button either;
  Cancel then only blurs, dismisses the keyboard and calls `onCancel`. The handle's `clear()` still
  empties it, because that is the caller's explicit request.
- **The trailing slot holds one thing, and `resolveSearchBarSuffix` decides which.** A
  spinner outranks clear while `isLoading` — a second control beside an unanswered query is
  a second thing to tap. Clear needs text and an editable field. Focus is not consulted: a
  filled bar whose keyboard was dismissed can still be cleared in one tap.
- **Cancel's `focus` mode follows focus alone, not the text.** A bar that keeps its query
  after the keyboard goes is a filter in place; a Cancel left beside it would offer to throw
  the filter away. `always` and `never` mean what they say, and a disabled bar shows none.
- **Cancel is measured at its natural width, whatever the clip is doing.** Inside a clip that
  starts at zero a label wraps to nothing and reports the wrong size, so between the clip and
  Cancel sits a track (`cancelTrack`) wider than any label. Cancel's `onLayout` then always
  reports its own width, and the clip animates `0 → width`. Nothing pins that width and nothing
  is keyed on it: a larger `size`, a new `cancelLabel` or longer custom content is measured where
  it stands, without remounting Cancel. The gap to the field is padding *inside* the measured
  width, so it collapses with Cancel rather than leaving eight points beside a hidden button.
- **Calm motion snaps the width and keeps the fade.** Under reduce motion or an E2E
  build's `isMotionCalm`, the field does not slide narrower; Cancel fades in place. A
  hidden Cancel is out of the accessibility tree (`accessibilityElementsHidden`,
  `no-hide-descendants`) and takes no touches.
- **Only Cancel plays a haptic.** `selection` on Cancel, because it ends something; none on
  clear, which is pressed often, and none on typing.
- **Tokens are data, not a part.** `tokens` is a list the caller already holds — the active
  filters — so passing it is shorter than composing a chip per entry, and it leaves one
  composition model rather than two. Each is a static `Chip` with a remove control, which
  stays its own accessible element labelled `Remove {label}`.
- **Clear clears text, never tokens.** Tokens go one at a time, through their own remove
  control or Backspace on an empty field (`resolveTokenBackspace`) — the recipient-field
  move. Wiping every filter on a clear would punish the most common tap in the bar.
- **The token row is capped at 60% of the box and scrolls.** A long filter list would
  otherwise squeeze the text to nothing.
- **Clear and the token row claim the touch, or the keyboard drops.** `Pressable` is a
  Gesture Handler tap, which React Native's responder system never sees, so a `ScrollView`
  with `keyboardShouldPersistTaps="handled"` — every `Screen.ScrollArea`, and the token row
  itself — finds the tap unclaimed, becomes the responder and blurs the field on release.
  On a simulator that blurred the field on every clear and every chip removal, *after*
  `clear` had refocused it. The view around clear and around the chips answers
  `onStartShouldSetResponder` with `claimSearchBarTouch` (`search-bar.responder.ts`); the
  tap still reaches the gesture, which runs natively. Cancel does not claim it — blurring
  is its job.
- **The field announces itself as a search.** `accessibilityRole="search"`, named by the
  enclosing `Field.Label` when there is one ("Directory, required" when the Field is
  required) and by the placeholder when not; `Field`'s error and description become the hint
  ("Invalid: …"). `SearchBar` calls `useFieldControlAccessibility` once (with the placeholder
  as `fallbackLabel`, claiming the label) and hands `Input` only the resolved name; `Input`
  adds the hint, so it is not passed down twice. Clear, Cancel and chips get no hint;
  `accessibilityState.busy` while loading. `returnKeyType` and `enterKeyHint` default to
  search, capitalisation and autocorrect off — all set before the caller's
  props, so each can be overridden. **`inputMode` is deliberately not `search`:** on iOS it
  selects the web-search keyboard, whose return key reads "go" whatever `returnKeyType`
  says — seen on a simulator, and fixed by leaving the keyboard type alone.
- **`testID` names the field, and the bar's own controls suffix it.** `{testID}-clear`,
  `{testID}-cancel`, `{testID}-token-{id}` and `{testID}-token-{id}-remove`, so a flow can
  reach every control from the one id a caller sets.
- **`inputRef` reaches the `TextInput`; `ref` is the handle.** `ref` gives `focus`, `blur`
  and `clear` — the three things a screen asks of a search bar. `inputRef` is for the node
  itself, which is what a sheet needs: spread `useBottomSheetInput()`'s `ref` there and its
  `onFocus`/`onBlur` onto the bar, and the sheet lifts for the keyboard.
- **There is no results panel.** An anchored suggestions surface needs a popover, and the
  library has none yet. The caller renders results in their own list, swapped in on
  `onFocusChange`.
- **Clear reaches the minimum touch target vertically, and only as far sideways as its gap.** The
  glyph is 16–20pt, so its `hitSlop` grows to the app's 44 up and down, where only the box's
  padding sits. Sideways it stops at the row gap beside it: slop past that would swallow taps meant
  to place the caret at the end of the text.
- **Cancel is a `Button`, so it reads its slop from the theme.** `size` follows the field, and
  `Button` sizes its `hitSlop` from the resolved `--spacing-button-*` height, so a denser style's
  36pt Cancel still reaches 44. The field itself is `Input.Group`'s box, whose own slop belongs to
  `Input`, not here.
- **The spoken strings are the `labels` prop, not literals.** `cancel`, `clear`, `placeholder`
  and `removeToken(label)` resolve once at the root, `labels` prop over `DelacourProvider`'s
  `labels` over English, and reach the parts through the context's `labels`. The existing
  `cancelLabel`, `clearAccessibilityLabel` and `placeholder` props still win over their keys.
  No resolver in `search-bar.variants.ts` speaks, so none takes labels.
