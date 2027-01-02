import { NavigationBackProvider } from "@delacour/react-native-ui/hooks/use-navigation-back";
import { Screen } from "@delacour/react-native-ui/screen";
import { Text } from "@delacour/react-native-ui/text";
import { type ReactElement, useState } from "react";
import type { DemoMeta } from "@/demos/types";

export const meta: DemoMeta = {
	title: "No border",
	caption:
		"`hasBorder={false}` removes the bar's bottom line, so the bar and the page read as one surface. The back button has no `onPress`: it calls the app's own back, handed over once as `DelacourProvider`'s `onBack`.",
	capture: { frame: "device" },
};

/**
 * A quiet page under a bar with no line.
 *
 * An app hands its router over at the root, `<DelacourProvider onBack={() => router.back()}>`.
 * The provider here stands in for that, and counts instead of navigating.
 */
export function Demo(): ReactElement {
	const [backs, setBacks] = useState(0);

	return (
		<NavigationBackProvider onBack={() => setBacks((count) => count + 1)}>
			<Screen>
				<Screen.Navbar hasBorder={false}>
					<Screen.Navbar.BackButton testID="back">
						<Screen.Navbar.Title>About</Screen.Navbar.Title>
					</Screen.Navbar.BackButton>
				</Screen.Navbar>

				<Screen.ScrollArea contentContainerClassName="gap-4">
					<Text.Header>Made in small batches</Text.Header>
					<Text.Paragraph>
						Every cup is thrown by hand, fired twice and checked before it leaves the studio. No two are the same.
					</Text.Paragraph>
					<Text.Caption testID="backs">
						{backs === 0 ? "Press back to see it reach the app." : `Back pressed ${backs} times.`}
					</Text.Caption>
				</Screen.ScrollArea>
			</Screen>
		</NavigationBackProvider>
	);
}
