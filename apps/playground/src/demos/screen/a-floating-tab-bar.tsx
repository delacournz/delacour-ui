import { Button } from "@delacour/react-native-ui/button";
import { Icon } from "@delacour/react-native-ui/icon";
import { IconBell, IconHome, IconMagnifyingGlass, IconUser } from "@delacour/react-native-ui/icons/central";
import { ListGroup } from "@delacour/react-native-ui/list-group";
import { Screen } from "@delacour/react-native-ui/screen";
import { type ReactElement, useState } from "react";
import { View } from "react-native";
import type { DemoMeta } from "@/demos/types";

export const meta: DemoMeta = {
	title: "A floating tab bar",
	caption:
		"A long list under an overlay footer holding a floating pill. `Screen.ScrollShadow` anchors its fade at the footer's top edge — content, padding and the safe-area inset — and paints solid beneath it, so rows dissolve above the bar and never show past its rounded ends.",
	capture: { flow: true, frame: "device" },
};

const TABS = [
	{ icon: IconHome, id: "home", label: "Home" },
	{ icon: IconMagnifyingGlass, id: "search", label: "Search" },
	{ icon: IconBell, id: "activity", label: "Activity" },
	{ icon: IconUser, id: "profile", label: "Profile" },
] as const;

type TabId = (typeof TABS)[number]["id"];

const ROWS = Array.from({ length: 24 }, (_, index) => ({
	description: `Posted ${index + 1} hours ago`,
	id: `story-${index + 1}`,
	title: `Story ${index + 1}`,
}));

/**
 * A feed that runs well past the screen, under a tab bar floating over it.
 *
 * The footer is an `overlay`, so it draws no backing and the list scrolls under
 * it. The shadow is mounted before the footer — paint order is source order —
 * and does the backing's job: solid from the screen edge to the footer's top
 * edge, fading above it. A pill is mostly transparent corner, which is exactly
 * where a fade anchored any lower would show.
 */
export function Demo(): ReactElement {
	const [tab, setTab] = useState<TabId>("home");

	return (
		<Screen>
			<Screen.Navbar>
				<Screen.Navbar.Title>Feed</Screen.Navbar.Title>
			</Screen.Navbar>

			<Screen.ScrollArea>
				<ListGroup>
					{ROWS.map((row) => (
						<ListGroup.Item key={row.id}>
							<ListGroup.ItemContent>
								<ListGroup.ItemTitle>{row.title}</ListGroup.ItemTitle>
								<ListGroup.ItemDescription>{row.description}</ListGroup.ItemDescription>
							</ListGroup.ItemContent>
						</ListGroup.Item>
					))}
				</ListGroup>
			</Screen.ScrollArea>

			<Screen.ScrollShadow />

			<Screen.Footer>
				<View className="flex-row gap-1 self-center rounded-full border border-border bg-card p-1">
					{TABS.map((item) => (
						<Button
							accessibilityLabel={item.label}
							accessibilityState={{ selected: tab === item.id }}
							key={item.id}
							onPress={() => setTab(item.id)}
							size="icon-md"
							testID={`tab-${item.id}`}
							variant={tab === item.id ? "secondary" : "ghost"}
						>
							<Icon icon={item.icon} />
						</Button>
					))}
				</View>
			</Screen.Footer>
		</Screen>
	);
}
