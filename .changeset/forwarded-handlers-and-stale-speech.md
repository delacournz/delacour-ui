---
"@delacour/react-native-ui": patch
---

Fix a dropped layout handler, an unreachable remove control, a leaked callback ref and stale announcements

- `Accordion.Content` opens when it is given an `onLayout`, and calls it on every layout. Before, the handler
  replaced the panel's own measurement and the panel stayed closed.
- A `Chip` with `onClose` and `accessible` but no press handler offers a `remove` accessibility action, as `Badge`
  does. Before, a screen reader could not remove it. `TagInput` now uses that action instead of adding its own.
- A callback ref on a component that composes refs is called with `null` on unmount even when another ref on the same
  view returns a cleanup function.
- `useAnnouncement` drops a message still waiting to be spoken when the message is cleared or `enabled` turns false,
  and a silent component no longer cancels a message another one queued under the same `key`.
