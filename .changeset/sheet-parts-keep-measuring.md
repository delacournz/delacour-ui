---
"@delacour/react-native-bottom-sheet": patch
---

Open a sheet whose `Content`, `Handle` or sticky `Footer` is given an `onLayout`

The handler replaced the part's own measurement, so the sheet waited for a height that never came and stayed shut. It is
now called beside the measurement, on every layout.
