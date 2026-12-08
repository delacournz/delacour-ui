import { type AxisLabelFormatter, ChartYAxis as EngineYAxis } from "@delacour/react-native-charts";
import type { YAxisId } from "@delacour/react-native-charts/core";
import type { ReactElement } from "react";
import { useChart } from "./chart.context";

export type ChartYAxisProps = {
	color?: string;
	tickPadding?: number;
	/**
	 * The side the labels draw on, and the side the plot reserves their width
	 * on. Place one on each side for a column either side of the plot. The
	 * secondary axis always draws opposite the primary; a `side` that disagrees,
	 * or a primary on both sides, throws.
	 */
	side?: "left" | "right";
	opacity?: number;
	/**
	 * Which value axis to label. `"secondary"` labels the scale of the series
	 * placed with `yAxisId="secondary"`; its ticks sit on the primary's
	 * gridlines, so `Chart.Grid` stays one set of rules.
	 */
	yAxisId?: YAxisId;
	/**
	 * Prints a tick label. Also how the tooltip and the screen reader print a
	 * value on this axis when `Chart.Tooltip` has no `formatValue` — so a
	 * percentage axis reads `4.5%` everywhere. A horizontal chart's y axis labels
	 * the categories, so there it formats the category labels only. Read by the root, so a new
	 * function each render re-plans the chart: hoist it.
	 */
	formatLabel?: AxisLabelFormatter;
};

/**
 * Tick labels beside the plot, aligned to it so they form a clean column.
 *
 * The root reads `side` before it lays out, so the gutter follows the axis: a
 * right-hand axis insets the plot by its labels' measured width on the right
 * and leaves the left edge alone.
 *
 * Place a second one with `yAxisId="secondary"` to label a secondary scale,
 * opposite the primary. The root reads each one's `formatLabel` as well, at
 * partition time, which is why it must be a direct child.
 */
export function ChartYAxis({ color, tickPadding, side, opacity, yAxisId }: ChartYAxisProps): ReactElement | null {
	const { axisColor } = useChart();
	const paint = color ?? axisColor;
	if (paint === undefined) return null;

	// The primary's side is always explicit here. Left to the engine, an
	// unsided axis would follow the root's placement, and beside a right-hand
	// axis that is `both` — it would draw the right column a second time. The
	// secondary stays unsided so the engine draws it opposite the primary.
	const drawSide = side ?? (yAxisId === "secondary" ? undefined : "left");
	return <EngineYAxis axis={yAxisId} color={paint} opacity={opacity} side={drawSide} tickPadding={tickPadding} />;
}

ChartYAxis.displayName = "DelacourUI.Chart.YAxis";
