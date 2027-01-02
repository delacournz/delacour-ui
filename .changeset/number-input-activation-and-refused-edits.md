---
"@delacour/react-native-ui": patch
---

Fix NumberInput's steppers under VoiceOver, and its value after a refused change

- A VoiceOver double-tap on a stepper now steps once through the stepper's own handler. Before, it fell back to a
  synthesised touch on the hold gesture, and the rotor offered an action called "activate".
- When a controlled parent refuses a change, the next step starts from the value it kept. Before, steps went on from
  the refused value, so a parent holding 1 heard 2, then 3, then 4. A focused field also goes back to showing the
  value that was kept, and a refused entry can be typed again. A controlled parent must set `value` inside
  `onValueChange`: one that waits for a save first now counts as refusing, and quick steps start from the old value.
