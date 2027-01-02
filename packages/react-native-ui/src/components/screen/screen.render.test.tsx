import { afterEach, beforeEach, describe, expect, jest, test } from "@jest/globals";
import type { ReactElement, ReactNode } from "react";
import { AccessibilityInfo, Platform, Text, type ViewStyle } from "react-native";
import { useReanimatedKeyboardAnimation } from "react-native-keyboard-controller";
import {
	type DerivedValue,
	getAnimatedStyle as getAnimatedStyleUntyped,
	type SharedValue,
	useSharedValue,
} from "react-native-reanimated";
import { SafeAreaInsetsContext } from "react-native-safe-area-context";
import { resetAnnouncer } from "../../hooks/use-announce";
import { LabelsProvider } from "../../hooks/use-labels";
import { resetScreenReaderStore } from "../../hooks/use-looping-motion";
import { NavigationBackProvider } from "../../hooks/use-navigation-back";
import { useScreenBottomEdge } from "../../hooks/use-screen-bottom-edge";
import { useScreenBottomInset } from "../../hooks/use-screen-bottom-inset";
import { act, fireEvent, renderWithProviders, screen, waitFor } from "../../test/render";
import { Button } from "../button";
import { Screen } from "./screen";
import { type ScreenContextValue, useScreen } from "./screen.context";
import { SCREEN_FLOATING_BOTTOM_GAP, SCREEN_FOOTER_PADDING } from "./screen.variants";

const tap = (name: string) => fireEvent(screen.getByRole("button", { name }), "accessibilityTap");

function Basic(): ReactElement {
	return (
		<Screen>
			<Screen.Navbar>
				<Screen.Navbar.BackButton onPress={() => undefined}>
					<Screen.Navbar.Title>Inbox</Screen.Navbar.Title>
				</Screen.Navbar.BackButton>
			</Screen.Navbar>
			<Screen.Content>
				<Text>Body copy</Text>
			</Screen.Content>
		</Screen>
	);
}

describe("Screen", () => {
	// A form sheet on iOS resizes a scroll view it finds beside the screen's root, or down the chain of
	// first children. Jest has no native tree, so this holds the two props that keep it from being found.
	test("keeps its parts inside a native root, behind an empty first child", async () => {
		await renderWithProviders(
			<Screen testID="root">
				<Text>Body copy</Text>
			</Screen>
		);
		const root = screen.getByTestId("root");
		expect(root.props.collapsable).toBe(false);
		const [first] = root.children;
		if (!first || typeof first === "string") throw new Error("no view before the screen's parts");
		expect(first.props.collapsable).toBe(false);
		expect(first.children).toHaveLength(0);
	});

	test("renders its navbar and content", async () => {
		await renderWithProviders(<Basic />);
		expect(screen.getByRole("header", { name: "Inbox" })).toBeOnTheScreen();
		expect(screen.getByText("Body copy")).toBeOnTheScreen();
	});

	test("the title and subtitle render their text", async () => {
		await renderWithProviders(
			<Screen>
				<Screen.Navbar>
					<Screen.Navbar.Title>Inbox</Screen.Navbar.Title>
					<Screen.Navbar.Subtitle>12 unread</Screen.Navbar.Subtitle>
				</Screen.Navbar>
			</Screen>
		);
		expect(screen.getByRole("header", { name: "Inbox" })).toBeOnTheScreen();
		expect(screen.getByText("12 unread")).toBeOnTheScreen();
		expect(screen.queryByRole("header", { name: "12 unread" })).not.toBeOnTheScreen();
	});

	test("a non-string title is passed through untouched", async () => {
		await renderWithProviders(
			<Screen>
				<Screen.Navbar>
					<Screen.Navbar.Title>
						<Text>Custom title</Text>
					</Screen.Navbar.Title>
				</Screen.Navbar>
			</Screen>
		);
		expect(screen.getByText("Custom title")).toBeOnTheScreen();
	});

	test("navbar actions and center slots render", async () => {
		await renderWithProviders(
			<Screen>
				<Screen.Navbar actions={<Text>Actions</Text>} center={<Text>Center</Text>} />
			</Screen>
		);
		expect(screen.getByText("Actions")).toBeOnTheScreen();
		expect(screen.getByText("Center")).toBeOnTheScreen();
	});

	test("header and footer children render", async () => {
		await renderWithProviders(
			<Screen>
				<Screen.Header>
					<Text>Heading</Text>
				</Screen.Header>
				<Screen.Footer>
					<Text>Footer note</Text>
				</Screen.Footer>
			</Screen>
		);
		expect(screen.getByText("Heading")).toBeOnTheScreen();
		expect(screen.getByText("Footer note")).toBeOnTheScreen();
	});

	/** `pointerEvents` on every view from the footer's content out to the footer itself. */
	const footerPointerEvents = (): unknown[] => {
		const values: unknown[] = [];
		let node = screen.getByText("Footer note").parent;
		while (node) {
			values.push(node.props.pointerEvents);
			if (node.props.testID === "footer") return values;
			node = node.parent;
		}
		throw new Error("the text is not inside the footer");
	};

	test("an overlay footer passes touches through each of its own boxes", async () => {
		await renderWithProviders(
			<Screen>
				<Screen.Footer testID="footer">
					<Text>Footer note</Text>
				</Screen.Footer>
			</Screen>
		);
		const values = footerPointerEvents();
		expect(values.length).toBeGreaterThanOrEqual(4);
		expect(values.every((value) => value === "box-none")).toBe(true);
	});

	test("a static footer keeps taking its own touches", async () => {
		await renderWithProviders(
			<Screen>
				<Screen.Footer placement="static" testID="footer">
					<Text>Footer note</Text>
				</Screen.Footer>
			</Screen>
		);
		expect(footerPointerEvents().every((value) => value === undefined)).toBe(true);
	});

	test("a caller's pointerEvents wins on the footer itself", async () => {
		await renderWithProviders(
			<Screen>
				<Screen.Footer pointerEvents="none" testID="footer">
					<Text>Footer note</Text>
				</Screen.Footer>
			</Screen>
		);
		expect(screen.getByTestId("footer", { includeHiddenElements: true }).props.pointerEvents).toBe("none");
	});

	test("touchBandHeight adds a band that takes touches, and only to an overlay footer", async () => {
		const band = () => screen.queryByTestId("footer-touch-band", { includeHiddenElements: true });
		const view = await renderWithProviders(
			<Screen>
				<Screen.Footer testID="footer">
					<Text>Footer note</Text>
				</Screen.Footer>
			</Screen>
		);
		expect(band()).toBeNull();

		await view.rerender(
			<Screen>
				<Screen.Footer testID="footer" touchBandHeight={44}>
					<Text>Footer note</Text>
				</Screen.Footer>
			</Screen>
		);
		expect(band()?.props.pointerEvents).toBeUndefined();
		expect(band()).toHaveStyle({ height: 44 + SCREEN_FLOATING_BOTTOM_GAP });

		await view.rerender(
			<Screen>
				<Screen.Footer placement="static" testID="footer" touchBandHeight={44}>
					<Text>Footer note</Text>
				</Screen.Footer>
			</Screen>
		);
		expect(band()).toBeNull();
	});

	test("a footer publishes its keyboardOffset on the screen context, and clears it when it unmounts", async () => {
		const captured: { context: ScreenContextValue | null } = { context: null };
		function Probe(): null {
			captured.context = useScreen();
			return null;
		}
		const view = await renderWithProviders(
			<Screen>
				<Probe />
				<Screen.Footer keyboardOffset={44} sticky>
					<Text>Footer note</Text>
				</Screen.Footer>
			</Screen>
		);
		expect(captured.context?.footer.keyboardOffset.value).toBe(44);

		await view.rerender(
			<Screen>
				<Probe />
			</Screen>
		);
		expect(captured.context?.footer.keyboardOffset.value).toBe(0);
	});

	test("a footer that is not sticky publishes no keyboardOffset, because it does not lift", async () => {
		const captured: { context: ScreenContextValue | null } = { context: null };
		function Probe(): null {
			captured.context = useScreen();
			return null;
		}
		await renderWithProviders(
			<Screen>
				<Probe />
				<Screen.Footer keyboardOffset={44}>
					<Text>Footer note</Text>
				</Screen.Footer>
			</Screen>
		);
		expect(captured.context?.footer.keyboardOffset.value).toBe(0);
	});

	test("a keyboard-aware scroll area clears a footer's keyboardOffset as well as the footer", async () => {
		const clearance = () => screen.getByTestId("form").props.bottomOffset;
		function Form({ keyboardOffset }: { keyboardOffset?: number }): ReactElement {
			return (
				<Screen>
					<Screen.ScrollArea keyboardAware testID="form">
						<Text>Field</Text>
					</Screen.ScrollArea>
					<Screen.Footer keyboardOffset={keyboardOffset} sticky>
						<Text>Footer note</Text>
					</Screen.Footer>
				</Screen>
			);
		}
		const view = await renderWithProviders(<Form />);
		const base = clearance();

		await view.rerender(<Form keyboardOffset={44} />);
		expect(clearance()).toBe(base + 44);
	});

	test("a Screen.View renders its children", async () => {
		await renderWithProviders(
			<Screen>
				<Screen.View>
					<Text>Static body</Text>
				</Screen.View>
			</Screen>
		);
		expect(screen.getByText("Static body")).toBeOnTheScreen();
	});
});

/**
 * Reanimated's own `getAnimatedStyle`, typed. Its published types resolve to the
 * web build's stub, which takes nothing and returns `void`; the native build the
 * jest preset loads takes the rendered node and returns its live animated style.
 */
const getAnimatedStyle = getAnimatedStyleUntyped as unknown as (
	node: ReturnType<typeof screen.getByTestId>
) => ViewStyle;

describe("Screen.ScrollShadow", () => {
	const INSETS = { bottom: 34, left: 0, right: 0, top: 0 };
	const CONTENT = 58;

	/** Lays the footer's measured content box out at `height`, as the native layout pass would. */
	async function layoutFooterContent(height: number): Promise<void> {
		let node = screen.getByText("Footer note").parent;
		while (node && node.props.onLayout === undefined) node = node.parent;
		if (!node) throw new Error("no measured footer box");
		await fireEvent(node, "layout", { nativeEvent: { layout: { height, width: 390, x: 0, y: 0 } } });
	}

	function Shadowed({ footer }: { footer?: "overlay" | "static" }): ReactElement {
		return (
			<SafeAreaInsetsContext.Provider value={INSETS}>
				<Screen>
					<Screen.ScrollShadow color="#ffffff" testID="shadow" />
					{footer ? (
						<Screen.Footer placement={footer}>
							<Text>Footer note</Text>
						</Screen.Footer>
					) : null}
				</Screen>
			</SafeAreaInsetsContext.Provider>
		);
	}

	test("anchors the bottom fade at an overlay footer's top edge: content, padding and the inset", async () => {
		await renderWithProviders(<Shadowed footer="overlay" />);
		await layoutFooterContent(CONTENT);

		const anchor = CONTENT + SCREEN_FOOTER_PADDING + SCREEN_FLOATING_BOTTOM_GAP + INSETS.bottom;
		await waitFor(() => expect(getAnimatedStyle(screen.getByTestId("shadow-bottom")).bottom).toBe(anchor));
	});

	test("paints solid under an overlay footer, from the screen edge to the fade", async () => {
		await renderWithProviders(<Shadowed footer="overlay" />);
		await layoutFooterContent(CONTENT);

		const anchor = CONTENT + SCREEN_FOOTER_PADDING + SCREEN_FLOATING_BOTTOM_GAP + INSETS.bottom;
		await waitFor(() => {
			const fill = getAnimatedStyle(screen.getByTestId("shadow-fill"));
			expect(fill.bottom).toBe(0);
			expect(fill.height).toBeGreaterThanOrEqual(anchor);
		});
	});

	test("anchors at a static footer's top edge too, and leaves its backing unpainted", async () => {
		await renderWithProviders(<Shadowed footer="static" />);
		await layoutFooterContent(CONTENT);

		const anchor = CONTENT + SCREEN_FOOTER_PADDING + SCREEN_FLOATING_BOTTOM_GAP + INSETS.bottom;
		await waitFor(() => expect(getAnimatedStyle(screen.getByTestId("shadow-bottom")).bottom).toBe(anchor));
		await waitFor(() => expect(getAnimatedStyle(screen.getByTestId("shadow-fill")).height).toBe(0));
	});

	/** A scroll area laid out at `layout` tall around `content` points of rows, with no scroll event. */
	async function layoutScrollArea(layout: number, content: number): Promise<void> {
		const area = screen.getByTestId("body");
		await fireEvent(area, "layout", { nativeEvent: { layout: { height: layout, width: 390, x: 0, y: 0 } } });
		await fireEvent(area, "contentSizeChange", 390, content);
	}

	function Bodied(): ReactElement {
		return (
			<SafeAreaInsetsContext.Provider value={INSETS}>
				<Screen>
					<Screen.ScrollArea testID="body">
						<Text>Rows</Text>
					</Screen.ScrollArea>
					<Screen.ScrollShadow color="#ffffff" testID="shadow" />
					<Screen.Footer>
						<Text>Footer note</Text>
					</Screen.Footer>
				</Screen>
			</SafeAreaInsetsContext.Provider>
		);
	}

	test("draws the bottom fade and its fill at rest when the content overflows, before any scroll", async () => {
		await renderWithProviders(<Bodied />);
		await layoutFooterContent(CONTENT);
		await layoutScrollArea(800, 2000);

		await waitFor(() => expect(getAnimatedStyle(screen.getByTestId("shadow-bottom")).opacity).toBe(1));
		await waitFor(() => expect(getAnimatedStyle(screen.getByTestId("shadow-fill")).opacity).toBe(1));
	});

	test("draws nothing at rest when the content fits", async () => {
		await renderWithProviders(<Bodied />);
		await layoutFooterContent(CONTENT);
		await layoutScrollArea(800, 600);

		await waitFor(() => expect(getAnimatedStyle(screen.getByTestId("shadow-bottom")).opacity).toBe(0));
		await waitFor(() => expect(getAnimatedStyle(screen.getByTestId("shadow-fill")).opacity).toBe(0));
	});

	/** Two pages of one Screen, as a pager mounts them: only `active` is on screen. */
	function Paged({ active }: { active: "a" | "b" }): ReactElement {
		return (
			<SafeAreaInsetsContext.Provider value={INSETS}>
				<Screen>
					<Screen.ScrollArea isActive={active === "a"} testID="page-a">
						<Text>Page A</Text>
					</Screen.ScrollArea>
					<Screen.ScrollArea isActive={active === "b"} testID="page-b">
						<Text>Page B</Text>
					</Screen.ScrollArea>
					<Screen.ScrollShadow color="#ffffff" testID="shadow" />
					<Screen.Footer>
						<Text>Footer note</Text>
					</Screen.Footer>
				</Screen>
			</SafeAreaInsetsContext.Provider>
		);
	}

	async function layoutPage(id: string, layout: number, content: number): Promise<void> {
		const page = screen.getByTestId(id);
		await fireEvent(page, "layout", { nativeEvent: { layout: { height: layout, width: 390, x: 0, y: 0 } } });
		await fireEvent(page, "contentSizeChange", 390, content);
	}

	test("an inactive scrollable does not overwrite the active one's sizes", async () => {
		await renderWithProviders(<Paged active="a" />);
		await layoutFooterContent(CONTENT);
		await layoutPage("page-a", 800, 2000);
		await layoutPage("page-b", 800, 600);

		await waitFor(() => expect(getAnimatedStyle(screen.getByTestId("shadow-bottom")).opacity).toBe(1));
	});

	test("a scrollable that becomes active publishes the sizes it measured while inactive", async () => {
		const view = await renderWithProviders(<Paged active="a" />);
		await layoutFooterContent(CONTENT);
		await layoutPage("page-a", 800, 2000);
		await layoutPage("page-b", 800, 600);

		await view.rerender(<Paged active="b" />);
		await waitFor(() => expect(getAnimatedStyle(screen.getByTestId("shadow-bottom")).opacity).toBe(0));

		await view.rerender(<Paged active="a" />);
		await waitFor(() => expect(getAnimatedStyle(screen.getByTestId("shadow-bottom")).opacity).toBe(1));
	});

	test("still calls the caller's own onLayout and onContentSizeChange", async () => {
		const onLayout = jest.fn();
		const onContentSizeChange = jest.fn();
		await renderWithProviders(
			<Screen>
				<Screen.ScrollArea onContentSizeChange={onContentSizeChange} onLayout={onLayout} testID="body">
					<Text>Rows</Text>
				</Screen.ScrollArea>
			</Screen>
		);
		await layoutScrollArea(800, 2000);

		expect(onLayout).toHaveBeenCalledTimes(1);
		expect(onContentSizeChange).toHaveBeenCalledWith(390, 2000);
	});

	test("sits on the screen edge with no footer", async () => {
		await renderWithProviders(<Shadowed />);
		await waitFor(() => expect(getAnimatedStyle(screen.getByTestId("shadow-bottom")).bottom).toBe(0));
		await waitFor(() => expect(getAnimatedStyle(screen.getByTestId("shadow-fill")).height).toBe(0));
	});
});

describe("Screen.Navbar.BackButton", () => {
	test("is a button named Back by default and calls onPress", async () => {
		const onPress = jest.fn();
		await renderWithProviders(
			<Screen>
				<Screen.Navbar>
					<Screen.Navbar.BackButton onPress={onPress} />
				</Screen.Navbar>
			</Screen>
		);
		await tap("Back");
		expect(onPress).toHaveBeenCalledTimes(1);
	});

	test("accessibilityLabel overrides the name", async () => {
		await renderWithProviders(
			<Screen>
				<Screen.Navbar>
					<Screen.Navbar.BackButton accessibilityLabel="Close" glyph="close" onPress={() => undefined} />
				</Screen.Navbar>
			</Screen>
		);
		expect(screen.getByRole("button", { name: "Close" })).toBeOnTheScreen();
		expect(screen.queryByRole("button", { name: "Back" })).not.toBeOnTheScreen();
	});

	test("onBeforeBack returning false vetoes onPress", async () => {
		const onPress = jest.fn();
		const onBeforeBack = jest.fn(() => false);
		await renderWithProviders(
			<Screen>
				<Screen.Navbar>
					<Screen.Navbar.BackButton onBeforeBack={onBeforeBack} onPress={onPress} />
				</Screen.Navbar>
			</Screen>
		);
		await tap("Back");
		expect(onBeforeBack).toHaveBeenCalledTimes(1);
		expect(onPress).not.toHaveBeenCalled();
	});

	test("onBeforeBack returning true lets onPress through", async () => {
		const onPress = jest.fn();
		await renderWithProviders(
			<Screen>
				<Screen.Navbar>
					<Screen.Navbar.BackButton onBeforeBack={() => true} onPress={onPress} />
				</Screen.Navbar>
			</Screen>
		);
		await tap("Back");
		expect(onPress).toHaveBeenCalledTimes(1);
	});

	test("a disabled back button does not call onPress", async () => {
		const onPress = jest.fn();
		await renderWithProviders(
			<Screen>
				<Screen.Navbar>
					<Screen.Navbar.BackButton disabled onPress={onPress} />
				</Screen.Navbar>
			</Screen>
		);
		expect(screen.getByRole("button", { name: "Back" })).toBeDisabled();
		await tap("Back");
		expect(onPress).not.toHaveBeenCalled();
	});
});

describe("Screen.Loading", () => {
	test("shows its title, and a back button only when onBack is given", async () => {
		const onBack = jest.fn();
		await renderWithProviders(<Screen.Loading onBack={onBack} title="Inbox" />);
		expect(screen.getByRole("header", { name: "Inbox" })).toBeOnTheScreen();
		await tap("Back");
		expect(onBack).toHaveBeenCalledTimes(1);
	});

	test("without onBack there is no back button", async () => {
		await renderWithProviders(<Screen.Loading title="Inbox" />);
		expect(screen.getByRole("header", { name: "Inbox" })).toBeOnTheScreen();
		expect(screen.queryByRole("button", { name: "Back" })).not.toBeOnTheScreen();
	});

	test("showNavbar={false} drops the navbar", async () => {
		await renderWithProviders(<Screen.Loading onBack={() => undefined} showNavbar={false} title="Inbox" />);
		expect(screen.queryByText("Inbox")).not.toBeOnTheScreen();
		expect(screen.queryByRole("button", { name: "Back" })).not.toBeOnTheScreen();
	});
});

describe("Screen.Error", () => {
	test("shows the default title and the message", async () => {
		await renderWithProviders(<Screen.Error message="The request timed out." />);
		expect(screen.getByRole("header", { name: "Something went wrong" })).toBeOnTheScreen();
		expect(screen.getByText("The request timed out.")).toBeOnTheScreen();
	});

	test("a custom title replaces the default", async () => {
		await renderWithProviders(<Screen.Error message="Gone." title="Not found" />);
		expect(screen.getByRole("header", { name: "Not found" })).toBeOnTheScreen();
		expect(screen.queryByText("Something went wrong")).not.toBeOnTheScreen();
	});

	test("a retry action passed as children fires its callback", async () => {
		const onRetry = jest.fn();
		await renderWithProviders(
			<Screen.Error message="Offline.">
				<Button onPress={onRetry}>Try again</Button>
			</Screen.Error>
		);
		await tap("Try again");
		expect(onRetry).toHaveBeenCalledTimes(1);
	});

	test("onBack adds a working back button", async () => {
		const onBack = jest.fn();
		await renderWithProviders(<Screen.Error message="Offline." onBack={onBack} />);
		await tap("Back");
		expect(onBack).toHaveBeenCalledTimes(1);
	});

	test("without onBack there is no back button, and showNavbar={false} drops the navbar", async () => {
		await renderWithProviders(<Screen.Error message="Offline." />);
		expect(screen.queryByRole("button", { name: "Back" })).not.toBeOnTheScreen();
		await renderWithProviders(<Screen.Error message="Hidden." onBack={() => undefined} showNavbar={false} />);
		expect(screen.queryAllByRole("button", { name: "Back" })).toHaveLength(0);
	});
});

describe("scrolling bodies", () => {
	test("ScrollArea renders its children", async () => {
		await renderWithProviders(
			<Screen>
				<Screen.ScrollArea>
					<Text>Scrolled row</Text>
				</Screen.ScrollArea>
			</Screen>
		);
		expect(screen.getByText("Scrolled row")).toBeOnTheScreen();
	});

	test("ScrollArea renders its header", async () => {
		await renderWithProviders(
			<Screen>
				<Screen.ScrollArea header={<Text>Pinned header</Text>}>
					<Text>Row</Text>
				</Screen.ScrollArea>
			</Screen>
		);
		expect(screen.getByText("Pinned header")).toBeOnTheScreen();
		expect(screen.getByText("Row")).toBeOnTheScreen();
	});

	test("FlatList renders its items", async () => {
		await renderWithProviders(
			<Screen>
				<Screen.FlatList
					data={["Alpha", "Beta"]}
					keyExtractor={(item) => item}
					renderItem={({ item }) => <Text>{item}</Text>}
				/>
			</Screen>
		);
		expect(screen.getByText("Alpha")).toBeOnTheScreen();
		expect(screen.getByText("Beta")).toBeOnTheScreen();
	});

	test("SectionList renders its section headers and items", async () => {
		await renderWithProviders(
			<Screen>
				<Screen.SectionList
					keyExtractor={(item) => item}
					renderItem={({ item }) => <Text>{item}</Text>}
					renderSectionHeader={({ section }) => <Text>{section.title}</Text>}
					sections={[{ title: "Today", data: ["One", "Two"] }]}
				/>
			</Screen>
		);
		expect(screen.getByText("Today")).toBeOnTheScreen();
		expect(screen.getByText("One")).toBeOnTheScreen();
		expect(screen.getByText("Two")).toBeOnTheScreen();
	});
});

describe("parts outside a Screen", () => {
	let spy: ReturnType<typeof jest.spyOn>;

	beforeEach(() => {
		spy = jest.spyOn(console, "error").mockImplementation(() => undefined);
	});

	afterEach(() => {
		spy.mockRestore();
	});

	test("Navbar throws its documented error", async () => {
		await expect(renderWithProviders(<Screen.Navbar />)).rejects.toThrow(
			"Screen.Navbar must be rendered inside a <Screen>."
		);
	});

	test("Footer throws its documented error", async () => {
		await expect(renderWithProviders(<Screen.Footer />)).rejects.toThrow(
			"Screen.Footer must be rendered inside a <Screen>."
		);
	});

	test("View throws its documented error", async () => {
		await expect(renderWithProviders(<Screen.View />)).rejects.toThrow(
			"Screen.View must be rendered inside a <Screen>."
		);
	});
});

describe("Screen.Loading and Screen.Error announcements", () => {
	const originalOS = Platform.OS;
	const setPlatform = (os: string) => Object.defineProperty(Platform, "OS", { configurable: true, get: () => os });
	let announceSpy: ReturnType<typeof jest.spyOn>;
	let withOptionsSpy: ReturnType<typeof jest.spyOn>;

	beforeEach(() => {
		resetAnnouncer();
		announceSpy = jest.spyOn(AccessibilityInfo, "announceForAccessibility").mockImplementation(() => {});
		withOptionsSpy = jest.spyOn(AccessibilityInfo, "announceForAccessibilityWithOptions").mockImplementation(() => {});
		announceSpy.mockClear();
		withOptionsSpy.mockClear();
	});

	afterEach(() => {
		setPlatform(originalOS);
		jest.restoreAllMocks();
	});

	test("Loading is one busy progressbar named Loading, announced once on iOS", async () => {
		setPlatform("ios");
		await renderWithProviders(<Screen.Loading />);
		expect(screen.getAllByRole("progressbar")).toHaveLength(1);
		expect(screen.getByRole("progressbar", { name: "Loading" })).toBeBusy();
		expect(withOptionsSpy).toHaveBeenCalledTimes(1);
		expect(withOptionsSpy).toHaveBeenCalledWith("Loading", { queue: true });
	});

	test("Loading on Android announces once through the announcer, not a live region", async () => {
		setPlatform("android");
		await renderWithProviders(<Screen.Loading label="Loading inbox" />);
		expect(announceSpy).toHaveBeenCalledTimes(1);
		expect(announceSpy).toHaveBeenCalledWith("Loading inbox");
		expect(screen.getByRole("progressbar", { name: "Loading inbox" })).toBeOnTheScreen();
	});

	test("Loading announce={false} is silent", async () => {
		setPlatform("ios");
		await renderWithProviders(<Screen.Loading announce={false} />);
		expect(withOptionsSpy).not.toHaveBeenCalled();
	});

	test("Error is an alert announced assertively once, title then message", async () => {
		setPlatform("ios");
		await renderWithProviders(<Screen.Error message="The request timed out." />);
		expect(withOptionsSpy).toHaveBeenCalledTimes(1);
		expect(withOptionsSpy).toHaveBeenCalledWith("Something went wrong. The request timed out.", { queue: false });
		expect(JSON.stringify(screen.toJSON())).toContain('"accessibilityRole":"alert"');
	});

	test("Error on Android is announced once", async () => {
		setPlatform("android");
		await renderWithProviders(<Screen.Error message="Gone." title="Not found" />);
		expect(announceSpy).toHaveBeenCalledTimes(1);
		expect(announceSpy).toHaveBeenCalledWith("Not found. Gone.");
	});

	test("Error announce={false} is silent", async () => {
		setPlatform("ios");
		await renderWithProviders(<Screen.Error announce={false} message="Quiet." />);
		expect(withOptionsSpy).not.toHaveBeenCalled();
	});

	test("Loading settling into Error speaks only the error afterwards", async () => {
		setPlatform("ios");
		const view = await renderWithProviders(<Screen.Loading />);
		await view.rerender(<Screen.Error message="Offline." />);
		expect(withOptionsSpy).toHaveBeenCalledTimes(2);
		expect(withOptionsSpy).toHaveBeenLastCalledWith("Something went wrong. Offline.", { queue: false });
	});
});

describe("Screen labels", () => {
	const german = {
		back: "Zurück",
		loading: "Laden",
		errorTitle: "Etwas ist schiefgelaufen",
		errorAnnouncement: (title: string, message: string) => `${title} - ${message}`,
	};

	test("the root labels prop renames the back button", async () => {
		await renderWithProviders(
			<Screen labels={german}>
				<Screen.Navbar>
					<Screen.Navbar.BackButton onPress={() => undefined} />
				</Screen.Navbar>
			</Screen>
		);
		expect(screen.getByRole("button", { name: "Zurück" })).toBeOnTheScreen();
	});

	test("the provider's labels rename the back button, the spinner and the error", async () => {
		await renderWithProviders(
			<LabelsProvider labels={{ screen: german }}>
				<Screen>
					<Screen.Navbar>
						<Screen.Navbar.BackButton onPress={() => undefined} />
					</Screen.Navbar>
				</Screen>
				<Screen.Loading showNavbar={false} />
				<Screen.Error message="Offline." showNavbar={false} />
			</LabelsProvider>
		);
		expect(screen.getByRole("button", { name: "Zurück" })).toBeOnTheScreen();
		expect(screen.getByLabelText("Laden")).toBeOnTheScreen();
		expect(screen.getByText("Etwas ist schiefgelaufen")).toBeOnTheScreen();
	});

	test("Screen.Loading and Screen.Error inside a labelled screen speak its labels", async () => {
		await renderWithProviders(
			<Screen labels={german}>
				<Screen.Loading onBack={() => undefined} />
				<Screen.Error message="Offline." onBack={() => undefined} showNavbar={false} />
			</Screen>
		);
		expect(screen.getByLabelText("Laden")).toBeOnTheScreen();
		expect(screen.getByText("Etwas ist schiefgelaufen")).toBeOnTheScreen();
		expect(screen.getByRole("button", { name: "Zurück" })).toBeOnTheScreen();
	});

	test("Screen.Loading and Screen.Error take their own labels, and their navbar back button follows", async () => {
		await renderWithProviders(
			<>
				<Screen.Loading labels={german} onBack={() => undefined} />
				<Screen.Error labels={german} message="Offline." onBack={() => undefined} />
			</>
		);
		expect(screen.getAllByRole("button", { name: "Zurück" })).toHaveLength(2);
		expect(screen.getByLabelText("Laden")).toBeOnTheScreen();
		expect(screen.getByText("Etwas ist schiefgelaufen")).toBeOnTheScreen();
	});

	test("explicit props still win over labels", async () => {
		await renderWithProviders(
			<Screen labels={german}>
				<Screen.Navbar>
					<Screen.Navbar.BackButton accessibilityLabel="Close" onPress={() => undefined} />
				</Screen.Navbar>
			</Screen>
		);
		expect(screen.getByRole("button", { name: "Close" })).toBeOnTheScreen();
		expect(screen.queryByRole("button", { name: "Zurück" })).not.toBeOnTheScreen();

		await renderWithProviders(
			<>
				<Screen.Loading label="Syncing" labels={german} showNavbar={false} />
				<Screen.Error labels={german} message="Offline." showNavbar={false} title="Not found" />
			</>
		);
		expect(screen.getByLabelText("Syncing")).toBeOnTheScreen();
		expect(screen.getByText("Not found")).toBeOnTheScreen();
	});

	test("a nested screen without labels keeps the outer screen's", async () => {
		await renderWithProviders(
			<Screen labels={german}>
				<Screen>
					<Screen.Navbar>
						<Screen.Navbar.BackButton onPress={() => undefined} />
					</Screen.Navbar>
				</Screen>
			</Screen>
		);
		expect(screen.getByRole("button", { name: "Zurück" })).toBeOnTheScreen();
	});
});

describe("Screen.Navbar hideOnScroll", () => {
	const TOP = 50;
	const HEIGHT = 106;
	let context: ScreenContextValue | undefined;

	function Spy(): null {
		context = useScreen();
		return null;
	}

	function Page({ isStatic = false }: { isStatic?: boolean }): ReactElement {
		return (
			<SafeAreaInsetsContext.Provider value={{ bottom: 0, left: 0, right: 0, top: TOP }}>
				<Screen>
					<Screen.Navbar hideOnScroll placement={isStatic ? "static" : "overlay"} testID="bar">
						<Screen.Navbar.Title>Inbox</Screen.Navbar.Title>
					</Screen.Navbar>
					<Screen.ScrollArea testID="body">
						<Text>Row</Text>
					</Screen.ScrollArea>
					<Screen.ScrollShadow color="#ffffff" testID="shadow" />
					<Spy />
				</Screen>
			</SafeAreaInsetsContext.Provider>
		);
	}

	const box = (height: number) => ({ nativeEvent: { layout: { height, width: 390, x: 0, y: 0 } } });

	async function measure(): Promise<void> {
		await fireEvent(screen.getByTestId("bar"), "layout", box(HEIGHT));
		await fireEvent(screen.getByTestId("body"), "layout", box(800));
		await fireEvent(screen.getByTestId("body"), "contentSizeChange", 390, 3000);
	}

	/** Moves the page a few points at a time, letting the UI-thread reaction see each stop. */
	async function scrollTo(to: number): Promise<void> {
		const from = context?.scrollY.value ?? 0;
		for (let step = 1; step <= 5; step++) {
			await act(async () => {
				if (context) context.scrollY.value = from + ((to - from) * step) / 5;
				await new Promise((resolve) => setTimeout(resolve, 20));
			});
		}
	}

	beforeEach(() => {
		resetScreenReaderStore();
		jest.spyOn(AccessibilityInfo, "isScreenReaderEnabled").mockResolvedValue(false);
	});
	afterEach(() => {
		jest.restoreAllMocks();
	});

	const translateOf = (testID: string) =>
		(getAnimatedStyle(screen.getByTestId(testID)).transform as Array<{ translateY: number }>)[0]?.translateY ?? 0;

	test("slides up by its row on the way down, and back on a small scroll up", async () => {
		await renderWithProviders(<Page />);
		await measure();
		expect(translateOf("bar")).toBeCloseTo(0);

		await scrollTo(600);
		await waitFor(() => expect(translateOf("bar")).toBe(TOP - HEIGHT));

		await scrollTo(580);
		await waitFor(() => expect(translateOf("bar")).toBeCloseTo(0));
	});

	test("Screen.ScrollShadow's top fade follows the bar's edge", async () => {
		await renderWithProviders(<Page />);
		await measure();
		await scrollTo(600);
		await waitFor(() => expect(getAnimatedStyle(screen.getByTestId("shadow-top")).top).toBe(TOP));
	});

	test("the bar never hides while a screen reader is on", async () => {
		jest.spyOn(AccessibilityInfo, "isScreenReaderEnabled").mockResolvedValue(true);
		await renderWithProviders(<Page />);
		await measure();
		await scrollTo(600);
		await act(async () => {
			await new Promise((resolve) => setTimeout(resolve, 300));
		});
		expect(translateOf("bar")).toBeCloseTo(0);
	});

	test("a static bar stays, and development says why", async () => {
		const warn = jest.spyOn(console, "warn").mockImplementation(() => undefined);
		await renderWithProviders(<Page isStatic />);
		await measure();
		await scrollTo(600);
		expect(translateOf("bar")).toBeCloseTo(0);
		expect(warn).toHaveBeenCalledWith(expect.stringContaining("hideOnScroll"));
	});
});

describe("Screen.Navbar hasBorder", () => {
	const Bar = (props: { hasBorder?: boolean }): ReactElement => (
		<Screen>
			<Screen.Navbar {...props} testID="bar" />
		</Screen>
	);

	test("draws the hairline unless told not to", async () => {
		const view = await renderWithProviders(<Bar />);
		expect(screen.getByTestId("bar-border", { includeHiddenElements: true })).toBeOnTheScreen();
		await view.rerender(<Bar hasBorder={false} />);
		expect(screen.queryByTestId("bar-border", { includeHiddenElements: true })).toBeNull();
	});
});

describe("Screen.Navbar.BackButton and the app's back", () => {
	const Back = (props: { onBeforeBack?: () => boolean; onPress?: () => void }): ReactElement => (
		<Screen>
			<Screen.Navbar>
				<Screen.Navbar.BackButton {...props} />
			</Screen.Navbar>
		</Screen>
	);

	test("goes back through the provider when it has no onPress", async () => {
		const onBack = jest.fn();
		await renderWithProviders(
			<NavigationBackProvider onBack={onBack}>
				<Back />
			</NavigationBackProvider>
		);
		await tap("Back");
		expect(onBack).toHaveBeenCalledTimes(1);
	});

	test("its own onPress wins", async () => {
		const onBack = jest.fn();
		const onPress = jest.fn();
		await renderWithProviders(
			<NavigationBackProvider onBack={onBack}>
				<Back onPress={onPress} />
			</NavigationBackProvider>
		);
		await tap("Back");
		expect(onPress).toHaveBeenCalledTimes(1);
		expect(onBack).not.toHaveBeenCalled();
	});

	test("onBeforeBack vetoes the provider's back too", async () => {
		const onBack = jest.fn();
		await renderWithProviders(
			<NavigationBackProvider onBack={onBack}>
				<Back onBeforeBack={() => false} />
			</NavigationBackProvider>
		);
		await tap("Back");
		expect(onBack).not.toHaveBeenCalled();
	});

	test("with neither, development warns and the press does nothing", async () => {
		const warn = jest.spyOn(console, "warn").mockImplementation(() => undefined);
		await renderWithProviders(<Back />);
		await tap("Back");
		expect(warn).toHaveBeenCalledWith(expect.stringContaining("Screen.Navbar.BackButton"));
		warn.mockRestore();
	});
});

describe("a bottom inset", () => {
	const SAFE = 34;
	const BAR = 96;
	const KEYBOARD = 336;
	const INSETS = { bottom: SAFE, left: 0, right: 0, top: 0 };

	const keyboardHook = useReanimatedKeyboardAnimation as unknown as jest.Mock;
	const closed = keyboardHook();
	const openKeyboard = () => keyboardHook.mockReturnValue({ height: { value: -KEYBOARD }, progress: { value: 1 } });
	afterEach(() => {
		keyboardHook.mockReturnValue(closed);
	});

	const styleOf = (id: string) => getAnimatedStyle(screen.getByTestId(id, { includeHiddenElements: true }));

	/** Lays the footer's measured content box out, which is what lets a sticky footer lift. */
	async function layoutFooter(height: number): Promise<void> {
		let node = screen.getByText("Footer note").parent;
		while (node && node.props.onLayout === undefined) node = node.parent;
		if (!node) throw new Error("no measured footer box");
		await fireEvent(node, "layout", { nativeEvent: { layout: { height, width: 390, x: 0, y: 0 } } });
	}

	/** Every part that clears the bottom edge, in one screen. */
	function Everything({ footer = true, keyboardOffset }: { footer?: boolean; keyboardOffset?: number }): ReactElement {
		return (
			<Screen>
				<Screen.ScrollArea testID="body">
					<Text>Rows</Text>
				</Screen.ScrollArea>
				<Screen.ScrollShadow color="#ffffff" testID="shadow" />
				{footer ? (
					<Screen.Footer keyboardOffset={keyboardOffset} sticky testID="footer" touchBandHeight={44}>
						<Text>Footer note</Text>
					</Screen.Footer>
				) : null}
			</Screen>
		);
	}

	const withInsets = (children: ReactNode) => (
		<SafeAreaInsetsContext.Provider value={INSETS}>{children}</SafeAreaInsetsContext.Provider>
	);

	/** Reports what `useScreenBottomInset` resolves to where it is mounted. */
	function Probe({ onInset }: { onInset: (inset: DerivedValue<number>) => void }): null {
		onInset(useScreenBottomInset());
		return null;
	}

	test("is 0 with no provider, and the footer keeps the bare safe area", async () => {
		const seen: DerivedValue<number>[] = [];
		await renderWithProviders(
			withInsets(
				<>
					<Probe onInset={(inset) => seen.push(inset)} />
					<Everything />
				</>
			)
		);
		expect(seen.at(-1)?.value).toBe(0);
		await waitFor(() => expect(styleOf("footer-bottom-edge").paddingBottom).toBe(SAFE));
	});

	test("the nearest provider wins, and 0 opts a subtree out", async () => {
		const seen: Record<string, DerivedValue<number>> = {};
		const probe = (name: string) => (
			<Probe
				onInset={(inset) => {
					seen[name] = inset;
				}}
			/>
		);
		await renderWithProviders(
			<Screen.BottomInsetProvider height={BAR}>
				{probe("outer")}
				<Screen.BottomInsetProvider height={60}>{probe("inner")}</Screen.BottomInsetProvider>
				<Screen.BottomInsetProvider height={0}>{probe("out")}</Screen.BottomInsetProvider>
			</Screen.BottomInsetProvider>
		);
		expect([seen.outer?.value, seen.inner?.value, seen.out?.value]).toEqual([BAR, 60, 0]);
	});

	test("a screen that opts out clears the safe area alone", async () => {
		await renderWithProviders(
			withInsets(
				<Screen.BottomInsetProvider height={BAR}>
					<Screen.BottomInsetProvider height={0}>
						<Everything />
					</Screen.BottomInsetProvider>
				</Screen.BottomInsetProvider>
			)
		);
		await waitFor(() => expect(styleOf("footer-bottom-edge").paddingBottom).toBe(SAFE));
	});

	test("a height that changes as a number reaches the screens, through the same shared value", async () => {
		const seen: DerivedValue<number>[] = [];
		const tree = (height: number) =>
			withInsets(
				<Screen.BottomInsetProvider height={height}>
					<Probe onInset={(inset) => seen.push(inset)} />
					<Everything />
				</Screen.BottomInsetProvider>
			);
		const view = await renderWithProviders(tree(0));
		await view.rerender(tree(BAR));
		expect(new Set(seen).size).toBe(1);
		await waitFor(() => expect(styleOf("footer-bottom-edge").paddingBottom).toBe(BAR));
	});

	test("the footer, its touch band and the scroll shadow follow a shared value without a render", async () => {
		const captured: { height: SharedValue<number> | null; renders: number } = { height: null, renders: 0 };
		function Bar({ children }: { children: ReactNode }): ReactElement {
			const height = useSharedValue(BAR);
			captured.height = height;
			captured.renders += 1;
			return <Screen.BottomInsetProvider height={height}>{children}</Screen.BottomInsetProvider>;
		}
		await renderWithProviders(
			withInsets(
				<Bar>
					<Everything />
				</Bar>
			)
		);
		await layoutFooter(58);
		const chrome = 58 + SCREEN_FOOTER_PADDING + SCREEN_FLOATING_BOTTOM_GAP;
		const expectEdge = async (edge: number) => {
			await waitFor(() => expect(styleOf("footer-bottom-edge").paddingBottom).toBe(edge));
			await waitFor(() => expect(styleOf("footer-touch-band").height).toBe(44 + SCREEN_FLOATING_BOTTOM_GAP + edge));
			await waitFor(() => expect(styleOf("shadow-bottom").bottom).toBe(chrome + edge));
		};
		await expectEdge(BAR);
		const { renders } = captured;

		await act(async () => {
			if (captured.height) captured.height.value = 0;
		});
		await expectEdge(SAFE);
		expect(captured.renders).toBe(renders);
	});

	test("with no footer, the scroll shadow sits on the bar and is solid beneath it", async () => {
		await renderWithProviders(
			withInsets(
				<Screen.BottomInsetProvider height={BAR}>
					<Everything footer={false} />
				</Screen.BottomInsetProvider>
			)
		);
		await waitFor(() => expect(styleOf("shadow-bottom").bottom).toBe(BAR));
		expect(styleOf("shadow-fill").height).toBe(BAR + 1);
	});

	const liftOf = () => styleOf("footer-sticky").transform;

	test("a sticky footer sits directly on an open keyboard, over a bar or over the bare safe area", async () => {
		openKeyboard();
		for (const [height, edge] of [
			[0, SAFE],
			[BAR, BAR],
		] as const) {
			const view = await renderWithProviders(
				withInsets(
					<Screen.BottomInsetProvider height={height}>
						<Everything />
					</Screen.BottomInsetProvider>
				)
			);
			await layoutFooter(58);
			await waitFor(() => expect(liftOf()).toEqual([{ translateY: -(KEYBOARD - edge) }]));
			await view.unmount();
		}
	});

	test("a sticky footer's keyboardOffset lifts it that far above the open keyboard", async () => {
		openKeyboard();
		await renderWithProviders(withInsets(<Everything keyboardOffset={44} />));
		await layoutFooter(58);
		await waitFor(() => expect(liftOf()).toEqual([{ translateY: -(KEYBOARD - SAFE + 44) }]));
	});

	test("a footer stays put before it is measured, whatever the keyboard is doing", async () => {
		openKeyboard();
		await renderWithProviders(withInsets(<Everything />));
		expect(liftOf()).toEqual([{ translateY: 0 }]);
	});

	test("a flat chat list is lifted by the keyboard less the bar, which its spacer already holds", async () => {
		await renderWithProviders(
			withInsets(
				<Screen.BottomInsetProvider height={BAR}>
					<Screen>
						<Screen.ChatList
							data={[{ id: "a" }]}
							keyExtractor={(item: { id: string }) => item.id}
							renderItem={() => <Text>Message</Text>}
							testID="chat"
							variant="flat"
						/>
					</Screen>
				</Screen.BottomInsetProvider>
			)
		);
		let node = screen.getByText("Message").parent;
		while (node && node.props.offset === undefined) node = node.parent;
		expect(node?.props.offset ?? null).toBe(BAR);
	});

	test("a chat holds a bar's height while the keyboard is up, and catches up once it closes", async () => {
		// The lift is fixed when the keyboard starts to open, so a bar that hides because of it must
		// not shrink the spacer the lift was worked out against.
		const captured: {
			height: SharedValue<number> | null;
			progress: SharedValue<number> | null;
			chat: ReturnType<typeof useScreenBottomEdge> | null;
		} = { chat: null, height: null, progress: null };
		function Chat(): null {
			captured.chat = useScreenBottomEdge();
			return null;
		}
		function Harness(): ReactElement {
			const height = useSharedValue(BAR);
			const progress = useSharedValue(0);
			captured.height = height;
			captured.progress = progress;
			keyboardHook.mockReturnValue({ height: { value: 0 }, progress });
			return (
				<Screen.BottomInsetProvider height={height}>
					<Chat />
				</Screen.BottomInsetProvider>
			);
		}
		const write = (target: SharedValue<number> | null, value: number) =>
			act(async () => {
				if (target) target.value = value;
				await new Promise((resolve) => setTimeout(resolve, 200));
			});

		await renderWithProviders(withInsets(<Harness />));
		expect(captured.chat?.offset).toBe(BAR);

		await write(captured.progress, 1);
		await write(captured.height, 0);
		expect(captured.chat?.edge.value).toBe(BAR);
		expect(captured.chat?.offset).toBe(BAR);

		await write(captured.progress, 0);
		expect(captured.chat?.edge.value).toBe(SAFE);
		expect(captured.chat?.offset).toBe(SAFE);
	});

	test("a chat keeps its spacer and lift equal when the keyboard opens while the bar is still moving", async () => {
		// The lift reads `offset`, which waits for the bar to stop. A spacer frozen part-way through the
		// slide would leave the newest message behind the composer by the difference.
		const captured: {
			height: SharedValue<number> | null;
			progress: SharedValue<number> | null;
			chat: ReturnType<typeof useScreenBottomEdge> | null;
		} = { chat: null, height: null, progress: null };
		function Chat(): null {
			captured.chat = useScreenBottomEdge();
			return null;
		}
		function Harness(): ReactElement {
			const height = useSharedValue(BAR);
			const progress = useSharedValue(0);
			captured.height = height;
			captured.progress = progress;
			keyboardHook.mockReturnValue({ height: { value: 0 }, progress });
			return (
				<Screen.BottomInsetProvider height={height}>
					<Chat />
				</Screen.BottomInsetProvider>
			);
		}
		const write = (target: SharedValue<number> | null, value: number) =>
			act(async () => {
				if (target) target.value = value;
				await new Promise((resolve) => setTimeout(resolve, 200));
			});

		await renderWithProviders(withInsets(<Harness />));
		expect(captured.chat?.offset).toBe(BAR);

		await act(async () => {
			if (captured.height) captured.height.value = 60;
			await new Promise((resolve) => setTimeout(resolve, 40));
			if (captured.progress) captured.progress.value = 0.1;
			await new Promise((resolve) => setTimeout(resolve, 200));
		});
		expect(captured.chat?.offset).toBe(BAR);
		expect(captured.chat?.edge.value).toBe(BAR);

		await write(captured.height, 0);
		await write(captured.progress, 0);
		expect(captured.chat?.edge.value).toBe(SAFE);
		expect(captured.chat?.offset).toBe(SAFE);
	});
});
