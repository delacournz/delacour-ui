---
"@delacour/react-native-charts": patch
"@delacour/react-native-ui": patch
---

A y axis on the right now reserves its labels' measured width on the right, and nothing on the left. `CartesianChart`'s `yAxis` takes `side` (`"left"`, `"right"` or `"both"`) and `tickPadding`, and `ChartYAxis` draws on that side by default; `Chart` reads each placed `Chart.YAxis`'s `side`, so one on each side reserves both. `resolveAxisGutters` takes `yAxes`, a per-side map of measured labels, for two axes with different labels; `resolveYAxisReservation` and `yAxesOnSides` are new in `@delacour/react-native-charts/core`.
