---
"@delacour/react-native-ui": patch
---

Keep a `SearchBar`'s waiting search in step with its text

- With `debounce`, a controlled `value` changed from outside while a search is waiting now replaces it and restarts
  the wait, so `onDebouncedChange` reports the new text rather than the old.
- Changing `debounce` while a search is waiting no longer drops it. It is reported once, after its original wait, and
  the new delay applies from the next change.
- Cancel no longer empties a read-only field (`readOnly` or `editable={false}`). It keeps the text and any waiting
  search, and still blurs, dismisses the keyboard and calls `onCancel`.
- Cancel follows its content's width. A larger `size` or longer custom Cancel content used to be squeezed into the width
  measured when the bar first appeared.
