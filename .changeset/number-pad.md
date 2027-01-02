---
"@delacour/react-native-ui": minor
---

Add `NumberPad`: digits on the screen, for a dialler, a PIN entry or an amount

Two layouts, `phone` with letters and `+` on a held `0`, and `numeric` with a backspace. Rows, keys, a backspace
that repeats and then clears, action keys and a value display compose into any other arrangement. Keys keep
their press when the finger rolls off, can type as it lands with `fireOn="pressIn"`, and a connected keyboard
types into the pad. `isMasked` keeps a PIN out of what is drawn and what a screen reader says.
