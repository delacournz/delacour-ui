import { Button } from "@delacour/react-native-ui/button";
import { Card } from "@delacour/react-native-ui/card";
import { Spinner } from "@delacour/react-native-ui/spinner";
import { Text } from "@delacour/react-native-ui/text";
import { type ReactElement, useState } from "react";
import { View } from "react-native";
import type { DemoMeta } from "@/demos/types";

export const meta: DemoMeta = {
	title: "Removed with its card",
	caption:
		"A spinner unmounted with its parent leaves at once, so the content that replaces the card is never drawn under a fading spinner.",
	capture: { align: "stretch", flow: true },
};

function LoadingCard({ onFinish }: { onFinish: () => void }): ReactElement {
	return (
		<Card testID="spinner-card-loading">
			<Card.Header>
				<Card.Title>Monthly report</Card.Title>
				<Card.Description>Crunching October's numbers.</Card.Description>
			</Card.Header>
			<Card.Content>
				<View className="h-16 items-center justify-center">
					<Spinner accessibilityLabel="Loading report" size="xl" />
				</View>
			</Card.Content>
			<Card.Footer className="justify-end">
				<Button onPress={onFinish} size="sm" testID="spinner-card-finish">
					Finish
				</Button>
			</Card.Footer>
		</Card>
	);
}

/**
 * The report is unboxed on purpose: an opaque card drawn in the same place
 * would hide a spinner left fading beneath it, and the demo would prove nothing.
 */
function Report({ onReload }: { onReload: () => void }): ReactElement {
	return (
		<View className="gap-3 px-4 py-4" testID="spinner-card-report">
			<Text.Header>Monthly report</Text.Header>
			<View className="h-16 flex-row items-center justify-between">
				<Text.Title>$48,120</Text.Title>
				<Text.Caption>Revenue for October</Text.Caption>
			</View>
			<View className="flex-row justify-end">
				<Button onPress={onReload} size="sm" testID="spinner-card-reload" variant="outline">
					Reload
				</Button>
			</View>
		</View>
	);
}

export function Demo(): ReactElement {
	const [isDone, setIsDone] = useState(false);

	return isDone ? <Report onReload={() => setIsDone(false)} /> : <LoadingCard onFinish={() => setIsDone(true)} />;
}
