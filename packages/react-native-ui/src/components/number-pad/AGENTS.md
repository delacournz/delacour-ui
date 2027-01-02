# NumberPad

A pad of digits on the screen: a dialler, a PIN entry, an amount. Root plus
`NumberPad.Keys`, `.Row`, `.Key`, `.Backspace`, `.Action`, `.Spacer` and
`.Value`, and `useNumberPad()`.

`import { NumberPad } from "@delacour/react-native-ui/number-pad";`

For a quantity with bounds and steps use `NumberInput`; for a code the system
keyboard types, with autofill, use `OtpInput`.

## Files

| File | What it holds |
| --- | --- |
| `index.ts` | → `@delacour/react-native-ui/number-pad` |
| `number-pad.tsx` | Root: the value, the edits, the announcement, keyboard focus + the `Object.assign` compound surface |
| `number-pad-keys.tsx` | `NumberPad.Keys`: a layout's twelve places |
| `number-pad-row.tsx` | `NumberPad.Row` |
| `number-pad-key.tsx` | `NumberPad.Key` |
| `number-pad-backspace.tsx` | `NumberPad.Backspace`, with its own hold gesture |
| `number-pad-action.tsx` | `NumberPad.Action` |
| `number-pad-spacer.tsx` | `NumberPad.Spacer` |
| `number-pad-value.tsx` | `NumberPad.Value` |
| `number-pad-hardware-field.tsx` | The hidden `TextInput` a hardware keyboard types into. Not a part |
| `number-pad.context.tsx` | `NumberPadProvider`, `useNumberPad()`, `useNumberPadContext()`, `useNumberPadPart()`, `useNumberPadValue()` |
| `number-pad.editing.ts` | Pure: append, swap, delete, the hold's schedule, the keyboard diff, speech. No RN imports |
| `number-pad.editing.test.ts` | |
| `number-pad.variants.ts` | The slotted `tv()`, the two layouts as data, the constants. No RN imports |
| `number-pad.variants.test.ts` | |
| `number-pad.render.test.tsx` | Mounted under Jest: names, typing, refusal, alternates, backspace, actions, the hardware field, masking, announcements |
| `use-key-repeat.ts` | The backspace's timer. Its schedule is in `.editing.ts` |
| `use-key-repeat.render.test.tsx` | |

## Design

- **The value is a string, never a number.** `007` and `+64` are both things
  people type. Every edit is at the end; there is no caret.
- **Layouts are data.** `NUMBER_PAD_ROWS` holds `phone` and `numeric` as twelve
  places each, and `NumberPad.Keys` draws them. Any other arrangement is rows of
  parts, which find the pad through context, so a key wrapped in a caller's own
  component works. Nothing reads `React.Children`.
- **Sizes**: `sm`, `md` (default), `lg` — 56, 64 and 76pt, from
  `--spacing-number-pad-*`, with the digit from `--text-number-pad-*`. The floor
  is 44pt. **Shapes**: `circle` (default) keeps a key's own width, `fill` shares
  the row. **Variants**: `secondary` (default), `outline`, `ghost`; an action
  adds `primary` and `destructive`. **Materials**: `flat`, `etched`, on the fills
  `Button` etches.
- **A key keeps its press when the finger rolls off**, up to
  `NUMBER_PAD_RETENTION_DISTANCE` (80pt): fast typing lands on the edge of a key
  more often than its middle. Dragged further than that, it types nothing. This
  is `Pressable`'s `pressRetention="retain"`.
- **`fireOn` is `release` by default and `pressIn` for a dialler.** `pressIn`
  cannot be backed out of and types at the start of a scroll, so it is a choice
  for a pad outside a scrollable. `NumberPad.Action` ignores it: placing a call
  has to be something a person can back out of.
- **On press-in, an alternate replaces.** The `0` is already in the value when
  the hold lands, so `+` swaps it, and only if this touch typed it: a `0` refused
  by `maxLength` or by a controlled parent leaves an older one at the end, which is
  not the hold's to take. A value unchanged since before the press is a refusal.
  On release nothing has been typed yet and the alternate is added.
  `onKeyPress` reports both keys on press-in, `0` then `+`, because both
  happened; a pad that sends tones leaves the alternate off.
- **`onKeyPress` fires even when the value is full.** A tone is owed for every
  press, and a full value is no reason for silence.
- **The next key reads what the last one wrote, not what was last rendered.**
  Two thumbs outrun a render. Edits are numbered, and the render that carries the
  newest one puts the ref back to the rendered value, so a controlled parent that
  refuses an edit wins without an older render dropping a digit typed since.
- **The settings and the value are two contexts.** A key reads only the
  settings, so a digit re-renders the value, the backspace and nothing else.
- **Backspace is not built on `Pressable`.** A tap reports neither a press-in nor
  a long hold. It is a `LongPress` with no minimum duration, like a `NumberInput`
  stepper: the press deletes one, 400ms later it repeats every 90ms, and at
  about 1.3 seconds it clears. The press and the clear are felt; the repeats are
  not. Empty, it is disabled rather than hidden, so the grid never moves.
- **Backspace wires its own screen reader activation**, as `Pressable` does and for
  its reasons: `onAccessibilityTap` on iOS, a listed `activate` on Android only.
- **A hardware keyboard types through a hidden `TextInput`.** React Native gives
  a view no key events. The field is a point across and transparent, out of reach
  of touch and of a screen reader, and `showSoftInputOnFocus={false}` keeps the
  on-screen keyboard down. It mirrors the value with its caret pinned to the end,
  and `resolveHardwareEdit` reads each change back as keys. Only characters the
  pad has a key for are taken: keys register theirs on mount.
- **The pad takes keyboard focus when nobody or another pad has it**, on mount and
  when it is pressed, so a "confirm PIN" screen pushed over a "create PIN" one
  hears the keyboard at once. Every press counts: a digit, Backspace, an action,
  and a custom part's `pressKey`, `deleteLast` or `clear`. An action takes it before
  its own `onPress`, so a handler that focuses a field wins. Popping back returns it on the next press, not
  before. One that mounted disabled takes it when it is first enabled. Enabled
  again, a pad takes it only when nothing has it: it may be behind the pad in use.
  It never takes it from a field someone is typing in. `hardwareKeyboard="off"`
  draws no field at all.
- **The hardware field stays editable while the pad is disabled**, and the pad
  drops what is typed. Android runs a focus command before the update that would
  make the field editable, so a PIN pad disabled during a check never heard the
  keyboard again.
- **A masked value is never drawn, spoken or passed to `format`.** It is marks on
  screen and a count to a screen reader.
- **Always left to right.** A row sets `direction: "ltr"`: 1 is top left in a
  right-to-left language too.
- **Digits and letters are the regular weight.** Android draws a medium weight as
  regular unless the app ships that face, so a medium sub-label would differ by
  platform. The font padding Android adds is off, or a digit sits low in its key.
- **Text stops growing at 1.2×** (`NUMBER_PAD_MAX_FONT_SCALE`). The digits start
  at 24pt, and past that a digit over its letters would leave the smallest key.
- **A pad's `testID` names its keys**: `pin` gives `pin-5` and `pin-backspace`.

## Accessibility

- Each key is a button named by its digit and its letters, spelled apart: "2, A B C".
  Symbols are named: "star", "hash", "plus", "point".
- A key with an alternate has a named action, "Type plus". It always adds, since
  a screen reader never typed the `0` first.
- Backspace is "Delete", with a second action, "Clear".
- The value is announced politely after each edit made here, spelled apart, or
  counted when masked. What a parent refused is not announced, and neither is a
  value the app sets itself. `announce={false}` turns it off.
- `NumberPad.Value` is not a live region; it would say the same thing twice.
- Every string is in `labels.numberPad`.
