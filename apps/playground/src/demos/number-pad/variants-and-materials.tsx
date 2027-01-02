import {
	NUMBER_PAD_MATERIALS,
	NUMBER_PAD_VARIANTS,
	NumberPad,
	type NumberPadMaterial,
	type NumberPadVariant,
} from "@delacour/react-native-ui/number-pad";
import { Text } from "@delacour/react-native-ui/text";
import type { ReactElement } from "react";
import { View } from "react-native";
import type { DemoMeta } from "@/demos/types";

export const meta: DemoMeta = {
	title: "Variants and materials",
	caption:
		"The fills, flat and then etched. An etched pad lifts the fills an etched `Button` does, so a ghost key stays flat in both.",
	align: "center",
	capture: {},
};

const VARIANT_LABELS: Record<NumberPadVariant, string> = { ghost: "Ghost", outline: "Outline", secondary: "Secondary" };
const MATERIAL_LABELS: Record<NumberPadMaterial, string> = { etched: "etched", flat: "flat" };

export function Demo(): ReactElement {
	return (
		<View className="gap-4">
			{NUMBER_PAD_VARIANTS.flatMap((variant) =>
				NUMBER_PAD_MATERIALS.map((material) => (
					<View className="flex-row items-center gap-4" key={`${variant}-${material}`}>
						<Text className="w-32 text-muted-foreground" size="sm">
							{VARIANT_LABELS[variant]}, {MATERIAL_LABELS[material]}
						</Text>
						<NumberPad hardwareKeyboard="off" material={material} size="sm" variant={variant}>
							<NumberPad.Row>
								<NumberPad.Key sublabel="GHI" value="4" />
								<NumberPad.Key sublabel="JKL" value="5" />
								<NumberPad.Key sublabel="MNO" value="6" />
							</NumberPad.Row>
						</NumberPad>
					</View>
				))
			)}
		</View>
	);
}
