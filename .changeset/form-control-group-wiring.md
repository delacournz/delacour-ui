---
"@delacour/react-native-ui": patch
---

Fix Radio, Checkbox and ToggleButton wiring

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
