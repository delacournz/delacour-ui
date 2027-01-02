import { Pressable } from "@delacour/react-native-ui/pressable";
import { Text } from "@delacour/react-native-ui/text";
import { type ReactElement, useState } from "react";
import { Pressable as NativePressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { PRESS_FIXTURE, PRESS_KEYS, PRESS_LOG_EMPTY, type PressKey } from "@/lib/press-fixture";

const KEYS: readonly PressKey[] = Object.values(PRESS_KEYS);

/**
 * How a `Pressable` follows a finger, for `e2e/components/press.e2e.ts`. Reached by deep link only.
 *
 * Each key is small and sits alone in a tall row, so a drag off it lands on nothing. The clear button is React
 * Native's own, so what resets a case is not what the case tests.
 */
export default function PressFixture(): ReactElement {
	const insets = useSafeAreaInsets();
	const [log, setLog] = useState<readonly string[]>([]);
	const add = (entry: string) => setLog((current) => [...current, entry]);

	return (
		<View className="flex-1 bg-background px-6" style={{ paddingTop: insets.top + 12 }}>
			<Text testID={PRESS_FIXTURE.log}>{log.length > 0 ? log.join(",") : PRESS_LOG_EMPTY}</Text>
			<NativePressable
				accessibilityLabel="Clear"
				accessibilityRole="button"
				className="self-start rounded-lg border border-border px-4 py-3"
				onPress={() => setLog([])}
				testID={PRESS_FIXTURE.clear}
			>
				<Text>Clear</Text>
			</NativePressable>
			{KEYS.map((key) => (
				<View className="h-24 justify-center" key={key.id}>
					<Pressable
						className="h-12 w-28 items-center justify-center rounded-lg bg-secondary"
						onLongPress={key.hasLongPress ? () => add(`${key.id} long`) : undefined}
						onPress={() => add(`${key.id} press`)}
						testID={key.id}
						{...key.props}
					>
						<Text>{key.title}</Text>
					</Pressable>
				</View>
			))}
		</View>
	);
}
