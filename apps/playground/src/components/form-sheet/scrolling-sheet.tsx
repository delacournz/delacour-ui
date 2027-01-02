import { Button } from "@delacour/react-native-ui/button";
import { Screen } from "@delacour/react-native-ui/screen";
import { Text } from "@delacour/react-native-ui/text";
import { useRouter } from "expo-router";
import type { ReactElement } from "react";
import { LIST_GAP } from "@/tokens";

const ROWS = Array.from({ length: 30 }, (_, index) => index + 1);

/** A `Screen` with its chrome pinned and a body long enough to scroll. */
export function ScrollingSheet(): ReactElement {
	const router = useRouter();

	return (
		<Screen testID="form-sheet-screen">
			<Screen.Navbar
				center={<Screen.Navbar.Title>Scrolling</Screen.Navbar.Title>}
				placement="static"
				testID="form-sheet-navbar"
			>
				<Screen.Navbar.BackButton glyph="close" onPress={() => router.back()} />
			</Screen.Navbar>
			<Screen.ScrollArea contentContainerClassName={LIST_GAP} testID="form-sheet-scroll">
				{ROWS.map((row) => (
					<Text key={row} testID={`form-sheet-row-${row}`}>{`Row ${row}`}</Text>
				))}
			</Screen.ScrollArea>
			<Screen.Footer placement="static">
				<Button onPress={() => router.back()} testID="form-sheet-done">
					Done
				</Button>
			</Screen.Footer>
		</Screen>
	);
}
