import { Button } from "@delacour/react-native-ui/button";
import { Spinner } from "@delacour/react-native-ui/spinner";
import { Text } from "@delacour/react-native-ui/text";
import { type ReactElement, useState } from "react";
import { View } from "react-native";
import type { DemoMeta } from "@/demos/types";

export const meta: DemoMeta = {
	title: "Hidden in place",
	align: "center",
	caption: "`isLoading` hides a spinner that stays mounted, and only that path fades it out.",
};

/** The spinner sits in a fixed slot, so the label holds still while it fades. */
export function Demo(): ReactElement {
	const [isSyncing, setIsSyncing] = useState(true);

	return (
		<View className="items-center gap-4">
			<View className="h-8 flex-row items-center gap-3">
				<View className="size-5 items-center justify-center">
					<Spinner accessibilityLabel="Syncing" isLoading={isSyncing} size="lg" testID="spinner-hidden-in-place" />
				</View>
				<Text>{isSyncing ? "Syncing" : "Up to date"}</Text>
			</View>
			<Button onPress={() => setIsSyncing((value) => !value)} size="sm" testID="spinner-toggle" variant="outline">
				{isSyncing ? "Stop" : "Sync"}
			</Button>
		</View>
	);
}
