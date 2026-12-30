---
"@delacour/react-native-ui": patch
---

Keep a `SearchBar`'s waiting search in step with its text

- With `debounce`, a controlled `value` changed from outside while a search is waiting now replaces it and restarts
  the wait, so `onDebouncedChange` no longer reports text that has already been reset or rewritten.
