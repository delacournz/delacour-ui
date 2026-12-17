import { Chart } from "@delacour/react-native-ui/chart";
import { Text } from "@delacour/react-native-ui/text";
import type { ReactElement } from "react";
import { View } from "react-native";
import type { DemoMeta } from "@/demos/types";

export const meta: DemoMeta = {
	title: "Y axis on the right",
	caption:
		"`side` moves the labels and the room they take. The plot gives up their measured width on that side and nothing on the other, short or long.",
	capture: { align: "stretch" },
};

const SHORT = [
	{ q: "Q1", rate: 12 },
	{ q: "Q2", rate: 18 },
	{ q: "Q3", rate: 15 },
	{ q: "Q4", rate: 24 },
];

const LONG = [
	{ q: "Q1", revenue: 1250000 },
	{ q: "Q2", revenue: 1820000 },
	{ q: "Q3", revenue: 1580000 },
	{ q: "Q4", revenue: 2410000 },
];

const RATE = { rate: { label: "Rate" } };
const REVENUE = { revenue: { label: "Revenue" } };

export function Demo(): ReactElement {
	return (
		<View className="gap-6">
			<View className="gap-2">
				<Text className="text-xs text-muted-foreground">Short labels</Text>
				<Chart config={RATE} data={SHORT} size="sm" xKey="q">
					<Chart.Grid />
					<Chart.YAxis side="right" />
					<Chart.XAxis />
					<Chart.Line yKey="rate" />
				</Chart>
			</View>
			<View className="gap-2">
				<Text className="text-xs text-muted-foreground">Long labels</Text>
				<Chart config={REVENUE} data={LONG} size="sm" xKey="q">
					<Chart.Grid />
					<Chart.YAxis side="right" />
					<Chart.XAxis />
					<Chart.Line yKey="revenue" />
				</Chart>
			</View>
		</View>
	);
}
