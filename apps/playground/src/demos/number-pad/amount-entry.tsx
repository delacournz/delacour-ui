import { NumberPad } from "@delacour/react-native-ui/number-pad";
import { type ReactElement, useState } from "react";
import { View } from "react-native";
import type { DemoMeta } from "@/demos/types";

export const meta: DemoMeta = {
	title: "Amount entry",
	caption:
		'`shape="fill"` shares the row between its keys. The point is a `NumberPad.Key` like any other, and the pad is controlled: an edit that would not be an amount, such as a second point, is simply not stored.',
	capture: { align: "stretch", flow: true },
};

/** Up to six digits, then at most a point and two more. */
const AMOUNT = /^(0|[1-9]\d{0,5})?(\.\d{0,2})?$/;

/** Groups the thousands and leaves the decimals as typed, so a trailing point is still seen. */
function group(value: string): string {
	const [whole = "", ...decimals] = value.split(".");
	const grouped = (whole || "0").replace(/\B(?=(\d{3})+$)/g, ",");
	return [grouped, ...decimals].join(".");
}

export function Demo(): ReactElement {
	const [amount, setAmount] = useState("");
	const enter = (next: string) => {
		if (AMOUNT.test(next)) setAmount(next);
	};

	return (
		<View className="w-full">
			<NumberPad onValueChange={enter} shape="fill" testID="amount" value={amount}>
				<NumberPad.Value className="py-3" format={group} placeholder="0.00" testID="amount-value" />
				<NumberPad.Row>
					<NumberPad.Key value="1" />
					<NumberPad.Key value="2" />
					<NumberPad.Key value="3" />
				</NumberPad.Row>
				<NumberPad.Row>
					<NumberPad.Key value="4" />
					<NumberPad.Key value="5" />
					<NumberPad.Key value="6" />
				</NumberPad.Row>
				<NumberPad.Row>
					<NumberPad.Key value="7" />
					<NumberPad.Key value="8" />
					<NumberPad.Key value="9" />
				</NumberPad.Row>
				<NumberPad.Row>
					<NumberPad.Key testID="amount-point" value="." />
					<NumberPad.Key value="0" />
					<NumberPad.Backspace />
				</NumberPad.Row>
			</NumberPad>
		</View>
	);
}
