import { Chart } from "@delacour/react-native-ui/chart";
import type { ReactElement } from "react";
import type { DemoMeta } from "@/demos/types";

export const meta: DemoMeta = {
	title: "Y axis on both sides",
	caption: "One `Chart.YAxis` on each side draws a column either side, and the plot reserves both.",
	capture: { align: "stretch" },
};

const DATA = [
	{ q: "Q1", revenue: 1250000 },
	{ q: "Q2", revenue: 1820000 },
	{ q: "Q3", revenue: 1580000 },
	{ q: "Q4", revenue: 2410000 },
];

const CONFIG = { revenue: { label: "Revenue" } };

export function Demo(): ReactElement {
	return (
		<Chart config={CONFIG} data={DATA} size="sm" xKey="q">
			<Chart.Grid />
			<Chart.YAxis side="left" />
			<Chart.YAxis side="right" />
			<Chart.XAxis />
			<Chart.Line yKey="revenue" />
		</Chart>
	);
}
