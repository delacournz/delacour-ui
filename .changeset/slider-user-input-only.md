---
"@delacour/react-native-ui": patch
---

`Slider`'s `onChange` fires for a drag, a tap and an assistive step only

A controlled `value` changed from outside — a timer, a reset, a loaded setting — used to come straight back
through `onChange`. It no longer does, and a value that changes mid-drag is never reported as the drag's.

A screen-reader step that a controlled parent does not accept no longer leaves the thumb on the rejected value.

A controlled value that changes as the finger lands is no longer drawn under it for a moment.
