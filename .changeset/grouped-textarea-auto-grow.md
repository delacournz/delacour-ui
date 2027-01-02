---
"@delacour/react-native-ui": patch
---

Grow a `Textarea` with its text inside `Input.Group`

`autoGrow` did nothing in a group whose parent has a height of its own, such as a message composer at the foot of a
screen: the field stayed at `rows` and scrolled. It now grows to `maxRows` there as it already did in a scroll view.
A `className="flex-none"` added to work around it can be removed.
