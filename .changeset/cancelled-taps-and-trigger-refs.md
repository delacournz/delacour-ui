---
"@delacour/react-native-ui": patch
---

Ignore cancelled gestures in Menu, SectionRail and Planner, and fill a `ref` on Popover and Tooltip triggers

- A tap on a `Menu` or `ContextMenu` row that is cancelled after it activates no longer plays the haptic, runs
  `onSelect` or closes the menu.
- A cancelled tap on `SectionRail.Trigger` no longer opens the panel, and a cancelled scrub no longer commits the
  section under the finger.
- A cancelled swipe on `Planner.Grid` settles back without changing the month.
- A `ref` given to `Popover.Trigger` or `Tooltip.Trigger` is now filled, with `asChild` or without. The panel still
  opens at the trigger.
