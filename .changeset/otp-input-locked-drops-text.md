---
"@delacour/react-native-ui": patch
---

A disabled or read-only `OtpInput` ignores text that reaches its change handler anyway, such as a paste or an autofill, rather than relying on `editable={false}` alone.
