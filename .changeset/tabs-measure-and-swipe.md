---
"@delacour/react-native-ui": patch
---

Fix the Tabs indicator staying under the first tab, and six other Tabs, Calendar and Fab bugs

- The indicator slides to the selected tab again. Gesture Handler 3 reports every `Pressable`'s `onLayout`
  position as 0, so `Tabs.List` now measures its triggers against the row. A trigger wrapped in a `View` of its
  own is measured correctly too.
- A swipe steps over a disabled tab instead of selecting it.
- A tab change grabbed mid-spring and released on the old tab selects it again. Before, the panel on screen took no
  touches.
- `Tabs.ScrollView` opens scrolled to a selected tab that is not the first, and follows it when the row's layout
  moves it.
- Text returned by a function child of `Tabs.Trigger` is wrapped in a `Tabs.Label` instead of crashing.
- `Calendar` opens its year list scrolled to the visible year again.
- `Fab.Group` actions grow out of the trigger again instead of dropping from the top of the dial.
