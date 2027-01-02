import { Button } from "@delacour/react-native-ui/button";
import { toast } from "@delacour/react-native-ui/toast";
import type { ReactElement } from "react";
import { View } from "react-native";
import type { DemoMeta } from "@/demos/types";

export const meta: DemoMeta = {
	title: "Not swipeable",
	caption: "`isSwipeable: false` springs back from every swipe, so the toast leaves only by its action or its ✕.",
	align: "center",
	capture: { flow: true, frame: "device" },
};

export function Demo(): ReactElement {
	return (
		<View className="flex-1 items-center justify-center">
			<Button
				onPress={() =>
					toast.show({
						id: "recording",
						title: "Recording",
						description: "Your microphone is on.",
						duration: 0,
						isSwipeable: false,
						action: { label: "Stop", onPress: () => toast.success("Recording saved") },
					})
				}
				testID="toast-not-swipeable"
				variant="secondary"
			>
				Start recording
			</Button>
		</View>
	);
}
