---
"@delacour/react-native-ui": patch
---

Stop `OtpInput` drawing the typed code a second time on Android

The hidden field's text was drawn in black over the first cell, with `isMasked` on too.
