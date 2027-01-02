import { afterEach, beforeEach, describe, expect, jest, test } from "@jest/globals";
import type { ComponentProps, ReactElement } from "react";
import { Text, View, type ViewInstance } from "react-native";
import { fireGestureHandler, getByGestureTestId } from "react-native-gesture-handler/jest-utils";
import { scrollTo as animatedScrollTo } from "react-native-reanimated";
import { act, fireEvent, renderWithProviders, screen } from "../../test/render";
import { Tabs } from "./tabs";
import { type TabsListValue, useTabsList } from "./tabs.context";

// Jest has no native scroll view for an animated ref to resolve to, so the call itself is what is checked.
jest.mock("react-native-reanimated", () => ({
	...jest.requireActual<Record<string, unknown>>("react-native-reanimated"),
	__esModule: true,
	scrollTo: jest.fn(),
}));

type BarProps = Omit<ComponentProps<typeof Tabs>, "children"> & { disabledValue?: string };

/** Three tabs and their panels; `disabledValue` disables one trigger. */
function Bar({ disabledValue, ...props }: BarProps): ReactElement {
	return (
		<Tabs {...props}>
			<Tabs.List testID="tablist">
				<Tabs.Indicator />
				<Tabs.Trigger value="one">One</Tabs.Trigger>
				<Tabs.Trigger isDisabled={disabledValue === "two"} value="two">
					Two
				</Tabs.Trigger>
				<Tabs.Trigger isDisabled={disabledValue === "three"} value="three">
					Three
				</Tabs.Trigger>
			</Tabs.List>
			<Tabs.Content value="one">
				<Text>Panel one</Text>
			</Tabs.Content>
			<Tabs.Content value="two">
				<Text>Panel two</Text>
			</Tabs.Content>
			<Tabs.Content value="three">
				<Text>Panel three</Text>
			</Tabs.Content>
		</Tabs>
	);
}

async function activate(name: string): Promise<void> {
	await fireEvent(screen.getByRole("tab", { name }), "accessibilityTap");
}

/** Swaps console.error for a no-op while a render that is expected to throw runs. */
async function expectThrows(ui: ReactElement, message: string): Promise<void> {
	const original = console.error;
	console.error = () => undefined;
	try {
		await expect(renderWithProviders(ui)).rejects.toThrow(message);
	} finally {
		console.error = original;
	}
}

// The tablist is a non-accessible container (making it accessible would swallow its tabs into one
// element), so role queries cannot reach it and its role is asserted by prop. Jest has no layout and no
// touch system, so a swipe is driven through Gesture Handler's test utilities with a page width sent by
// hand, and where the indicator is drawn is checked on a device instead.
describe("Tabs", () => {
	test("is a tablist of tabs with accessible names", async () => {
		await renderWithProviders(<Bar />);
		expect(screen.getByTestId("tablist")).toHaveProp("accessibilityRole", "tablist");
		expect(screen.getAllByRole("tab")).toHaveLength(3);
		expect(screen.getByRole("tab", { name: "Two" })).toBeOnTheScreen();
	});

	test("the first tab is selected by default and the others are not", async () => {
		await renderWithProviders(<Bar />);
		expect(screen.getByRole("tab", { name: "One" })).toBeSelected();
		expect(screen.getByRole("tab", { name: "Two" })).not.toBeSelected();
		expect(screen.getByRole("tab", { name: "Three" })).not.toBeSelected();
	});

	test("defaultValue seeds the selection", async () => {
		await renderWithProviders(<Bar defaultValue="three" />);
		expect(screen.getByRole("tab", { name: "Three" })).toBeSelected();
		expect(screen.getByRole("tab", { name: "One" })).not.toBeSelected();
	});

	test("uncontrolled: an activation selects the tab and reports its value", async () => {
		const onValueChange = jest.fn();
		await renderWithProviders(<Bar onValueChange={onValueChange} />);
		await activate("Two");
		expect(screen.getByRole("tab", { name: "Two" })).toBeSelected();
		expect(screen.getByRole("tab", { name: "One" })).not.toBeSelected();
		expect(onValueChange).toHaveBeenCalledTimes(1);
		expect(onValueChange).toHaveBeenCalledWith("two");
	});

	test("re-activating the selected tab does not report a change", async () => {
		const onValueChange = jest.fn();
		await renderWithProviders(<Bar onValueChange={onValueChange} />);
		await activate("One");
		expect(onValueChange).not.toHaveBeenCalled();
	});

	test("a trigger's own onPress still runs for a re-press of the selected tab", async () => {
		const onPress = jest.fn();
		await renderWithProviders(
			<Tabs>
				<Tabs.List>
					<Tabs.Trigger onPress={onPress} value="one">
						One
					</Tabs.Trigger>
					<Tabs.Trigger value="two">Two</Tabs.Trigger>
				</Tabs.List>
			</Tabs>
		);
		await activate("One");
		expect(onPress).toHaveBeenCalledTimes(1);
	});

	test("controlled: reports the change and waits for the prop", async () => {
		const onValueChange = jest.fn();
		const view = await renderWithProviders(<Bar onValueChange={onValueChange} value="one" />);
		await activate("Two");
		expect(onValueChange).toHaveBeenCalledWith("two");
		expect(screen.getByRole("tab", { name: "One" })).toBeSelected();
		expect(screen.getByRole("tab", { name: "Two" })).not.toBeSelected();

		await view.rerender(<Bar onValueChange={onValueChange} value="two" />);
		expect(screen.getByRole("tab", { name: "Two" })).toBeSelected();
		expect(screen.getByRole("tab", { name: "One" })).not.toBeSelected();
	});

	test("controlled null selects nothing", async () => {
		await renderWithProviders(<Bar value={null} />);
		for (const tab of screen.getAllByRole("tab")) {
			expect(tab).not.toBeSelected();
		}
	});

	test("a disabled trigger is announced and ignores activation", async () => {
		const onValueChange = jest.fn();
		await renderWithProviders(<Bar disabledValue="two" onValueChange={onValueChange} />);
		const disabled = screen.getByRole("tab", { name: "Two" });
		expect(disabled).toBeDisabled();
		expect(screen.getByRole("tab", { name: "One" })).not.toBeDisabled();
		await activate("Two");
		expect(onValueChange).not.toHaveBeenCalled();
		expect(disabled).not.toBeSelected();
	});

	test("isDisabled on the root disables every trigger, and a trigger can opt back in", async () => {
		const onValueChange = jest.fn();
		await renderWithProviders(
			<Tabs isDisabled onValueChange={onValueChange}>
				<Tabs.List>
					<Tabs.Trigger value="one">One</Tabs.Trigger>
					<Tabs.Trigger value="two">Two</Tabs.Trigger>
					<Tabs.Trigger isDisabled={false} value="three">
						Three
					</Tabs.Trigger>
				</Tabs.List>
			</Tabs>
		);
		expect(screen.getByRole("tab", { name: "One" })).toBeDisabled();
		expect(screen.getByRole("tab", { name: "Two" })).toBeDisabled();
		expect(screen.getByRole("tab", { name: "Three" })).not.toBeDisabled();

		await activate("Two");
		expect(onValueChange).not.toHaveBeenCalled();
		await activate("Three");
		expect(onValueChange).toHaveBeenCalledWith("three");
	});

	test("every panel is mounted, and only the selected one is exposed to assistive technology", async () => {
		await renderWithProviders(<Bar />);
		const visible = screen.getByText("Panel one");
		expect(visible).toBeOnTheScreen();
		expect(screen.getByText("Panel two", { includeHiddenElements: true })).toBeOnTheScreen();
		expect(screen.queryByText("Panel two")).not.toBeOnTheScreen();
		expect(screen.queryByText("Panel three")).not.toBeOnTheScreen();

		await activate("Two");
		expect(screen.getByText("Panel two")).toBeOnTheScreen();
		expect(screen.queryByText("Panel one")).not.toBeOnTheScreen();
	});

	test("a Content function child receives its selected state", async () => {
		await renderWithProviders(
			<Tabs>
				<Tabs.List>
					<Tabs.Trigger value="one">One</Tabs.Trigger>
					<Tabs.Trigger value="two">Two</Tabs.Trigger>
				</Tabs.List>
				<Tabs.Content value="one">{({ isSelected }) => (isSelected ? <Text>One is live</Text> : null)}</Tabs.Content>
				<Tabs.Content value="two">{({ isSelected }) => (isSelected ? <Text>Two is live</Text> : null)}</Tabs.Content>
			</Tabs>
		);
		expect(screen.getByText("One is live")).toBeOnTheScreen();
		expect(screen.queryByText("Two is live")).not.toBeOnTheScreen();

		await activate("Two");
		expect(screen.getByText("Two is live")).toBeOnTheScreen();
		expect(screen.queryByText("One is live")).not.toBeOnTheScreen();
	});

	test("a Trigger function child receives its settled state", async () => {
		await renderWithProviders(
			<Tabs defaultValue="one">
				<Tabs.List>
					<Tabs.Trigger accessibilityLabel="Inbox" value="one">
						{({ isSelected }) => <Text>{isSelected ? "on" : "off"}</Text>}
					</Tabs.Trigger>
					<Tabs.Trigger accessibilityLabel="Sent" value="two">
						{({ isSelected }) => <Text>{isSelected ? "on" : "off"}</Text>}
					</Tabs.Trigger>
				</Tabs.List>
			</Tabs>
		);
		expect(screen.getByRole("tab", { name: "Inbox" })).toHaveTextContent("on");
		expect(screen.getByRole("tab", { name: "Sent" })).toHaveTextContent("off");
		await activate("Sent");
		expect(screen.getByRole("tab", { name: "Sent" })).toHaveTextContent("on");
	});

	test("text returned by a Trigger function child is wrapped in a label", async () => {
		await renderWithProviders(
			<Tabs defaultValue="one">
				<Tabs.List>
					<Tabs.Trigger value="one">{() => "All"}</Tabs.Trigger>
					<Tabs.Trigger value="two">{({ isSelected }) => ["Sent ", isSelected ? 1 : 0]}</Tabs.Trigger>
				</Tabs.List>
			</Tabs>
		);
		expect(screen.getByText("All")).toBeOnTheScreen();
		expect(screen.getByText("Sent 0")).toBeOnTheScreen();
	});

	test("triggers work without panels, as a filter row", async () => {
		const onValueChange = jest.fn();
		await renderWithProviders(
			<Tabs defaultValue="all" onValueChange={onValueChange}>
				<Tabs.List>
					<Tabs.Trigger value="all">All</Tabs.Trigger>
					<Tabs.Trigger value="open">Open</Tabs.Trigger>
				</Tabs.List>
			</Tabs>
		);
		await activate("Open");
		expect(onValueChange).toHaveBeenCalledWith("open");
		expect(screen.getByRole("tab", { name: "Open" })).toBeSelected();
	});

	test("a panel-less bar with no defaultValue selects its first tab after mount", async () => {
		const onValueChange = jest.fn();
		await renderWithProviders(
			<Tabs onValueChange={onValueChange}>
				<Tabs.List>
					<Tabs.Trigger value="all">All</Tabs.Trigger>
					<Tabs.Trigger value="open">Open</Tabs.Trigger>
				</Tabs.List>
			</Tabs>
		);
		expect(screen.getByRole("tab", { name: "All" })).toBeSelected();
		expect(screen.getByRole("tab", { name: "Open" })).not.toBeSelected();
		expect(onValueChange).not.toHaveBeenCalled();
	});

	test("a panel-less controlled null stays unselected", async () => {
		await renderWithProviders(
			<Tabs value={null}>
				<Tabs.List>
					<Tabs.Trigger value="all">All</Tabs.Trigger>
					<Tabs.Trigger value="open">Open</Tabs.Trigger>
				</Tabs.List>
			</Tabs>
		);
		for (const tab of screen.getAllByRole("tab")) {
			expect(tab).not.toBeSelected();
		}
	});

	test("a trigger added later does not steal the first tab's selection", async () => {
		const view = await renderWithProviders(
			<Tabs>
				<Tabs.List>
					<Tabs.Trigger value="b">B</Tabs.Trigger>
				</Tabs.List>
			</Tabs>
		);
		expect(screen.getByRole("tab", { name: "B" })).toBeSelected();
		await view.rerender(
			<Tabs>
				<Tabs.List>
					<Tabs.Trigger value="a">A</Tabs.Trigger>
					<Tabs.Trigger value="b">B</Tabs.Trigger>
				</Tabs.List>
			</Tabs>
		);
		expect(screen.getByRole("tab", { name: "B" })).toBeSelected();
		expect(screen.getByRole("tab", { name: "A" })).not.toBeSelected();
	});

	test("variant, size and isSwipeable leave the semantics intact", async () => {
		await renderWithProviders(<Bar isSwipeable={false} size="lg" variant="secondary" />);
		expect(screen.getAllByRole("tab")).toHaveLength(3);
		expect(screen.getByRole("tab", { name: "One" })).toBeSelected();
		await activate("Three");
		expect(screen.getByRole("tab", { name: "Three" })).toBeSelected();
	});

	test("Tabs.ScrollView renders its triggers", async () => {
		await renderWithProviders(
			<Tabs>
				<Tabs.List>
					<Tabs.ScrollView>
						<Tabs.Indicator />
						<Tabs.Trigger value="one">One</Tabs.Trigger>
						<Tabs.Trigger value="two">Two</Tabs.Trigger>
					</Tabs.ScrollView>
				</Tabs.List>
			</Tabs>
		);
		expect(screen.getAllByRole("tab")).toHaveLength(2);
		await activate("Two");
		expect(screen.getByRole("tab", { name: "Two" })).toBeSelected();
	});

	test("a Trigger outside Tabs throws its documented error", async () => {
		await expectThrows(<Tabs.Trigger value="one">One</Tabs.Trigger>, "Tabs.Trigger must be rendered inside a <Tabs>.");
	});

	test("a Content outside Tabs throws its documented error", async () => {
		await expectThrows(
			<Tabs.Content value="one">
				<Text>x</Text>
			</Tabs.Content>,
			"Tabs.Content must be rendered inside a <Tabs>."
		);
	});

	test("a Trigger inside Tabs but outside Tabs.List throws its documented error", async () => {
		await expectThrows(
			<Tabs>
				<Tabs.Trigger value="one">One</Tabs.Trigger>
			</Tabs>,
			"Tabs.Trigger must be rendered inside a <Tabs.List>."
		);
	});

	describe("swiping the panels", () => {
		const PAGE_WIDTH = 300;

		/** The pager reads its width from a layout event, which Jest never sends. */
		async function layoutPager(): Promise<void> {
			let node = screen.getByText("Panel one", { includeHiddenElements: true }).parent;
			while (node && typeof node.props.onLayout !== "function") node = node.parent;
			if (!node) throw new Error("the pager was not found");
			await fireEvent(node, "layout", { nativeEvent: { layout: { height: 100, width: PAGE_WIDTH, x: 0, y: 0 } } });
		}

		/** Drags the panels by a fraction of a page and lets go without a flick. */
		async function drag(pages: number): Promise<void> {
			const translationX = -pages * PAGE_WIDTH;
			await act(async () => {
				fireGestureHandler(getByGestureTestId("tabs-pan"), [
					{ translationX: 0, velocityX: 0 },
					{ translationX: translationX / 2, velocityX: 0 },
					{ translationX, velocityX: 0 },
					{ translationX, velocityX: 0 },
				]);
			});
		}

		test("a drag past halfway selects the next tab and reports it once", async () => {
			const onValueChange = jest.fn();
			await renderWithProviders(<Bar onValueChange={onValueChange} />);
			await layoutPager();
			await drag(0.7);
			expect(onValueChange).toHaveBeenCalledTimes(1);
			expect(onValueChange).toHaveBeenCalledWith("two");
		});

		test("a drag released short of halfway reports nothing", async () => {
			const onValueChange = jest.fn();
			await renderWithProviders(<Bar onValueChange={onValueChange} />);
			await layoutPager();
			await drag(0.3);
			expect(onValueChange).not.toHaveBeenCalled();
			expect(screen.getByRole("tab", { name: "One" })).toBeSelected();
		});

		test("a swipe steps over a disabled tab", async () => {
			const onValueChange = jest.fn();
			await renderWithProviders(<Bar disabledValue="two" onValueChange={onValueChange} />);
			await layoutPager();
			await drag(0.7);
			expect(onValueChange).toHaveBeenCalledTimes(1);
			expect(onValueChange).toHaveBeenCalledWith("three");
		});

		test("a swipe towards a disabled last tab returns to the selected one", async () => {
			const onValueChange = jest.fn();
			await renderWithProviders(<Bar defaultValue="two" disabledValue="three" onValueChange={onValueChange} />);
			await layoutPager();
			await drag(0.7);
			expect(onValueChange).not.toHaveBeenCalled();
			expect(screen.getByRole("tab", { name: "Two" })).toBeSelected();
		});

		// The settle spring does not advance here, so a drag straight after an activation starts where the old tab
		// is: the first frame of a grab mid-spring.
		test("a change grabbed before halfway and released on the old tab selects it again", async () => {
			const onValueChange = jest.fn();
			await renderWithProviders(<Bar onValueChange={onValueChange} />);
			await layoutPager();
			await activate("Two");
			expect(onValueChange).toHaveBeenLastCalledWith("two");
			await drag(0.1);
			expect(onValueChange).toHaveBeenLastCalledWith("one");
			expect(screen.getByRole("tab", { name: "One" })).toBeSelected();
			expect(screen.getByText("Panel one")).toBeOnTheScreen();
		});

		test("a change grabbed before halfway and carried on to its tab reports nothing more", async () => {
			const onValueChange = jest.fn();
			await renderWithProviders(<Bar onValueChange={onValueChange} />);
			await layoutPager();
			await activate("Two");
			await drag(0.7);
			expect(onValueChange).toHaveBeenCalledTimes(1);
			expect(screen.getByRole("tab", { name: "Two" })).toBeSelected();
		});

		test("with nothing selected, only a drag that reaches another tab selects one", async () => {
			const onValueChange = jest.fn();
			await renderWithProviders(<Bar onValueChange={onValueChange} value={null} />);
			await layoutPager();
			await drag(0.2);
			expect(onValueChange).not.toHaveBeenCalled();
			await drag(0.7);
			expect(onValueChange).toHaveBeenCalledWith("two");
		});

		test("a tab enabled again can be swiped to", async () => {
			const onValueChange = jest.fn();
			const view = await renderWithProviders(<Bar disabledValue="two" onValueChange={onValueChange} />);
			await view.rerender(<Bar onValueChange={onValueChange} />);
			await layoutPager();
			await drag(0.7);
			expect(onValueChange).toHaveBeenCalledWith("two");
		});
	});

	/**
	 * Gesture Handler 3's detector takes its child's origin, so a trigger's own `onLayout` reports `x: 0` on a
	 * device. Jest has no layout, so `measureLayout` answers from a table of frames in the row.
	 */
	describe("measuring triggers against the row", () => {
		type MeasureLayout = (
			relativeTo: unknown,
			onSuccess: (x: number, y: number, width: number, height: number) => void
		) => void;
		let frames: Record<string, { x: number; width: number }>;
		let list: TabsListValue | null;

		beforeEach(() => {
			frames = { a: { width: 100, x: 0 }, b: { width: 80, x: 104 }, c: { width: 60, x: 188 } };
			list = null;
			const proto = View.prototype as unknown as { measureLayout: MeasureLayout };
			jest.spyOn(proto, "measureLayout").mockImplementation(function (this: unknown, _relativeTo, onSuccess) {
				const frame = frames[(this as { props: { testID?: string } }).props.testID ?? ""];
				if (frame) onSuccess(frame.x, 0, frame.width, 44);
			});
		});
		afterEach(() => {
			jest.restoreAllMocks();
		});

		function Probe(): null {
			list = useTabsList();
			return null;
		}

		type MeasuredBarProps = {
			defaultValue?: string;
			isScrollable?: boolean;
		};

		/** Lets Reanimated's mappers run, which is when an animated reaction fires. */
		async function settleFrames(): Promise<void> {
			await act(async () => {
				await new Promise((resolve) => setTimeout(resolve, 50));
			});
		}

		function MeasuredBar({ defaultValue, isScrollable = false }: MeasuredBarProps): ReactElement {
			const row = (
				<>
					<Probe />
					{["a", "b", "c"].map((value) => (
						<Tabs.Trigger key={value} testID={value} value={value}>
							{value}
						</Tabs.Trigger>
					))}
				</>
			);
			return (
				<Tabs defaultValue={defaultValue}>
					<Tabs.List>{isScrollable ? <Tabs.ScrollView testID="scroller">{row}</Tabs.ScrollView> : row}</Tabs.List>
				</Tabs>
			);
		}

		/** What the platform sends: the size is right and the position is the detector's origin. */
		async function layoutTrigger(value: string): Promise<void> {
			const layout = { height: 44, width: frames[value]?.width ?? 0, x: 0, y: 0 };
			await fireEvent(screen.getByTestId(value), "layout", { nativeEvent: { layout } });
		}

		test("the tracks hold each trigger's place in the row, not its place in its detector", async () => {
			await renderWithProviders(<MeasuredBar />);
			for (const value of ["a", "b", "c"]) await layoutTrigger(value);
			expect(list?.tracks.value).toEqual({ index: [0, 1, 2], width: [100, 80, 60], x: [0, 104, 188] });
		});

		test("one trigger changing size re-measures the ones it moved", async () => {
			await renderWithProviders(<MeasuredBar />);
			for (const value of ["a", "b", "c"]) await layoutTrigger(value);
			frames = { a: { width: 150, x: 0 }, b: { width: 80, x: 154 }, c: { width: 60, x: 238 } };
			await layoutTrigger("a");
			expect(list?.tracks.value).toEqual({ index: [0, 1, 2], width: [150, 80, 60], x: [0, 154, 238] });
		});

		test("a scrolling row re-measures when its content changes size", async () => {
			await renderWithProviders(<MeasuredBar isScrollable />);
			// React Native's mock scroll view never fills `innerViewRef`; any view will do for the mock measure.
			if (list) list.scrollRow.current = screen.getByTestId("a") as unknown as ViewInstance;
			for (const value of ["a", "b", "c"]) await layoutTrigger(value);
			frames = { a: { width: 100, x: 0 }, b: { width: 80, x: 124 }, c: { width: 60, x: 228 } };
			await fireEvent(screen.getByTestId("scroller"), "contentSizeChange", 288, 44);
			expect(list?.tracks.value?.x).toEqual([0, 124, 228]);
		});

		describe("scrolling to the selected tab", () => {
			const scrollTo = jest.mocked(animatedScrollTo);

			/** Mounts a scrolling bar on tab `c`, whose row is wider than the scroller, and measures it. */
			async function mountScrolledBar(): Promise<void> {
				scrollTo.mockClear();
				await renderWithProviders(<MeasuredBar defaultValue="c" isScrollable />);
				if (list) list.scrollRow.current = screen.getByTestId("a") as unknown as ViewInstance;
				const scroller = screen.getByTestId("scroller");
				await fireEvent(scroller, "layout", { nativeEvent: { layout: { height: 44, width: 120, x: 0, y: 0 } } });
				await fireEvent(scroller, "contentSizeChange", 248, 44);
				for (const value of ["a", "b", "c"]) await layoutTrigger(value);
				await settleFrames();
			}

			test("an initial tab that is not the first is scrolled to once it is measured", async () => {
				await mountScrolledBar();
				expect(scrollTo).toHaveBeenLastCalledWith(expect.anything(), 128, 0, false);
			});

			/** The scroller reporting where it is, as it does once a `scrollTo` has landed. */
			async function reportOffset(x: number): Promise<void> {
				await fireEvent.scroll(screen.getByTestId("scroller"), {
					nativeEvent: {
						contentOffset: { x, y: 0 },
						contentSize: { height: 44, width: 248 },
						layoutMeasurement: { height: 44, width: 120 },
					},
				});
			}

			test("a scroll the platform dropped is sent again until the scroller gets there", async () => {
				await mountScrolledBar();
				// Counted from the mount: a slow machine can spend every retry before a later line looks.
				const sent = scrollTo.mock.calls.filter(([, x]) => x === 128);
				expect(sent.length).toBeGreaterThan(1);

				await reportOffset(128);
				scrollTo.mockClear();
				await settleFrames();
				expect(scrollTo).not.toHaveBeenCalled();
			});

			test("a hand scroll stops a scroll that has not landed", async () => {
				await mountScrolledBar();
				await fireEvent(screen.getByTestId("scroller"), "scrollBeginDrag", {
					nativeEvent: { contentOffset: { x: 0, y: 0 } },
				});
				scrollTo.mockClear();
				await settleFrames();
				expect(scrollTo).not.toHaveBeenCalled();
			});

			test("a layout that moved nothing does not scroll again", async () => {
				await mountScrolledBar();
				await reportOffset(128);
				scrollTo.mockClear();
				await layoutTrigger("b");
				await settleFrames();
				expect(scrollTo).not.toHaveBeenCalled();
			});
		});

		test("a caller's innerViewRef is filled beside the list's own", async () => {
			const innerViewRef = jest.fn<(node: unknown) => void>();
			await renderWithProviders(
				<Tabs>
					<Tabs.List>
						<Tabs.ScrollView innerViewRef={innerViewRef} testID="scroller">
							<Probe />
							<Tabs.Trigger testID="a" value="a">
								a
							</Tabs.Trigger>
						</Tabs.ScrollView>
					</Tabs.List>
				</Tabs>
			);
			// React Native's mock scroll view never fills the ref, so it is handed a view as the platform would.
			const node = screen.getByTestId("a");
			await act(() => screen.getByTestId("scroller").props.innerViewRef(node));
			expect(innerViewRef).toHaveBeenLastCalledWith(node);
			expect(list?.scrollRow.current).toBe(node);
		});

		test("a layout that moved nothing leaves the published tracks alone", async () => {
			await renderWithProviders(<MeasuredBar />);
			for (const value of ["a", "b", "c"]) await layoutTrigger(value);
			const before = list?.tracks.value;
			await layoutTrigger("b");
			expect(list?.tracks.value).toBe(before);
		});

		test("a trigger's own ref still receives its view", async () => {
			const ref = jest.fn<(node: unknown) => void>();
			await renderWithProviders(
				<Tabs>
					<Tabs.List>
						<Tabs.Trigger ref={ref} value="a">
							a
						</Tabs.Trigger>
					</Tabs.List>
				</Tabs>
			);
			expect(ref).toHaveBeenCalledWith(expect.anything());
		});
	});
});
