---
"@delacour/react-native-ui": patch
---

Fix a dropped layout handler, an unreachable remove control, a leaked callback ref and stale announcements

- `Accordion.Content` opens when it is given an `onLayout`, and calls it on every layout. Before, the handler
  replaced the panel's own measurement and the panel stayed closed. `Collapsible.Content`, `Calendar.Grid`,
  `ColorPicker.Area` and `Slider.Thumb` had the same fault and measure themselves again too.
- `SlideButton` confirms on a full drag when it is given an `onLayout`, and a `FlipCard` with `trigger="swipe"` follows
  the finger. Before, the handler replaced their measurement and the drag did nothing.
- A `Chip` with `onClose` and `accessible` but no press handler offers a `remove` accessibility action, as `Badge`
  does. Before, a screen reader could not remove it. `TagInput` now uses that action instead of adding its own.
- A callback ref on a component that composes refs is called with `null` on unmount even when another ref on the same
  view returns a cleanup function.
- `useAnnouncement` drops a message still waiting to be spoken when the message is cleared or `enabled` turns false,
  and no longer cancels a message another component queued under the same `key`.
