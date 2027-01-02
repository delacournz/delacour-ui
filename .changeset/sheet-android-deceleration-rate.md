---
"@delacour/react-native-bottom-sheet": patch
---

Fix a crash on Android when a sheet's scrollable mounted

The scroll lock animated `decelerationRate` with the string `"normal"`, which Android cannot cast from an
animated prop. It is now always a number.
