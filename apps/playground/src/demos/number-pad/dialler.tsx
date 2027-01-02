import { Icon } from "@delacour/react-native-ui/icon";
import { IconCall } from "@delacour/react-native-ui/icons/central";
import { NumberPad } from "@delacour/react-native-ui/number-pad";
import { Text } from "@delacour/react-native-ui/text";
import { type ReactElement, useState } from "react";
import { View } from "react-native";
import type { DemoMeta } from "@/demos/types";

export const meta: DemoMeta = {
	title: "Dialler",
	caption:
		'`layout="phone"` carries the letters and ends in star, zero and hash. `fireOn="pressIn"` types as the finger lands, and holding 0 turns it into a plus. The last row is a `NumberPad.Row` of its own.',
	align: "center",
	capture: { flow: true, hero: true },
};

/** Grouped the way a seven-digit number is read. Anything longer is left alone. */
function group(value: string): string {
	return /^\d{4,7}$/.test(value) ? `${value.slice(0, 3)} ${value.slice(3)}` : value;
}

export function Demo(): ReactElement {
	const [number, setNumber] = useState("");
	const [called, setCalled] = useState<string | null>(null);

	return (
		<View className="items-center gap-3">
			<NumberPad
				fireOn="pressIn"
				layout="phone"
				maxLength={16}
				onValueChange={setNumber}
				size="lg"
				testID="dialler"
				value={number}
			>
				<NumberPad.Value className="w-72" format={group} placeholder="Enter a number" testID="dialler-value" />
				<NumberPad.Keys />
				<NumberPad.Row>
					<NumberPad.Spacer />
					<NumberPad.Action
						accessibilityLabel="Call"
						isDisabled={number === ""}
						onPress={() => setCalled(number)}
						testID="dialler-call"
						variant="primary"
					>
						<Icon icon={IconCall} />
					</NumberPad.Action>
					<NumberPad.Backspace />
				</NumberPad.Row>
			</NumberPad>
			<Text className="text-muted-foreground" size="sm">
				{called === null ? "Not called yet" : `Called ${group(called)}`}
			</Text>
		</View>
	);
}
