import { Chart } from "@delacour/react-native-ui/chart";
import type { ReactElement } from "react";
import type { DemoMeta } from "@/demos/types";

export const meta: DemoMeta = {
	title: "Secondary y axis",
	caption:
		'Revenue in thousands as bars on the left axis, the conversion rate as a line on its own scale on the right. `yAxisId="secondary"` on the line and on a second `Chart.YAxis` is the whole change.',
	note: "The right-hand labels sit on the left axis' gridlines — the secondary takes the primary's tick count and rounds its own domain to it, so there is one set of rules. Each axis' `formatLabel` is also how the tooltip and the screen reader print that series.",
	capture: { align: "stretch" },
};

const DATA = [
	{ month: "Jan", revenue: 18_400, conversion: 0.021 },
	{ month: "Feb", revenue: 30_500, conversion: 0.034 },
	{ month: "Mar", revenue: 23_700, conversion: 0.029 },
	{ month: "Apr", revenue: 7_300, conversion: 0.012 },
	{ month: "May", revenue: 20_900, conversion: 0.038 },
	{ month: "Jun", revenue: 21_400, conversion: 0.041 },
];

const CONFIG = {
	revenue: { label: "Revenue" },
	conversion: { label: "Conversion", dash: [6, 4] as const },
};

const thousands = (value: number): string => `$${Math.round(value / 1000)}k`;
const percent = (value: number): string => `${Number((value * 100).toFixed(1))}%`;

export function Demo(): ReactElement {
	return (
		<Chart config={CONFIG} data={DATA} xKey="month">
			<Chart.Grid />
			<Chart.YAxis formatLabel={thousands} />
			<Chart.YAxis formatLabel={percent} yAxisId="secondary" />
			<Chart.XAxis />
			<Chart.Bar yKey="revenue" />
			<Chart.Line yAxisId="secondary" yKey="conversion" />
			<Chart.Tooltip.X />
			<Chart.Tooltip.Dot />
			<Chart.Tooltip />
			<Chart.Legend />
		</Chart>
	);
}
