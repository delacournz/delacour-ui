---
"@delacour/react-native-bottom-sheet": patch
---

Fix a bottom sheet that kept its old height, or closed itself, when its content grew while it was opening

- A sheet whose snap points move during an animation now goes on to the new height once the animation ends. Before, it
  stayed at the old height and cut its content off.
- Content that more than doubled during the opening no longer makes the sheet report itself closed, call `onClose` and
  unmount.
