import { Button } from "@delacour/react-native-ui/button";
import { Icon } from "@delacour/react-native-ui/icon";
import { IconMagnifyingGlass } from "@delacour/react-native-ui/icons/central";
import { ListGroup } from "@delacour/react-native-ui/list-group";
import { Screen } from "@delacour/react-native-ui/screen";
import type { ReactElement } from "react";
import type { DemoMeta } from "@/demos/types";

export const meta: DemoMeta = {
	title: "A bar that hides",
	caption:
		"With `hideOnScroll` the bar slides away as the list scrolls down and returns on a small scroll up, from anywhere in it. The status bar stays covered. It never hides while a screen reader is on, and fades instead of sliding under Reduce Motion.",
	capture: { flow: true, frame: "device" },
};

const ARTICLES = Array.from({ length: 30 }, (_, index) => ({
	description: `${(index % 7) + 2} minute read`,
	id: `article-${index + 1}`,
	title: `Article ${index + 1}`,
}));

/**
 * A long list that takes the whole screen while it is being read.
 *
 * The bar moves and nothing else does: the list's first row starts where it
 * always did, so no content jumps when the bar leaves or returns.
 */
export function Demo(): ReactElement {
	return (
		<Screen>
			<Screen.Navbar
				actions={
					<Button accessibilityLabel="Search" size="icon-sm" variant="secondary">
						<Icon icon={IconMagnifyingGlass} />
					</Button>
				}
				hideOnScroll
				testID="navbar"
			>
				<Screen.Navbar.Title>Reading list</Screen.Navbar.Title>
			</Screen.Navbar>

			<Screen.ScrollArea testID="list">
				<ListGroup>
					{ARTICLES.map((article) => (
						<ListGroup.Item key={article.id}>
							<ListGroup.ItemContent>
								<ListGroup.ItemTitle>{article.title}</ListGroup.ItemTitle>
								<ListGroup.ItemDescription>{article.description}</ListGroup.ItemDescription>
							</ListGroup.ItemContent>
						</ListGroup.Item>
					))}
				</ListGroup>
			</Screen.ScrollArea>
		</Screen>
	);
}
