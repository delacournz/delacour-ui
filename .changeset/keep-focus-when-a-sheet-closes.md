---
"@delacour/react-native-ui": patch
---

Keep the focus on a field when a sheet or a tour closes

A field on the page that was given the focus as a `BottomSheet`, `Select` or `Tour` closed, in `onOpenChange` or after
a pick, lost it at once and its keyboard with it, on iOS and Android. It now keeps both.
