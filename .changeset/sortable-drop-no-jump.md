---
"@delacour/react-native-ui": patch
---

`Sortable` no longer jumps for a frame when a dragged row lands. The frame that first showed the new order also carried the drag's old transforms, so every row that had moved was drawn a second shift away until the UI thread cleared them; it showed on roughly half of all drops, whether the order was stored with `useState` or a store such as zustand. A landing now folds each row's shift into a rest offset instead of zeroing it, and the render that lays out the new order moves the row's `top` by the same amount in the same commit, so the row is drawn where it landed in every frame. `Sortable.Item` now sets `top` itself: a `top` passed in its `style` is overwritten. A row's `onLayout` still reports its size, but not its place: once it has moved, a reorder alone fires no `onLayout` and `layout.y` is not where the row is drawn — its `height` is still right, so `computeOffsets(value, heights, gap)` gives each row's resting top.
