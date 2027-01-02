import { NUMBER_PAD_SIZES, NumberPad, type NumberPadSize } from "@delacour/react-native-ui/number-pad";
import { Text } from "@delacour/react-native-ui/text";
import type { ReactElement } from "react";
import { View } from "react-native";
import type { DemoMeta } from "@/demos/types";

export const meta: DemoMeta = {
	title: "Sizes",
	caption:
		"56, 64 and 76pt keys from their own tokens, one row of each. The digit is stepped with its key, and the letters keep one size.",
	align: "center",
	capture: {},
};

const LABELS: Record<NumberPadSize, string> = { lg: "Large", md: "Medium", sm: "Small" };

export function Demo(): ReactElement {
	return (
		<View className="items-center gap-6">
			{NUMBER_PAD_SIZES.map((size) => (
				<View className="items-center gap-2" key={size}>
					<Text className="text-muted-foreground" size="sm">
						{LABELS[size]}
					</Text>
					<NumberPad hardwareKeyboard="off" size={size} testID={`size-${size}`}>
						<NumberPad.Row>
							<NumberPad.Key sublabel="ABC" value="2" />
							<NumberPad.Key sublabel="DEF" value="3" />
							<NumberPad.Key value="#" />
						</NumberPad.Row>
					</NumberPad>
				</View>
			))}
		</View>
	);
}
