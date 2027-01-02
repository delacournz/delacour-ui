---
"@delacour/react-native-ui": minor
---

Add `isSwipeable`, `icon`, `onPress` and `entrance` to a toast, and defaults to `ToastViewport`

- `isSwipeable: false` keeps a toast that holds an important control from being swiped away. It springs back.
- `icon` replaces the status glyph, in the status's colour.
- `onPress` makes the message a button, for touch and for a screen reader. Pressing it hides the toast. `Toast.Content`
  takes it too.
- `entrance: "shake"` shakes a toast once after it slides in. It rests under Reduce Motion and `isMotionCalm`.
- `<ToastViewport defaultPlacement defaultDuration>` covers toasts that name neither.

`ToastItem["placement"]`, read through `useToast().toasts`, is now `undefined` for a toast that named none, where
it used to be `"bottom"`. The viewport decides where that toast goes.

With a screen reader on, a toast with `onPress` and no `duration` stays until it is pressed or dismissed, as one with an
action does.
