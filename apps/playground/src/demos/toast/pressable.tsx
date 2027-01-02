import { Button } from "@delacour/react-native-ui/button";
import { IconBubble2 } from "@delacour/react-native-ui/icons/central";
import { toast } from "@delacour/react-native-ui/toast";
import type { ReactElement } from "react";
import { View } from "react-native";
import type { DemoMeta } from "@/demos/types";

export const meta: DemoMeta = {
	title: "A message to press",
	caption: "`onPress` makes the message a button and `icon` replaces the status glyph. Pressing it hides the toast.",
	align: "center",
	capture: { flow: true, frame: "device" },
};

export function Demo(): ReactElement {
	return (
		<View className="flex-1 items-center justify-center">
			<Button
				onPress={() =>
					toast.show({
						title: "New message from Priya",
						description: "Can you look at the draft?",
						icon: IconBubble2,
						onPress: () => toast.success("Conversation opened"),
					})
				}
				testID="toast-pressable"
				variant="secondary"
			>
				Receive a message
			</Button>
		</View>
	);
}
