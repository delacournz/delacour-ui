# Calendar

An always-visible month grid for picking one day, several days or a range. Compound root plus
`Calendar.Header`, `Calendar.Nav`, `Calendar.Caption`, `Calendar.Weekdays`, `Calendar.Grid`,
`Calendar.Day` and `Calendar.Picker`. Used inline on a screen, and as the body of the date pickers'
sheets.

`import { Calendar } from "@delacour/react-native-ui/calendar";`

## Files

| File | What it holds |
| --- | --- |
| `index.ts` | → `@delacour/react-native-ui/calendar`; also re-exports every date helper and type |
| `calendar.tsx` | Root: selection and month state, bounds, the context value, the `Object.assign` surface |
| `calendar-header.tsx` | `Calendar.Header` — prev arrow, caption, next arrow by default |
| `calendar-nav.tsx` | `Calendar.Nav` — a ghost `Button` that disables itself at a bound |
| `calendar-caption.tsx` | `Calendar.Caption` — label, or the button that cycles days → months → years. `initialView` picks the view the calendar opens on (picker caption only) |
| `calendar-weekdays.tsx` | `Calendar.Weekdays` — short names shown, full names spoken |
| `calendar-grid.tsx` | `Calendar.Grid` — six weeks, the paging pan and slide, hosts the picker |
| `calendar-day.tsx` | `Calendar.Day` — one cell: band, circle, number or custom content |
| `calendar-picker.tsx` | `Calendar.Picker` — the months and years jump views; `useYearListGesture` |
| `calendar.context.tsx` | `CalendarContext`, `useCalendar()`, `useCalendarContext()`, `useCalendarPart()` |
| `calendar.types.ts` | `CalendarSelection` (the mode union), `CalendarProps`, `CalendarCaptionLayout` |
| `calendar.date.ts` | **Shared leaf.** `CalendarDate` maths, matchers, grid, selection rules, `Intl` formatters. No React Native |
| `calendar.date.test.ts` | |
| `calendar.variants.ts` | Slotted `tv()`, the day-state, range-role, bounds, axes and page-direction resolvers |
| `calendar.variants.test.ts` | |
| `calendar.render.test.tsx` | Mounted under Jest — single/multiple/range selection, disabled matchers and bounds, month paging (arrows, caption actions, controlled month), part errors outside a root; clock fixed with fake timers |

## The date leaf

- **A day is `{ year, month, day }` and nothing else.** No `Date`, no time zone, no UTC
  round-trip — a `Date` built at midnight in Auckland is the previous day in UTC, and that is the
  bug every calendar built on `Date` ships once. `toDate`/`fromDate` cross over by **local**
  fields, at the edge only.
- **`weekdayOf` is Sakamoto's method**, not `new Date().getDay()`, so the leaf never touches the
  device clock or zone. A test checks it against the platform for every day of a leap year.
- **`calendar.date.ts` is the only module another folder may import from here.** `date-picker`
  and `date-time-picker` reach `../calendar/calendar.date` — never `../calendar`, which would pull
  the whole compound in (package rule 3).
- **`resolveWeekStart` prefers `Intl.Locale#getWeekInfo`/`weekInfo`** and falls back to a region
  table, because Hermes support for either is not guaranteed. Unknown is Monday (ISO 8601).
- **Formatters never throw.** An unknown locale falls back to `en`; a formatter that throws inside
  render takes the screen down for a typo.
- **`parseDate` is strict** — `YYYY-MM-DD` and a real day, or `null`. A lenient parser turns
  `2026-02-31` into 3 March, which is a different booking.

## Selection

- **`mode` is the discriminant** of `CalendarSelection`, so `selected` and `onSelect` are typed for
  the mode named. Internally one `CalendarSelectionState` union flows through
  `useControllableState`, and `emitSelection` narrows back to the caller's shape.
- **Single:** a tap on the selected day clears it. **Multiple:** toggles; always sorted, deduped.
- **Range** (`applyRangeTap`): empty → start; start + any day → complete, in either direction,
  with the earlier day as `start` (`normaliseRange`); complete + tap → a new start. Backwards
  completes rather than moving the start, because tapping check-out first is as common as
  check-in first and a tap that silently discards the first one reads as a bug. A range that would contain a disabled day
  (`rangeContainsDisabled`) restarts at the tapped day instead of completing — a stay that spans a
  closed night is not bookable, and silently accepting it is worse than making the user tap again.
- **Disabled vs read-only.** `isDisabled` makes everything inert and fades the root. `isReadOnly`
  ignores day taps and leaves paging working — looking at another month changes nothing.

## Opening view

- **`initialView` seeds the view once, on mount**, like `defaultMonth`. `years` is for a date of
  birth: a year opens its months, a month its days, so a date decades back is three taps rather
  than dozens of swipes. A `label` caption ignores it and opens on the days, because a jump view
  with no caption button has no way back to them.
- **The year list opens on the visible year by measuring it against the grid.** A `Pressable`'s own
  `onLayout` always reports `y: 0` (see `Pressable`), which left the list at its first year.

## Layout

- **Always six weeks** (`CALENDAR_WEEKS`). A month that fits in four or five rows still draws six,
  so height and column positions never shift while paging. An outside day with
  `showOutsideDays={false}` is an empty cell of the same height, never a missing one.
- **The whole cell is the target**, not the circle. A column on a phone is wider than the circle
  is tall, and the gap belongs to whichever day it sits beside.
- **An arrow's slop is sized from the theme and never reaches the caption.** `icon-sm` draws at
  `--spacing-button-sm`, read live, so a denser style's 32pt arrow still reaches 44 up and down.
  `resolveCalendarNavHitSlop` holds only the caption-facing side to half the header's `gap-1`
  (2pt): the caption is a pressable of its own, and slop overlapping it would hand a press meant
  for the month picker to whichever sits later in the tree. The outer side grows fully, so a
  default 36pt arrow is 42 wide and a dense 32pt one 40. The side flips with RTL.
- **A day cell grows no slop.** Rows touch with no gap and columns share the width, so any slop
  would overlap a neighbour and hand it the press. Under a denser style a cell is as short as
  `--spacing-input-sm|md|lg`; to reach 44, raise the token, not the slop.
- **The cell is on the input scale** (`h-input-*`, `size-input-*`, `text-input-*`): sm 36, md 44,
  lg 52. `md` and `lg` meet 44pt.
- **The jump view sits over the grid** (`absolute inset-0`) while the weeks are hidden with
  `opacity-0`, not unmounted, so opening it never changes the calendar's height. The weekday row
  hides the same way.

## Drawing

- **A day is three layers:** the band (`bandTrack`, absolute, edge to edge, behind), `dayBase`
  (the circle) and the label. The band spans the full cell so adjacent days join into one strip.
- **An end's band runs under the whole circle, capped at the circle's radius.** `bandTrack` clips
  to the cell and centres `bandAnchor`, a box `w-input-*` wide — the width `size-input-*` gives the
  circle. The band hangs off the anchor: start from its left edge (`rounded-l-full`) out past the
  cell's right, end the mirror, middle past both edges and square; the clip trims each to the
  cell. Three earlier versions failed: a band rounded across the whole end cell showed a crescent
  beside the circle; one stopped at the cell's centre put half a translucent `secondary` circle
  over band and half over the page — a two-tone circle; and one sized by `basis-input-*` did not
  follow the house style's runtime retune of the input scale, so at `lg` the cap slid ~6pt off
  the circle. A lone `only` day draws no band. At a week's edge the strip simply stops and
  resumes on the next row.
- **Today is a ring (`border-ring`) and `text-primary`, never a fill**, so it cannot be mistaken
  for a selection.
- **Variant:** `primary` fills `bg-primary`, band `bg-primary/15`; `secondary` fills
  `bg-primary/25` under `text-foreground`, band `bg-primary/10`. The primary band is a tint of the selection colour, not
  `bg-accent`: light `--accent` is 0.97 on a 0.985 page, so the band all but vanished in light
  while reading fine in dark. A tint of `primary` reads in both themes and joins the end caps
  as one shape. `secondary` is tinted from `primary` for the same reason — `bg-secondary`
  and `bg-muted` are 0.97 on the same 0.985 page, and the recorded preview showed a soft
  selection with no visible circle at all. `isInvalid` overrides both with `bg-destructive` / `bg-destructive-soft`.
- **Colour is on the text slots only** (rule 1): `dayLabel`, `weekdayLabel`, `captionText`,
  `pickerItemLabel`. A test holds every `View` slot to carrying no `text-*` colour.
- **Custom day content** gets `labelClassName` in its render props, so a price under the number
  takes the selected colour with it rather than reimplementing the tone table.

## Paging

- **A Gesture Handler `usePanGesture` on `Calendar.Grid`**, `activeOffsetX` ±12 and `failOffsetY` ±12: it
  claims a sideways drag and gives up a vertical one, so the calendar lives inside a `ScrollView`
  or a sheet without stealing its scroll.
- **In a bottom sheet the year list blocks the sheet's content pan** (`yearListBlocksGesture`,
  `useYearListGesture`). The content pan claims a drag after six points, before a `ScrollView`
  starts to scroll, so a slow drag on the years moved the sheet and the list stayed still. Given a
  gesture, the list's native scroll — declared simultaneous with that gesture, as the engine's own
  scrollables declare theirs (`useNativeGesture({ simultaneousWith })`) — runs beside a plain `usePanGesture` that blocks it (`block`), and every drag on the years
  scrolls them; the handle and header still move the sheet. A drag down at the top of the list does
  not pull the sheet down — that is the trade. Both halves are needed, and each was seen failing
  alone on an iOS simulator: the blocker without the simultaneous declaration left the scroll view
  waiting on the blocked pan, so neither the list nor the sheet moved; the simultaneous declaration
  without the blocker moved both. A native gesture that blocks the content pan itself (`blocksExternalGesture` on the native handler) fails too (its
  recognizer only mirrors the scroll view's pan, so the sheet still moved), and so does adding
  `shouldActivateOnStart(true)` (the sheet stopped and so did the list). The engine's `BottomSheet.ScrollView`
  is a body scrollable that writes the sheet's content height, so nesting one here would break the
  sheet's sizing. The calendar imports no sheet: it takes the gesture as a prop, and `DatePicker` passes
  its sheet's (`DateTimePicker` turns its sheet's content pan off, so it passes none).
  Without one the list is a plain `ScrollView`.
- **`resolvePageDirection` is pure and tested.** A quarter of the width, or a release faster than
  500 pt/s, pages; a flick against the drag settles back; it never pages past a bound or on an
  unmeasured grid.
- **Slide out, swap, slide in.** The old month slides off, the month changes on the JS thread, and
  the new one slides in from the opposite side — the same entrance the arrows give. The grid
  clips (`overflow-hidden`) so the swap frame is never seen.
- **A caller's `onLayout` on `Calendar.Grid` is called from the measuring handler**, never spread over
  it: without a width the new month does not slide in.
- **Calm motion skips both slides.** The page change is behaviour and always happens.
- **A drag toward a bound resists** (20% travel) and settles back with a `light` haptic — the edge
  is felt rather than the month silently refusing to turn.
- **Tapping an outside day** (with `selectOutsideDays`) selects it and pages to its month.

## Accessibility

- Each day is a button labelled with the full date (`formatDate(…, { style: "full" })`) plus
  "Today" / "Range start" / "Range end" (`resolveDayAccessibilityLabel`), with `selected` and
  `disabled` state. The state words are in the label, not a hint, so they read with hints off.
- **A read-only day is not `disabled`** (`isUnavailable`): `select` ignores its tap and it skips
  the fade and haptic, but a review screen's days never all read "dimmed".
- The grid is `role="grid"`, but it is not `accessible` and RN gives `grid` no iOS trait, so
  VoiceOver never reads a label on it. **The enclosing `Field.Label` is read on the caption**
  instead (`resolveCaptionLabel`): "Date of birth, October 2026".
- **The spoken strings are the `labels` prop, not literals**: the arrows' names (month, or year in
  the months view), the caption's page actions, hints and years span, and a day's state words come
  from `lib/labels` through `useLabels("calendar", labels)`. Precedence is defaults ←
  `DelacourProvider` `labels` ← the root's prop; a `Calendar.Nav` `label` and a caption
  `accessibilityHint` still win. The resolved set rides `CalendarContextValue.labels`.
  `resolveCaptionLabel`, `resolveDayAccessibilityLabel` and `formatDateRange` take the keys they
  need as a trailing argument defaulted to English, so `DatePicker`'s call keeps compiling.
- **Paging for screen readers lives on the caption**, as increment/decrement actions. An
  adjustable grid would fold its child buttons into itself on both platforms and make the days
  unreachable.
- A month change is announced with `AccessibilityInfo.announceForAccessibility` — on change only,
  never on mount, because the caption already says it.
- Today is re-read on `AppState` → `active`, so a calendar left open overnight marks the right day.

- **Parts derive their `testID` from the root's** (`resolvePartTestID`): `testID="booking"`
  names the days `booking-day-2026-10-05`, the arrows `booking-prev`/`booking-next`, the caption
  `booking-caption`, the jump-view items `booking-month-10`/`booking-year-2026` and the year list
  `booking-years`. The default anatomy renders forty-odd parts no caller writes, and an end-to-end test or a recorded preview
  flow has to reach one particular day all the same. No root `testID`, no part ids.

## Field

`resolveCalendarAxes` is the nearest-wins chain: the calendar's own `isDisabled` / `isInvalid` /
`isReadOnly` / `size` / `variant`, else the `Field`'s. The caption reads the field's label. It does
not `registerPress` — there is no single focus target for a row tap to reach.

## Not here

Non-Gregorian calendars, side-by-side months, week numbers, drag-to-select ranges, time. The
anchored presentation belongs to `DatePicker`.
