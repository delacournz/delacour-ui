---
"@delacour/react-native-ui": patch
---

Answer a screen reader's double-tap on every control that has a gesture of its own

A double-tap that nothing answers is not lost: iOS and Android both turn it into a touch at the centre of the
control. On a control that slides or draws, that touch changed something.

- `Rating.Stars`, `ColorPicker.Area`, `ColorPicker.Hue`, `ColorPicker.Alpha`, `Sketch.Canvas` and, on
  Android, `Signature.Pad` no longer set a value or draw a dot on a double-tap. `Slider.Thumb` and
  `Compare.Handle` no longer report a change that did not happen.
- `SectionRail.Trigger`, `ProgressButton`, `ContextMenu.Trigger`, `Message`, `Attachment`, `Flow.Node`,
  `SplitView.DragArea` and a `FlipCard` with `trigger="swipe"` now answer VoiceOver's double-tap directly. A
  `ContextMenu.Trigger` with no `onPress` and a swipe `FlipCard` did nothing on one before. The unnamed
  "activate" entry is gone from the VoiceOver actions of the first five.
- `Swipe` passes `onAccessibilityTap` to the row, beside `accessibilityActions` and `onAccessibilityAction`.
- TalkBack says "Double-tap to draw, keeping your finger down" on `Sketch.Canvas` and on a `Signature.Pad` with no
  typed-name route. The words are the new `drawAction` label of `sketch` and `signature`.
