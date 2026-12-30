import { Stack } from "expo-router";
import type { ReactElement } from "react";

/**
 * Screens a navigator presents natively, for checking that overlays draw above
 * them. On iOS `modal`, `fullScreenModal` and `formSheet` are view controllers
 * of their own, outside the view the app's root host is in.
 *
 * Reached by deep link, `dlc-ui-playground://native-modals`, and by the
 * `overlays` warden suite; no index links to it.
 */
export default function NativeModalsLayout(): ReactElement {
	return (
		<Stack screenOptions={{ headerShown: false }}>
			<Stack.Screen name="index" />
			<Stack.Screen name="modal" options={{ presentation: "modal" }} />
			<Stack.Screen name="full-screen" options={{ presentation: "fullScreenModal" }} />
			<Stack.Screen
				name="form-sheet"
				options={{
					presentation: "formSheet",
					sheetAllowedDetents: [0.9],
				}}
			/>
		</Stack>
	);
}
