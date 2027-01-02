import { NumberPad } from "@delacour/react-native-ui/number-pad";
import { Text } from "@delacour/react-native-ui/text";
import { type ReactElement, useState } from "react";
import { Pressable as NativePressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { NUMBER_PAD_FIXTURE, NUMBER_PAD_LONG_VALUE } from "@/lib/number-pad-fixture";

/**
 * How a `NumberPad` follows a finger, for `e2e/components/number-pad.e2e.ts`. Reached by deep link only.
 *
 * Outside any scrollable, which is where a pad that types on press-in belongs. The buttons are React Native's own,
 * so what sets a case up is not what the case tests.
 */
export default function NumberPadFixture(): ReactElement {
	const insets = useSafeAreaInsets();
	const [value, setValue] = useState("");
	const [fireOn, setFireOn] = useState<"release" | "pressIn">("release");

	return (
		<View className="flex-1 items-center gap-4 bg-background px-6" style={{ paddingTop: insets.top + 12 }}>
			<View className="flex-row gap-3">
				<FixtureButton id={NUMBER_PAD_FIXTURE.clear} onPress={() => setValue("")} title="Clear" />
				<FixtureButton id={NUMBER_PAD_FIXTURE.fill} onPress={() => setValue(NUMBER_PAD_LONG_VALUE)} title="Fill" />
				<FixtureButton id={NUMBER_PAD_FIXTURE.release} onPress={() => setFireOn("release")} title="Release" />
				<FixtureButton id={NUMBER_PAD_FIXTURE.pressIn} onPress={() => setFireOn("pressIn")} title="Press in" />
			</View>
			<Text testID={NUMBER_PAD_FIXTURE.mode}>{fireOn}</Text>
			<Text testID={NUMBER_PAD_FIXTURE.value}>{`[${value}]`}</Text>
			<NumberPad fireOn={fireOn} layout="phone" onValueChange={setValue} testID={NUMBER_PAD_FIXTURE.pad} value={value}>
				<NumberPad.Keys />
				<NumberPad.Row>
					<NumberPad.Backspace />
				</NumberPad.Row>
			</NumberPad>
		</View>
	);
}

function FixtureButton({ id, onPress, title }: { id: string; onPress: () => void; title: string }): ReactElement {
	return (
		<NativePressable
			accessibilityLabel={title}
			accessibilityRole="button"
			className="rounded-lg border border-border px-4 py-3"
			onPress={onPress}
			testID={id}
		>
			<Text>{title}</Text>
		</NativePressable>
	);
}
