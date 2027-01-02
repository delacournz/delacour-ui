import { useThemeColor } from "@delacour/react-native-ui/hooks/use-theme-color";
import { Stack } from "expo-router";
import type { ReactElement } from "react";

/**
 * The form sheets the demo presents, each holding a whole `Screen`.
 *
 * `contentStyle` is the app's half. The colour paints the strip a fitted sheet leaves under its content, around
 * the home indicator. The height gives a fitted sheet something to scroll in: without it the sheet measures the
 * scroll area at the length of its content, and the footer is off the bottom.
 *
 * One detent each, because Android lays a sheet with several out at the tallest: the footer is below the window
 * until the sheet is raised to it.
 */
export default function FormSheetLayout(): ReactElement {
	const backgroundColor = useThemeColor("background");

	return (
		<Stack screenOptions={{ contentStyle: { backgroundColor }, headerShown: false }}>
			<Stack.Screen name="index" />
			<Stack.Screen name="scroll" options={{ presentation: "formSheet", sheetAllowedDetents: [0.6] }} />
			<Stack.Screen name="scroll-insets" options={{ presentation: "formSheet", sheetAllowedDetents: [0.6] }} />
			<Stack.Screen
				name="scroll-fitted"
				options={{
					contentStyle: { backgroundColor, height: "100%" },
					presentation: "formSheet",
					sheetAllowedDetents: "fitToContents",
				}}
			/>
			<Stack.Screen name="fixed" options={{ presentation: "formSheet", sheetAllowedDetents: [0.6] }} />
			<Stack.Screen name="fixed-fitted" options={{ presentation: "formSheet", sheetAllowedDetents: "fitToContents" }} />
		</Stack>
	);
}
