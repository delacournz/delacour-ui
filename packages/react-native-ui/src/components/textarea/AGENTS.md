# Textarea

A multiline text field, sized in rows. One component, no parts: it renders an
[`Input`](../input/AGENTS.md) and adds a height and an optional character count.

`import { Textarea } from "@delacour/react-native-ui/textarea";`

## Files

| File | What it holds |
| --- | --- |
| `index.ts` | → `@delacour/react-native-ui/textarea` |
| `textarea.tsx` | `Textarea` |
| `textarea.variants.ts` | Pure `tv()` slots, the line metrics and the height and count resolvers, no RN imports |
| `textarea.variants.test.ts` | |
| `textarea.render.test.tsx` | Mounted under Jest — multiline field, controlled and uncontrolled value, disabled and read-only, the character count and its spoken label, Field and Input.Group integration |

## Design

- **The box is `Input`'s, and nothing here restates it.** Variants (`primary`,
  `secondary`), sizes (`sm`, `md`, `lg`), the focus ring, the invalid border
  that outranks it, the disabled fade, the `accent-*` caret and placeholder, and
  the `Field` cascade all come from rendering an `Input` with `multiline`. A
  second `tv()` for the same border would be a second thing that can drift, and
  a textarea under a row of single-line fields has to read as the same control
  at a different height — not as a close match.
- **`rows` is a line count, and it becomes points in JavaScript.** A row count
  only turns into a height once the height of a line is a number, so
  `TEXTAREA_LINE_HEIGHTS` holds it per size and `resolveTextareaRowsHeight` adds
  the padding and the border either side. The result is a **style**, never a
  class: a runtime `` `h-[${n}px]` `` is never compiled by Tailwind's static
  scanner and would draw nothing — the rule in
  [Sizing](../../../AGENTS.md#sizing). `size` moves the type and the leading, so
  a small three-row field and a large one are both three rows.
- **Every number the height counts is pinned to the class that draws it.** The
  line height is set by a `leading-*` class in `textareaVariants`' `field` slot,
  and the padding is `Input`'s multiline `py-*`. Both classes are resolved and must
  agree with the number — a
  retune of `Input`'s padding would otherwise mis-size every textarea by a few
  points, silently, with the last line clipped at the bottom edge.
- **A paragraph gets paragraph leading.** `Input` sets `leading-tight` because
  it centres one line in a fixed box; four lines at 1.25× read as a wall. The
  textarea's `leading-5`/`-6`/`-7` replace it through `Input`'s own className
  merge rather than sitting beside it, and a test holds each between 1.2× and
  1.6× the `--text-input-*` size so the type scale can be retuned without this
  going stale.
- **`autoGrow` measures nothing.** It sets `minHeight` at `rows` and
  `maxHeight` at `maxRows`, and between the two React Native's multiline
  `TextInput` sizes itself to its content; past the cap it scrolls. An
  `onContentSizeChange` loop would draw one frame at the old height after every
  new line, which is exactly the jump a growing field exists to avoid. The field
  never shrinks below `rows`, so a message typed and cleared goes back to where
  it started rather than collapsing to one line.
- **A growing field with no `value` is handed its own text back as `defaultValue`.**
  React Native measures an uncontrolled multiline field by its props in some
  states: one that mounts empty never grows on iOS (its issue 54570, fixed on its
  `main` in `dc4582283b` and in no release branch when this was written), and one
  on Android falls back to its floor when the theme changes. The text is the one
  the field already holds, so nothing in it changes. It follows **every** change
  rather than seeding once: a text style or text size change puts the props' text
  back in the field, so stale props would undo what was typed. `ref.clear()` sends
  no change event, so `useTextareaOwnText` wraps it; without that the cleared text
  returned with the next theme change, and the count kept its old number. A changed
  `defaultValue` still replaces the text, as it does in a `TextInput`.
  `onContentSizeChange` is no way round this: iOS sends it after a layout, and the
  missing layout is the bug. A controlled field and a fixed one are handed exactly
  what the caller gave.<!-- registry:omit --> The playground's `components` suite measures it on a
  device; the render suite holds the props.<!-- /registry:omit -->
- **`maxRows` only type-checks with `autoGrow`, and `showCount` only with
  `maxLength`.** Both are unions in `TextareaProps`. A ceiling on a field that
  does not grow is a number nothing reads, and a count with no limit to count
  towards says nothing — a runtime warning would only find either out on a
  device.
- **A bad row count degrades rather than throws.** `resolveTextareaRows` floors
  to whole lines, clamps to at least one, falls back on `NaN` or `Infinity`, and
  lifts a `maxRows` below `rows` up to it — otherwise a growing field would
  shrink as it grew.
- **The count turns destructive at the limit, not past it.** Native `maxLength`
  stops typing at the limit, so "over" is a state someone typing never sees;
  the count has to change at the moment the keyboard stops working. It renders
  `Text.Caption` and passes its colour through the preset's `color` prop, so the
  `count` slot carries no colour class to fight it. It uses `tabular-nums` so it
  does not jitter as it counts, and announces as "12 of 280 characters" rather
  than as a fraction.
- **The count is announced at thresholds, never as a live region.** A live region on the count made
  TalkBack read it on every keystroke over the typing echo, and VoiceOver, which has no live
  regions, said nothing even at the limit. `resolveTextareaThresholdAnnouncement` speaks only on
  *entering* a band: the last tenth of `maxLength` (capped at 20 characters, at least 1) says "N
  characters remaining" politely; the limit says "Character limit reached" assertively, because typing
  has just silently stopped. Staying inside a band is silent and leaving it re-arms it, so deleting
  back out and typing in again is heard again. The first render never speaks. It goes through
  `useAnnounce` (the count has no live region, so Android is not doubled) and only with `showCount`;
  `announce={false}` silences it. The count stays readable on focus either way.
  <!-- registry:omit -->Pinned in `textarea.variants.test.ts` and the render suite.<!-- /registry:omit -->
- **The spoken strings are the `labels` prop, not literals**: `count` (the count's spoken name),
  `remaining` (the warning-band announcement) and `limitReached` (the limit announcement) come from
  `lib/labels` through `useLabels("textarea", labels)`. Precedence is the root's `labels` ←
  `DelacourProvider` `labels` ← English. `resolveTextareaCount` and
  `resolveTextareaThresholdAnnouncement` take `labels` as a defaulted trailing argument and stay pure.
  The visible `12/280` is digits and is not a label.
- **The count works controlled and uncontrolled.** A `value` is read directly;
  without one, the last text the field reported is, seeded from `defaultValue`
  so the first frame is already right.
- **There is always a wrapping `View`.** `className` reaches the field, as it
  does on `Input`, and `containerClassName` reaches the wrapper that holds the
  field and its count. The wrapper is there whether or not the count is, so
  flipping `showCount` never remounts the field and drops focus.
- **`multiline` and `numberOfLines` are withheld.** It is always multiline, and
  `rows` is its height; `numberOfLines` would be a second answer to the same
  question, and on Android the one that wins.
- **A `Field` names and describes it through `Input`.** `Textarea` renders an `Input`, which makes the one `useFieldControlAccessibility` call; the count's own live region is separate and stays polite. Nothing extra is wired here.
- **There is no `label`, `description` or `errorMessage` prop.** A textarea goes
  in a [`Field`](../field/AGENTS.md) the way an `Input` does — the reason
  `Input` ships no label part holds here too. `apps/playground`'s
  `/textarea` gallery ends with a composed form showing the trade at a call site.
- **Inside `Input.Group` it is the group's field.** It reads the group context
  like an `Input`: the group owns the box, the size and the state axes, and
  `resolveTextareaHeightStyle({ isGrouped: true })` counts only the lines,
  because the group draws the padding and border around every section at once.
  The wrapper takes the row's width (`flex-1`); the field, one level down in the
  wrapper's column, is `flex-none`. `Input`'s grouped `flex-1` there was a zero
  height basis: under a parent with a definite height `autoGrow` never left its
  floor, though in a scroll view it grew.<!-- registry:omit --> The playground's `components` suite
  measures it on a device.<!-- /registry:omit -->
  `Input.Group.Block` stacks a toolbar or a footer in the same box — a message
  composer is one border and one focus ring. **Not for `Button.Group`**: a
  joined paragraph is not a control this library draws.

- **Takes `Input`'s `etched` variant** — the box is `Input`'s, so the third `INPUT_VARIANTS` value
  reaches the textarea unchanged.
