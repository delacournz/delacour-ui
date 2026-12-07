import { ChartYAxis as EngineYAxis } from "@delacour/react-native-charts";
import type { ReactElement } from "react";
import { useChart } from "./chart.context";

export type ChartYAxisProps = {
	color?: string;
	tickPadding?: number;
	/**
	 * The side the labels draw on, and the side the plot reserves their width
	 * on. Place one on each side for a column either side of the plot.
	 */
	side?: "left" | "right";
	opacity?: number;
};

/**
 * Tick labels beside the plot, aligned to it so they form a clean column.
 *
 * The root reads `side` before it lays out, so the gutter follows the axis: a
 * right-hand axis insets the plot by its labels' measured width on the right
 * and leaves the left edge alone.
 */
export function ChartYAxis({ color, tickPadding, side, opacity }: ChartYAxisProps): ReactElement | null {
	const { axisColor } = useChart();
	const paint = color ?? axisColor;
	if (paint === undefined) return null;

	return <EngineYAxis color={paint} opacity={opacity} side={side} tickPadding={tickPadding} />;
}

ChartYAxis.displayName = "DelacourUI.Chart.YAxis";
