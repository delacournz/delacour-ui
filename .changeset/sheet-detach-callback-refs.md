---
"@delacour/react-native-bottom-sheet": patch
---

Call a callback ref with `null` on unmount even when another ref on the same view returns a cleanup function

The sheet's parts join your ref with their own. Once any of them returned a cleanup, a plain callback ref beside it was
never told that the view had gone.
