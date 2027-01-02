import { Button } from "@delacour/react-native-ui/button";
import { toast } from "@delacour/react-native-ui/toast";
import type { ReactElement } from "react";
import { View } from "react-native";
import type { DemoMeta } from "@/demos/types";

export const meta: DemoMeta = {
	title: "Shake a failure",
	caption: '`entrance: "shake"` shakes the toast once it is in. The same `id` shown again shakes the same toast again.',
	align: "center",
	capture: { flow: true, frame: "device" },
};

export function Demo(): ReactElement {
	return (
		<View className="flex-1 items-center justify-center">
			<Button
				onPress={() =>
					toast.error("Wrong passcode", {
						id: "passcode",
						description: "Two tries left.",
						entrance: "shake",
					})
				}
				testID="toast-shake"
				variant="outline"
			>
				Try a passcode
			</Button>
		</View>
	);
}
