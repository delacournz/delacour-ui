import { Button } from "@delacour/react-native-ui/button";
import { Screen } from "@delacour/react-native-ui/screen";
import { Text } from "@delacour/react-native-ui/text";
import { useRouter } from "expo-router";
import type { ReactElement } from "react";
import { View } from "react-native";

const KEYS = [
	["1", "2", "3"],
	["4", "5", "6"],
	["7", "8", "9"],
] as const;

/** A `Screen` holding one centred block and no scroll area, the shape of a keypad. */
export function FixedSheet(): ReactElement {
	const router = useRouter();

	return (
		<Screen testID="form-sheet-screen">
			<View className="flex-1 items-center justify-center gap-4 p-6">
				<Text.Title testID="form-sheet-title">Enter an amount</Text.Title>
				{KEYS.map((row) => (
					<View className="flex-row gap-4" key={row[0]}>
						{row.map((key) => (
							<View className="size-16 items-center justify-center rounded-full bg-muted" key={key}>
								<Text>{key}</Text>
							</View>
						))}
					</View>
				))}
				<Button onPress={() => router.back()} testID="form-sheet-done">
					Done
				</Button>
			</View>
		</Screen>
	);
}
