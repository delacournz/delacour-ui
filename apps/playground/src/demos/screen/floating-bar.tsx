import { Button } from "@delacour/react-native-ui/button";
import { Icon } from "@delacour/react-native-ui/icon";
import { IconArrowUp, IconBell, IconHome, IconUser } from "@delacour/react-native-ui/icons/central";
import { Input } from "@delacour/react-native-ui/input";
import { ListGroup } from "@delacour/react-native-ui/list-group";
import { SCREEN_CHAT_INPUT_NATIVE_ID, Screen, useScreen } from "@delacour/react-native-ui/screen";
import { Text } from "@delacour/react-native-ui/text";
import { type ReactElement, useState } from "react";
import { View } from "react-native";
import Animated, {
	type SharedValue,
	useAnimatedReaction,
	useAnimatedStyle,
	useDerivedValue,
	useSharedValue,
	withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { DemoMeta } from "@/demos/types";

export const meta: DemoMeta = {
	title: "A bar outside every screen",
	caption:
		"A tab bar drawn once, over the screens rather than in one. `Screen.BottomInsetProvider` publishes what it occupies, so each screen's list, footer and fade clear it, and follow it on the UI thread when it slides away on scroll. Open the keyboard in the chat and the composer sits on the keyboard, with no gap for the bar behind it.",
	capture: { flow: true, frame: "device" },
};

const TABS = [
	{ icon: IconHome, id: "feed", label: "Feed" },
	{ icon: IconBell, id: "chat", label: "Chat" },
	{ icon: IconUser, id: "form", label: "Profile" },
] as const;

type TabId = (typeof TABS)[number]["id"];

/** The pill, and the gap it floats at above the safe area. */
const BAR_HEIGHT = 50;
const BAR_GAP = 12;

/** How far a scroll goes one way before the bar answers it, so a resting finger does not flicker it. */
const TURN_DISTANCE = 12;

const STORIES = Array.from({ length: 30 }, (_, index) => ({ id: `story-${index + 1}`, title: `Story ${index + 1}` }));

const MESSAGES = Array.from({ length: 24 }, (_, index) => ({
	body: index % 3 === 0 ? "A longer message, one that wraps onto a second line." : "A short message",
	id: `message-${index + 1}`,
	isMine: index % 2 === 1,
}));

const FIELDS = ["Name", "Company", "Role", "Email", "Phone", "City", "Country", "Website"];

/** The composer row's height, which the chat is also given so its first layout already clears it. */
const COMPOSER_HEIGHT = 44;

/**
 * Hides the bar while the screen scrolls down, and brings it back on the way up.
 *
 * The last bar's height of the list is left alone. Hiding the bar shortens the
 * list there, which moves the offset back, and reading that as a scroll up would
 * bring the bar straight back.
 */
function HideBarOnScroll({ hidden }: { hidden: SharedValue<number> }): null {
	const { contentHeight, layoutHeight, scrollY } = useScreen();
	const turn = useSharedValue(0);
	const isHidden = useSharedValue(false);

	useAnimatedReaction(
		() => scrollY.value,
		(y) => {
			const setHidden = (next: boolean) => {
				if (isHidden.value === next) return;
				isHidden.value = next;
				hidden.value = withTiming(next ? 1 : 0, { duration: 220 });
			};
			const end = contentHeight.value - layoutHeight.value - BAR_HEIGHT - BAR_GAP;

			if (y <= 0) {
				turn.value = 0;
				setHidden(false);
				return;
			}
			if (y >= end) return;

			turn.value = isHidden.value ? Math.max(turn.value, y) : Math.min(turn.value, y);
			if (Math.abs(y - turn.value) < TURN_DISTANCE) return;
			turn.value = y;
			setHidden(!isHidden.value);
		}
	);

	return null;
}

function Feed({ hidden }: { hidden: SharedValue<number> }): ReactElement {
	return (
		<Screen>
			<Screen.Navbar>
				<Screen.Navbar.Title>Feed</Screen.Navbar.Title>
			</Screen.Navbar>
			<Screen.ScrollArea testID="feed">
				<ListGroup>
					{STORIES.map((story) => (
						<ListGroup.Item key={story.id} testID={story.id}>
							<ListGroup.ItemContent>
								<ListGroup.ItemTitle>{story.title}</ListGroup.ItemTitle>
							</ListGroup.ItemContent>
						</ListGroup.Item>
					))}
				</ListGroup>
			</Screen.ScrollArea>
			<Screen.ScrollShadow />
			<HideBarOnScroll hidden={hidden} />
		</Screen>
	);
}

function Chat(): ReactElement {
	return (
		<Screen>
			<Screen.Navbar placement="static">
				<Screen.Navbar.Title>Chat</Screen.Navbar.Title>
			</Screen.Navbar>
			<Screen.Content textInputNativeID={SCREEN_CHAT_INPUT_NATIVE_ID}>
				<Screen.ChatList
					className="flex-1"
					composerBaseHeight={COMPOSER_HEIGHT}
					data={MESSAGES}
					keyExtractor={(message) => message.id}
					renderItem={({ item }) => (
						<View className={`py-1 ${item.isMine ? "items-end" : "items-start"}`} testID={item.id}>
							<View className="max-w-[80%] rounded-2xl bg-secondary px-3 py-2">
								<Text className="text-secondary-foreground">{item.body}</Text>
							</View>
						</View>
					)}
				/>
			</Screen.Content>
			<Screen.Footer contentClassName="w-full max-w-lg self-center" sticky testID="composer">
				<View className="flex-row items-center gap-2" style={{ height: COMPOSER_HEIGHT }}>
					<View className="flex-1">
						<Input nativeID={SCREEN_CHAT_INPUT_NATIVE_ID} placeholder="Message" testID="composer-input" />
					</View>
					<Button accessibilityLabel="Send" size="icon-md">
						<Icon icon={IconArrowUp} />
					</Button>
				</View>
			</Screen.Footer>
		</Screen>
	);
}

function Form(): ReactElement {
	return (
		<Screen>
			<Screen.Navbar>
				<Screen.Navbar.Title>Profile</Screen.Navbar.Title>
			</Screen.Navbar>
			<Screen.ScrollArea contentContainerClassName="gap-4" keyboardAware testID="form">
				{FIELDS.map((field) => (
					<View className="gap-2" key={field}>
						<Text>{field}</Text>
						<Input accessibilityLabel={field} testID={`field-${field.toLowerCase()}`} />
					</View>
				))}
			</Screen.ScrollArea>
			<Screen.ScrollShadow />
		</Screen>
	);
}

/**
 * A navigator's layout in miniature: one screen at a time, and a floating bar
 * drawn over whichever it is.
 *
 * No screen knows the bar is there. `hidden` runs 0 to 1 as it slides away, and
 * one derived value turns that into the height every screen reads.
 */
export function Demo(): ReactElement {
	const [tab, setTab] = useState<TabId>("feed");
	const { bottom } = useSafeAreaInsets();
	const hidden = useSharedValue(0);
	const occupied = BAR_HEIGHT + BAR_GAP + bottom;

	const height = useDerivedValue(() => occupied * (1 - hidden.value));
	const barStyle = useAnimatedStyle(() => ({ transform: [{ translateY: occupied * hidden.value }] }));

	function select(next: TabId): void {
		hidden.value = withTiming(0, { duration: 220 });
		setTab(next);
	}

	return (
		<View className="flex-1">
			<Screen.BottomInsetProvider height={height}>
				{tab === "feed" ? <Feed hidden={hidden} /> : null}
				{tab === "chat" ? <Chat /> : null}
				{tab === "form" ? <Form /> : null}
			</Screen.BottomInsetProvider>

			<Animated.View
				className="absolute right-0 bottom-0 left-0 items-center"
				pointerEvents="box-none"
				style={[{ paddingBottom: BAR_GAP + bottom }, barStyle]}
			>
				<View
					className="flex-row items-center gap-1 rounded-full border border-border bg-card px-1"
					style={{ height: BAR_HEIGHT }}
					testID="floating-bar"
				>
					{TABS.map((item) => (
						<Button
							accessibilityLabel={item.label}
							accessibilityState={{ selected: tab === item.id }}
							key={item.id}
							onPress={() => select(item.id)}
							size="icon-md"
							testID={`bar-${item.id}`}
							variant={tab === item.id ? "secondary" : "ghost"}
						>
							<Icon icon={item.icon} />
						</Button>
					))}
				</View>
			</Animated.View>
		</View>
	);
}
