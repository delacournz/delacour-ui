---
"@delacour/react-native-ui": patch
"delacour": patch
---

Draw medium and semibold text at its real weight on Android

- Under the default theme, `font-medium` and `font-semibold` labels drew at regular on Android: buttons, tabs, item
  titles, navbar titles. React Native looks a named system family up as regular or bold only, so `--font-sans` and
  `--font-heading` no longer name one there. iOS is unchanged.
- `delacour theme` writes the same, and replaces the `"sans-serif"` an earlier version wrote.
- If your own CSS or `Uniwind.updateCSSVariables` sets either variable to `"sans-serif"` for Android, remove it.
- `font-mono` and `font-serif` still draw 500 and 600 at regular on Android.
