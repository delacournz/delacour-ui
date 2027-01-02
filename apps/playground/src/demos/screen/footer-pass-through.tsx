import { Button } from "@delacour/react-native-ui/button";
import { ListGroup } from "@delacour/react-native-ui/list-group";
import { Screen } from "@delacour/react-native-ui/screen";
import { type ReactElement, useState } from "react";
import { View } from "react-native";
import type { DemoMeta } from "@/demos/types";

export const meta: DemoMeta = {
	title: "A footer that lets touches through",
	caption:
		"An `overlay` footer is as wide as the screen but only its children take touches, so a row showing beside a narrow pill can be tapped, and dragged from. `touchBandHeight` turns that off for a strip as tall as the pill, for a footer where a near miss should do nothing.",
	capture: { flow: true, frame: "device" },
};

/** As tall as the pill, so the band covers the rows beside it and nothing above it. */
const BAND_HEIGHT = 52;

const ROWS = Array.from({ length: 24 }, (_, index) => ({ id: `row-${index + 1}`, title: `Message ${index + 1}` }));

/**
 * A list under a pill narrower than the screen.
 *
 * Tap a row in the space beside the pill and the subtitle names it. Switch the
 * band on and the same tap lands on the footer instead.
 */
export function Demo(): ReactElement {
	const [lastTapped, setLastTapped] = useState("Nothing");
	const [hasBand, setHasBand] = useState(false);

	return (
		<Screen>
			<Screen.Navbar>
				<View className="min-w-0 flex-1">
					<Screen.Navbar.Title>Messages</Screen.Navbar.Title>
					<Screen.Navbar.Subtitle testID="last-tapped">{`${lastTapped} tapped`}</Screen.Navbar.Subtitle>
				</View>
			</Screen.Navbar>

			<Screen.ScrollArea>
				<ListGroup>
					{ROWS.map((row) => (
						<ListGroup.Item key={row.id} onPress={() => setLastTapped(row.title)} testID={row.id}>
							<ListGroup.ItemContent>
								<ListGroup.ItemTitle>{row.title}</ListGroup.ItemTitle>
							</ListGroup.ItemContent>
						</ListGroup.Item>
					))}
				</ListGroup>
			</Screen.ScrollArea>

			<Screen.Footer touchBandHeight={hasBand ? BAND_HEIGHT : 0}>
				<View className="flex-row self-center rounded-full border border-border bg-card p-1" style={{ elevation: 6 }}>
					<Button onPress={() => setHasBand((current) => !current)} testID="toggle-band" variant="ghost">
						{hasBand ? "Band on" : "Band off"}
					</Button>
				</View>
			</Screen.Footer>
		</Screen>
	);
}
