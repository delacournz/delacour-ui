---
"@delacour/react-native-bottom-sheet": patch
---

Block touches under a clear `BottomSheet.Overlay` on Android

With no colour on the overlay (`bg-transparent`), or `opacity={0}`, a tap beside the sheet also pressed a Gesture Handler row behind
it. The overlay now blocks in any colour and at any opacity, with `pressBehavior="none"` too. `enableTouchThrough` still lets touches
through.
