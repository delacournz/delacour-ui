---
"@delacour/react-native-ui": minor
"@delacour/react-native-charts": minor
---

Charts take a secondary y axis. In `@delacour/react-native-ui`, `yAxisId="secondary"` on `Chart.Line`, `Chart.Area`, `Chart.Bar` or `Chart.Scatter` measures that series on its own scale, and `<Chart.YAxis yAxisId="secondary" />` labels it opposite the primary; its ticks land on the primary's gridlines. `Chart.YAxis` takes `formatLabel`, which the tooltip and the screen-reader summary also use to print that axis' series, and `Chart`'s `domain` takes `secondaryY`. In `@delacour/react-native-charts`, `CartesianChart` takes `secondaryYAxis` (`keys`, `domain`, `includeZero`, `tickPadding` and the axis options), publishes `secondaryYScale`, `secondaryYTicks`, `secondaryYLabels` and `yAxisOf` on the context, and `ChartYAxis` takes `axis="secondary"`; `core` exports `tickFractions`, `alignTickValues`, `niceAlignedDomain`, `planSecondaryAxis`, `placeYAxes`, `resolveYAxisBinding` and `valueScaleOf`. A stacked key or a horizontal chart on the secondary axis throws.
