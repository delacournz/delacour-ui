import { NumberPad } from "@delacour/react-native-ui/number-pad";
import { Switch } from "@delacour/react-native-ui/switch";
import { Text } from "@delacour/react-native-ui/text";
import { type ReactElement, useState } from "react";
import { View } from "react-native";
import type { DemoMeta } from "@/demos/types";

export const meta: DemoMeta = {
	title: "Disabled, and full",
	caption:
		"`isDisabled` stops every key, the backspace and a hardware keyboard. `maxLength` is 6 here: a key past it is refused, and holding the backspace repeats, then clears.",
	align: "center",
};

export function Demo(): ReactElement {
	const [isDisabled, setDisabled] = useState(false);

	return (
		<View className="items-center gap-4">
			<View className="flex-row items-center gap-3">
				<Text>Disabled</Text>
				<Switch
					accessibilityLabel="Disabled"
					isSelected={isDisabled}
					onSelectedChange={setDisabled}
					testID="states-disabled"
				/>
			</View>
			<NumberPad defaultValue="1234" isDisabled={isDisabled} maxLength={6} size="sm" testID="states">
				<NumberPad.Value className="w-56" placeholder="Empty" testID="states-value" />
				<NumberPad.Keys />
			</NumberPad>
		</View>
	);
}
