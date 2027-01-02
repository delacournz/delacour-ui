import { Icon } from "@delacour/react-native-ui/icon";
import { IconCallCancel } from "@delacour/react-native-ui/icons/central";
import { NumberPad } from "@delacour/react-native-ui/number-pad";
import { Text } from "@delacour/react-native-ui/text";
import { type ReactElement, useState } from "react";
import { View } from "react-native";
import type { DemoMeta } from "@/demos/types";

export const meta: DemoMeta = {
	title: "In-call tones",
	caption:
		"A menu on a call wants a tone per key, not a value. `onKeyPress` reports each one as the finger lands, and nothing here holds state for the pad. Each key takes no alternate, so a held 0 is still a 0.",
	align: "center",
};

const ROWS = [
	["1", "2", "3"],
	["4", "5", "6"],
	["7", "8", "9"],
	["*", "0", "#"],
] as const;

/** How many of the last tones stay on screen. */
const SHOWN = 12;

export function Demo(): ReactElement {
	const [tones, setTones] = useState<readonly string[]>([]);
	const [isEnded, setEnded] = useState(false);

	return (
		<View className="items-center gap-3">
			<Text className="text-muted-foreground" testID="tones-log">
				{isEnded ? "Call ended" : tones.length > 0 ? tones.join(" ") : "Press a key to send its tone"}
			</Text>
			<NumberPad
				announce={false}
				fireOn="pressIn"
				isDisabled={isEnded}
				onKeyPress={(key) => setTones((sent) => [...sent, key].slice(-SHOWN))}
				testID="tones"
				variant="outline"
			>
				{ROWS.map((row) => (
					<NumberPad.Row key={row.join("")}>
						{row.map((value) => (
							<NumberPad.Key key={value} value={value} />
						))}
					</NumberPad.Row>
				))}
				<NumberPad.Row>
					<NumberPad.Action
						accessibilityLabel="End call"
						onPress={() => setEnded(true)}
						testID="tones-end"
						variant="destructive"
					>
						<Icon icon={IconCallCancel} />
					</NumberPad.Action>
				</NumberPad.Row>
			</NumberPad>
		</View>
	);
}
