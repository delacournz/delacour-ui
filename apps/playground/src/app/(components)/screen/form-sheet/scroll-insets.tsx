import type { ReactElement } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { ScrollingSheet } from "@/components/form-sheet/scrolling-sheet";

/**
 * The scrolling sheet, measuring its own insets.
 *
 * The app's insets are the window's, so without this provider the navbar is padded for a status bar the sheet
 * does not reach.
 */
export default function ScrollInsetsRoute(): ReactElement {
	return (
		<SafeAreaProvider>
			<ScrollingSheet />
		</SafeAreaProvider>
	);
}
