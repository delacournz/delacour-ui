---
"@delacour/react-native-ui": patch
---

A disabled `OtpInput` no longer takes typing. It passed `readOnly={false}` beside `editable={false}`, and React Native lets `readOnly` win, so the field stayed editable. It now sets `readOnly` when disabled as well.
