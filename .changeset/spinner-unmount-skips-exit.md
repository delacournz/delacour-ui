---
"@delacour/react-native-ui": patch
---

Spinner: the exit fade now plays only when `isLoading` hides a mounted spinner. Unmounting the spinner, or anything above it, removes it at once, so a card removed with its spinner no longer leaves the spinner fading over its replacement.
