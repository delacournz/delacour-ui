---
"@delacour/react-native-ui": patch
---

Block touches under a clear scrim on Android

A tap outside a `Popover` closed it and also pressed a row behind it. `Dialog`, `Drawer` and `Popover` with a clear
`scrimClassName` did the same. All of them now take the tap and pass nothing on.
