import type { ReactElement } from "react";
import { Text } from "react-native-skia";
import type { YAxisId } from "../../core/geometry/value-axis";
import type { YAxisSide } from "../../core/text/axis-gutters";
import { anchorX, anchorY } from "../../core/text/label-anchor";
import { measureLabelWidth } from "../../skia/font";
import { useChartContext } from "../cartesian-chart.context";

export type ChartYAxisProps = {
	readonly color: string;
	/** Space between the labels and the plot rect. */
	readonly tickPadding?: number;
	/**
	 * The side to draw on. Defaults to the root's `yAxis.side` — set it there,
	 * so the plot rect reserves the labels' width on the same side; a side set
	 * only here draws into a gutter reserved on the other.
	 */
	readonly side?: YAxisSide;
	/**
	 * Which value scale to label. `secondary` reads the chart's
	 * `secondaryYAxis`, whose ticks sit on the primary's gridlines, and draws
	 * opposite the primary — the right, by default. It draws nothing when the
	 * chart has no secondary axis.
	 */
	readonly axis?: YAxisId;
	readonly opacity?: number;
};

/**
 * Tick labels beside the plot rect.
 *
 * Drawn on the root's `yAxis.side` unless `side` says otherwise; `both` on the
 * root draws a mirrored column each side.
 *
 * `axis="secondary"` labels the second value scale, on the right by default,
 * left-aligned against the plot's right edge for the same clean column.
 *
 * Right-aligned against the plot's left edge, so the labels form a clean
 * column whatever their widths — a left-aligned y axis puts "5" and "1000"
 * on different vertical lines and reads as ragged.
 *
 * Vertically the glyph box is centred on the tick rather than the baseline;
 * `anchorY`'s `middle` is what handles that, and skipping it puts every label
 * a third of a line-height below its own gridline.
 */
export function ChartYAxis({
	color,
	tickPadding = 6,
	side,
	opacity,
	axis = "primary",
}: ChartYAxisProps): ReactElement | null {
	const chart = useChartContext();
	const { bounds, font, fontMetrics, yAxisSide } = chart;
	const secondary = axis === "secondary";
	if (!secondary && side === undefined && yAxisSide === "both") {
		return (
			<>
				<ChartYAxis color={color} opacity={opacity} side="left" tickPadding={tickPadding} />
				<ChartYAxis color={color} opacity={opacity} side="right" tickPadding={tickPadding} />
			</>
		);
	}
	const yTicks = secondary ? chart.secondaryYTicks : chart.yTicks;
	const yLabels = secondary ? chart.secondaryYLabels : chart.yLabels;
	const primarySide: YAxisSide = yAxisSide === "right" ? "right" : "left";
	const drawSide: YAxisSide = side ?? (secondary ? chart.secondaryYAxisSide : primarySide);
	if (font === null || yLabels.length === 0) return null;

	return (
		<>
			{yTicks.map((tick, index) => {
				const label = yLabels[index];
				if (label === undefined || label === "" || !Number.isFinite(tick.position)) return null;
				const width = measureLabelWidth(font, label);
				return (
					<Text
						color={color}
						font={font}
						key={`${tick.value}-${label}`}
						opacity={opacity}
						text={label}
						x={
							drawSide === "left"
								? anchorX(bounds.left - tickPadding, width, "end")
								: anchorX(bounds.right + tickPadding, width, "start")
						}
						y={anchorY(tick.position, fontMetrics, "middle")}
					/>
				);
			})}
		</>
	);
}

ChartYAxis.displayName = "DelacourCharts.ChartYAxis";
