---
"@delacour/react-native-ui": patch
---

Grow a `Textarea` that has no `value`

`autoGrow` did nothing on iOS unless the field was controlled, because React Native measured it by its props instead of
by what was typed. It now grows either way. On both platforms such a field also keeps its text and its height when the
theme or the text colour changes, and its character count goes back to zero on `ref.clear()`.
