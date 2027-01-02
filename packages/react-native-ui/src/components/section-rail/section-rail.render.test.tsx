import { afterEach, beforeEach, describe, expect, jest, test } from "@jest/globals";
import { type ComponentRef, createRef } from "react";
import { AccessibilityInfo, Platform } from "react-native";
import { State } from "react-native-gesture-handler";
import { fireGestureHandler, getByGestureTestId } from "react-native-gesture-handler/jest-utils";
import type Animated from "react-native-reanimated";
import { LabelsProvider } from "../../hooks/use-labels";
import { act, fireEvent, renderWithProviders, screen } from "../../test/render";
import { SectionRail, type SectionRailProps } from "./section-rail";

const SECTIONS = [
	{ id: "overview", title: "Overview", level: 0 },
	{ id: "pricing", title: "Pricing", level: 0 },
	{ id: "details", title: "Pricing details", level: 1 },
] as const;

type HostNode = ComponentRef<typeof Animated.View>;

function Rail(props: Omit<SectionRailProps, "children">) {
	return (
		<SectionRail {...props}>
			<SectionRail.Trigger>
				{SECTIONS.map((section) => (
					<SectionRail.Bar key={section.id} level={section.level} value={section.id} />
				))}
			</SectionRail.Trigger>
			<SectionRail.Content>
				{SECTIONS.map((section) => (
					<SectionRail.Item key={section.id} level={section.level} value={section.id}>
						{section.title}
					</SectionRail.Item>
				))}
			</SectionRail.Content>
		</SectionRail>
	);
}

/** Closed, the panel is hidden from assistive technology, so its rows need `includeHiddenElements`. */
const ANY = { includeHiddenElements: true } as const;

/** RNTL's value matcher only reads now/min/max, so the trigger's spoken text is read off the prop. */
function spoken(): string | undefined {
	return trigger().props.accessibilityValue?.text;
}

function trigger() {
	return screen.getByRole("adjustable", { name: "Sections" });
}

async function activate(element: ReturnType<typeof trigger>) {
	if (Platform.OS === "ios") await fireEvent(element, "accessibilityTap");
	else await fireEvent(element, "accessibilityAction", { nativeEvent: { actionName: "activate" } });
}

async function adjust(element: ReturnType<typeof trigger>, actionName: "increment" | "decrement") {
	await fireEvent(element, "accessibilityAction", { nativeEvent: { actionName } });
}

async function pickRow(title: string) {
	await fireEvent(screen.getByRole("button", { name: title, ...ANY }), "accessibilityTap");
}

// Most tests open the rail through the trigger's `activate` action, the same `setOpen` path a touch
// takes. The tap and the scrub are driven with `fireGestureHandler`; the scrub's pure maths is covered
// by section-rail.variants.test.ts. The scrim's outside tap is not driven here.
describe("SectionRail", () => {
	beforeEach(() => {
		jest.useFakeTimers();
	});
	afterEach(() => {
		jest.useRealTimers();
	});

	test("the trigger is one adjustable element named Sections, valued by the active row", async () => {
		await renderWithProviders(<Rail defaultValue="pricing" />);
		const control = trigger();
		expect(spoken()).toBe("Pricing");
		expect(control).not.toBeExpanded();
	});

	test("with no section yet the trigger speaks an empty value", async () => {
		await renderWithProviders(<Rail value={undefined} />);
		expect(spoken()).toBe("");
	});

	test("rows are buttons and only the active one is selected", async () => {
		await renderWithProviders(<Rail defaultValue="pricing" />);
		expect(screen.getByRole("button", { name: "Pricing", ...ANY })).toBeSelected();
		expect(screen.getByRole("button", { name: "Overview", ...ANY })).not.toBeSelected();
		expect(screen.getByRole("button", { name: "Pricing details", ...ANY })).not.toBeSelected();
	});

	test("the panel is hidden from assistive technology while closed and exposed once open", async () => {
		await renderWithProviders(<Rail />);
		expect(screen.queryByRole("button", { name: "Overview" })).not.toBeOnTheScreen();

		await activate(trigger());
		expect(trigger()).toBeExpanded();
		expect(screen.getByRole("button", { name: "Overview" })).toBeOnTheScreen();
	});

	test("activate toggles the panel and reports onOpenChange", async () => {
		const onOpenChange = jest.fn();
		await renderWithProviders(<Rail onOpenChange={onOpenChange} />);

		await activate(trigger());
		expect(onOpenChange).toHaveBeenLastCalledWith(true);
		expect(trigger()).toBeExpanded();

		await activate(trigger());
		expect(onOpenChange).toHaveBeenLastCalledWith(false);
		expect(trigger()).not.toBeExpanded();
		expect(onOpenChange).toHaveBeenCalledTimes(2);
	});

	test("uncontrolled: defaultOpen starts it open", async () => {
		await renderWithProviders(<Rail defaultOpen />);
		expect(trigger()).toBeExpanded();
	});

	test("controlled open: reports the change and waits for the prop", async () => {
		const onOpenChange = jest.fn();
		const view = await renderWithProviders(<Rail isOpen={false} onOpenChange={onOpenChange} />);

		await activate(trigger());
		expect(onOpenChange).toHaveBeenCalledWith(true);
		expect(trigger()).not.toBeExpanded();

		await view.rerender(<Rail isOpen onOpenChange={onOpenChange} />);
		expect(trigger()).toBeExpanded();
	});

	test("the accessibility escape on the open panel closes it", async () => {
		const onOpenChange = jest.fn();
		await renderWithProviders(
			<SectionRail defaultOpen onOpenChange={onOpenChange}>
				<SectionRail.Trigger>
					<SectionRail.Bar value="a" />
				</SectionRail.Trigger>
				<SectionRail.Content testID="panel">
					<SectionRail.Item value="a">Alpha</SectionRail.Item>
				</SectionRail.Content>
			</SectionRail>
		);
		const modal = screen.getByTestId("panel");
		expect(modal.props.accessibilityViewIsModal).toBe(true);
		await act(async () => {
			modal.props.onAccessibilityEscape();
		});
		expect(onOpenChange).toHaveBeenLastCalledWith(false);
		expect(trigger()).not.toBeExpanded();
	});

	test("closed, the panel is not modal and has no escape", async () => {
		await renderWithProviders(
			<SectionRail>
				<SectionRail.Trigger>
					<SectionRail.Bar value="a" />
				</SectionRail.Trigger>
				<SectionRail.Content testID="panel">
					<SectionRail.Item value="a">Alpha</SectionRail.Item>
				</SectionRail.Content>
			</SectionRail>
		);
		const panel = screen.getByTestId("panel", ANY);
		expect(panel.props.accessibilityViewIsModal).toBeFalsy();
		expect(panel.props.onAccessibilityEscape).toBeUndefined();
	});

	describe("focus", () => {
		type Parts = {
			trigger: ReturnType<typeof createRef<HostNode>>;
			panel: ReturnType<typeof createRef<HostNode>>;
			rows: Record<string, ReturnType<typeof createRef<HostNode>>>;
		};

		function Focusable({ parts, defaultValue }: { parts: Parts; defaultValue?: string }) {
			return (
				<SectionRail defaultValue={defaultValue}>
					<SectionRail.Trigger ref={parts.trigger}>
						<SectionRail.Bar value="a" />
					</SectionRail.Trigger>
					<SectionRail.Content ref={parts.panel}>
						<SectionRail.Item ref={parts.rows.a} value="a">
							Alpha
						</SectionRail.Item>
						<SectionRail.Item ref={parts.rows.b} value="b">
							Beta
						</SectionRail.Item>
					</SectionRail.Content>
				</SectionRail>
			);
		}

		function makeParts(): Parts {
			return {
				trigger: createRef<HostNode>(),
				panel: createRef<HostNode>(),
				rows: { a: createRef<HostNode>(), b: createRef<HostNode>() },
			};
		}

		function focusSpy(parts: Parts): () => string[] {
			const named: [string, { current: unknown }][] = [
				["trigger", parts.trigger],
				["panel", parts.panel],
				["a", parts.rows.a],
				["b", parts.rows.b],
			];
			const focused: string[] = [];
			jest.spyOn(AccessibilityInfo, "sendAccessibilityEvent").mockImplementation((target, event) => {
				if (event !== "focus") return;
				const hit = named.find(([, ref]) => ref.current === target);
				if (hit) focused.push(hit[0]);
			});
			return () => [...focused];
		}

		test("opening moves focus to the committed row after the fade", async () => {
			const parts = makeParts();
			const focused = focusSpy(parts);
			await renderWithProviders(<Focusable defaultValue="b" parts={parts} />);
			await activate(trigger());
			expect(focused()).toEqual([]);
			await act(async () => {
				jest.advanceTimersByTime(250);
			});
			expect(focused()).toEqual(["b"]);
		});

		test("with no committed row, focus lands on the first row", async () => {
			const parts = makeParts();
			const focused = focusSpy(parts);
			await renderWithProviders(<Focusable parts={parts} />);
			await activate(trigger());
			await act(async () => {
				jest.advanceTimersByTime(250);
			});
			expect(focused()).toEqual(["a"]);
		});

		test("closing returns focus to the trigger once the panel has faded", async () => {
			const parts = makeParts();
			const focused = focusSpy(parts);
			await renderWithProviders(<Focusable defaultValue="a" parts={parts} />);
			await activate(trigger());
			await act(async () => {
				jest.advanceTimersByTime(250);
			});
			await activate(trigger());
			expect(focused()).toEqual(["a"]);
			await act(async () => {
				jest.advanceTimersByTime(250);
			});
			expect(focused()).toEqual(["a", "trigger"]);
		});

		test("a rail that never opened never steals focus", async () => {
			const parts = makeParts();
			const focused = focusSpy(parts);
			await renderWithProviders(<Focusable parts={parts} />);
			await act(async () => {
				jest.advanceTimersByTime(500);
			});
			expect(focused()).toEqual([]);
		});
	});

	test("increment and decrement step through the bars in layout order and stop at the ends", async () => {
		const onValueChange = jest.fn();
		await renderWithProviders(
			<SectionRail defaultValue="overview" onValueChange={onValueChange}>
				<SectionRail.Trigger>
					{SECTIONS.map((section) => (
						<SectionRail.Bar key={section.id} testID={`bar-${section.id}`} value={section.id} />
					))}
				</SectionRail.Trigger>
				<SectionRail.Content>
					{SECTIONS.map((section) => (
						<SectionRail.Item key={section.id} value={section.id}>
							{section.title}
						</SectionRail.Item>
					))}
				</SectionRail.Content>
			</SectionRail>
		);
		for (const [index, section] of SECTIONS.entries()) {
			await fireEvent(screen.getByTestId(`bar-${section.id}`, ANY), "layout", {
				nativeEvent: { layout: { x: 0, y: index * 10, width: 8, height: 4 } },
			});
		}

		await adjust(trigger(), "decrement");
		expect(onValueChange).not.toHaveBeenCalled();

		await adjust(trigger(), "increment");
		expect(onValueChange).toHaveBeenLastCalledWith("pricing");
		expect(spoken()).toBe("Pricing");

		await adjust(trigger(), "increment");
		expect(onValueChange).toHaveBeenLastCalledWith("details");

		await adjust(trigger(), "increment");
		expect(onValueChange).toHaveBeenCalledTimes(2);
		expect(spoken()).toBe("Pricing details");
	});

	describe("a touch on the trigger", () => {
		type Calls = { onOpenChange: jest.Mock; onValueChange: jest.Mock };

		async function mountRail(): Promise<Calls> {
			const calls: Calls = { onOpenChange: jest.fn(), onValueChange: jest.fn() };
			await renderWithProviders(
				<SectionRail closeDelay={300} defaultValue="overview" {...calls}>
					<SectionRail.Trigger>
						{SECTIONS.map((section) => (
							<SectionRail.Bar key={section.id} testID={`bar-${section.id}`} value={section.id} />
						))}
					</SectionRail.Trigger>
					<SectionRail.Content>
						{SECTIONS.map((section) => (
							<SectionRail.Item key={section.id} value={section.id}>
								{section.title}
							</SectionRail.Item>
						))}
					</SectionRail.Content>
				</SectionRail>
			);
			for (const [index, section] of SECTIONS.entries()) {
				await fireEvent(screen.getByTestId(`bar-${section.id}`, ANY), "layout", {
					nativeEvent: { layout: { x: 0, y: index * 10, width: 8, height: 4 } },
				});
			}
			return calls;
		}

		async function tapTrigger(end: State): Promise<void> {
			await act(async () => {
				fireGestureHandler(getByGestureTestId("section-rail-tap"), [
					{ state: State.BEGAN },
					{ state: State.ACTIVE },
					{ state: end },
				]);
				// `scheduleOnRN` waits on a timer, and the suite's timers are fake.
				jest.advanceTimersByTime(50);
			});
		}

		async function scrubToPricing(end: State): Promise<void> {
			await act(async () => {
				fireGestureHandler(getByGestureTestId("section-rail-pan"), [
					{ state: State.BEGAN, y: 2 },
					{ state: State.ACTIVE, y: 2 },
					{ state: State.ACTIVE, y: 12 },
					{ state: end, y: 12 },
				]);
				// `scheduleOnRN` waits on a timer, and the suite's timers are fake.
				jest.advanceTimersByTime(50);
			});
		}

		test("a tap opens the panel", async () => {
			const { onOpenChange } = await mountRail();
			await tapTrigger(State.END);
			expect(onOpenChange).toHaveBeenCalledWith(true);
		});

		test("a cancelled tap leaves the panel closed", async () => {
			const { onOpenChange } = await mountRail();
			await tapTrigger(State.CANCELLED);
			expect(onOpenChange).not.toHaveBeenCalled();
			expect(trigger()).not.toBeExpanded();
		});

		test("a scrub commits the section it is released on", async () => {
			const { onValueChange } = await mountRail();
			await scrubToPricing(State.END);
			expect(onValueChange).toHaveBeenCalledTimes(1);
			expect(onValueChange).toHaveBeenCalledWith("pricing");
			expect(spoken()).toBe("Pricing");
		});

		test("a cancelled scrub commits nothing, hands the highlight back and leaves the panel open", async () => {
			const { onValueChange } = await mountRail();
			await scrubToPricing(State.CANCELLED);
			await act(async () => {
				jest.advanceTimersByTime(500);
			});
			expect(onValueChange).not.toHaveBeenCalled();
			expect(spoken()).toBe("Overview");
			expect(trigger()).toBeExpanded();
		});
	});

	test("tapping a row commits it, calls onValueChange and updates the trigger's value", async () => {
		const onValueChange = jest.fn();
		await renderWithProviders(<Rail defaultOpen defaultValue="overview" onValueChange={onValueChange} />);

		await pickRow("Pricing");
		expect(onValueChange).toHaveBeenCalledTimes(1);
		expect(onValueChange).toHaveBeenCalledWith("pricing");
		expect(spoken()).toBe("Pricing");
		expect(screen.getByRole("button", { name: "Pricing" })).toBeSelected();
	});

	test("re-picking the active section does not call onValueChange", async () => {
		const onValueChange = jest.fn();
		await renderWithProviders(<Rail defaultOpen defaultValue="pricing" onValueChange={onValueChange} />);
		await pickRow("Pricing");
		expect(onValueChange).not.toHaveBeenCalled();
	});

	test("a pick lingers for closeDelay, then closes the panel", async () => {
		const onOpenChange = jest.fn();
		await renderWithProviders(<Rail closeDelay={300} defaultOpen onOpenChange={onOpenChange} />);

		await pickRow("Pricing");
		expect(trigger()).toBeExpanded();

		await act(async () => {
			jest.advanceTimersByTime(299);
		});
		expect(trigger()).toBeExpanded();

		await act(async () => {
			jest.advanceTimersByTime(1);
		});
		expect(trigger()).not.toBeExpanded();
		expect(onOpenChange).toHaveBeenLastCalledWith(false);
	});

	test("picking again restarts the close timer", async () => {
		await renderWithProviders(<Rail closeDelay={300} defaultOpen />);

		await pickRow("Pricing");
		await act(async () => {
			jest.advanceTimersByTime(200);
		});
		await pickRow("Overview");
		await act(async () => {
			jest.advanceTimersByTime(200);
		});
		expect(trigger()).toBeExpanded();

		await act(async () => {
			jest.advanceTimersByTime(100);
		});
		expect(trigger()).not.toBeExpanded();
	});

	test("controlled value: reports the pick and waits for the prop", async () => {
		const onValueChange = jest.fn();
		const view = await renderWithProviders(<Rail defaultOpen onValueChange={onValueChange} value="overview" />);

		await pickRow("Pricing");
		expect(onValueChange).toHaveBeenCalledWith("pricing");
		expect(spoken()).toBe("Overview");

		await view.rerender(<Rail defaultOpen onValueChange={onValueChange} value="pricing" />);
		expect(spoken()).toBe("Pricing");
	});

	test("value={undefined} stays controlled: a pick reports but does not move the rail", async () => {
		const onValueChange = jest.fn();
		const view = await renderWithProviders(<Rail defaultOpen onValueChange={onValueChange} value={undefined} />);

		await pickRow("Overview");
		expect(onValueChange).toHaveBeenCalledWith("overview");
		expect(spoken()).toBe("");

		await view.rerender(<Rail defaultOpen onValueChange={onValueChange} value="overview" />);
		expect(spoken()).toBe("Overview");
	});

	test("a row's own onPress runs after the pick", async () => {
		const onPress = jest.fn();
		await renderWithProviders(
			<SectionRail defaultOpen defaultValue="a">
				<SectionRail.Trigger>
					<SectionRail.Bar value="a" />
					<SectionRail.Bar value="b" />
				</SectionRail.Trigger>
				<SectionRail.Content>
					<SectionRail.Item value="a">Alpha</SectionRail.Item>
					<SectionRail.Item onPress={onPress} value="b">
						Beta
					</SectionRail.Item>
				</SectionRail.Content>
			</SectionRail>
		);
		await pickRow("Beta");
		expect(onPress).toHaveBeenCalledTimes(1);
	});

	test("a disabled row ignores activation", async () => {
		const onValueChange = jest.fn();
		await renderWithProviders(
			<SectionRail defaultOpen defaultValue="a" onValueChange={onValueChange}>
				<SectionRail.Trigger>
					<SectionRail.Bar value="a" />
					<SectionRail.Bar value="b" />
				</SectionRail.Trigger>
				<SectionRail.Content>
					<SectionRail.Item value="a">Alpha</SectionRail.Item>
					<SectionRail.Item disabled value="b">
						Beta
					</SectionRail.Item>
				</SectionRail.Content>
			</SectionRail>
		);
		const row = screen.getByRole("button", { name: "Beta" });
		expect(row).toBeDisabled();
		await fireEvent(row, "accessibilityTap");
		expect(onValueChange).not.toHaveBeenCalled();
	});

	test("bars are hidden from assistive technology; the trigger is the only adjustable", async () => {
		await renderWithProviders(
			<SectionRail defaultValue="a">
				<SectionRail.Trigger>
					<SectionRail.Bar testID="bar-a" value="a" />
				</SectionRail.Trigger>
				<SectionRail.Content>
					<SectionRail.Item value="a">Alpha</SectionRail.Item>
				</SectionRail.Content>
			</SectionRail>
		);
		expect(screen.getByTestId("bar-a", ANY).props.accessibilityElementsHidden).toBe(true);
		expect(screen.getAllByRole("adjustable")).toHaveLength(1);
	});

	test("parts outside a SectionRail throw their documented error", async () => {
		const original = console.error;
		console.error = () => undefined;
		try {
			await expect(renderWithProviders(<SectionRail.Trigger />)).rejects.toThrow(
				"SectionRail.Trigger must be rendered inside a <SectionRail>."
			);
			await expect(renderWithProviders(<SectionRail.Bar value="a" />)).rejects.toThrow(
				"must be rendered inside a <SectionRail>."
			);
			await expect(renderWithProviders(<SectionRail.Content>{null}</SectionRail.Content>)).rejects.toThrow(
				"SectionRail.Content must be rendered inside a <SectionRail>."
			);
			await expect(renderWithProviders(<SectionRail.Item value="a">A</SectionRail.Item>)).rejects.toThrow(
				"SectionRail.Item must be rendered inside a <SectionRail>."
			);
		} finally {
			console.error = original;
		}
	});

	describe("labels", () => {
		test("the labels prop names the trigger", async () => {
			await renderWithProviders(<Rail defaultValue="pricing" labels={{ trigger: "Abschnitte" }} />);
			expect(screen.getByRole("adjustable", { name: "Abschnitte" })).toBeOnTheScreen();
			expect(screen.queryByRole("adjustable", { name: "Sections" })).toBeNull();
		});

		test("a LabelsProvider names it too, and the prop wins over it", async () => {
			await renderWithProviders(
				<LabelsProvider labels={{ sectionRail: { trigger: "Abschnitte" } }}>
					<Rail defaultValue="pricing" />
					<Rail defaultValue="pricing" labels={{ trigger: "Kapitel" }} />
				</LabelsProvider>
			);
			expect(screen.getByRole("adjustable", { name: "Abschnitte" })).toBeOnTheScreen();
			expect(screen.getByRole("adjustable", { name: "Kapitel" })).toBeOnTheScreen();
		});

		test("the trigger's own accessibilityLabel still wins over labels", async () => {
			await renderWithProviders(
				<SectionRail labels={{ trigger: "Abschnitte" }}>
					<SectionRail.Trigger accessibilityLabel="Jump to">
						<SectionRail.Bar value="a" />
					</SectionRail.Trigger>
				</SectionRail>
			);
			expect(screen.getByRole("adjustable", { name: "Jump to" })).toBeOnTheScreen();
		});
	});
});

describe("SectionRail and a screen reader's double-tap", () => {
	const originalOS = Platform.OS;
	const setPlatform = (os: typeof Platform.OS): void => {
		Object.defineProperty(Platform, "OS", { configurable: true, get: () => os });
	};
	afterEach(() => setPlatform(originalOS));

	test("iOS: a double-tap toggles the panel, and no bare `activate` is listed", async () => {
		const onOpenChange = jest.fn();
		await renderWithProviders(<Rail onOpenChange={onOpenChange} />);
		expect(trigger().props.accessibilityActions).toEqual([{ name: "increment" }, { name: "decrement" }]);
		await fireEvent(trigger(), "accessibilityTap");
		expect(onOpenChange).toHaveBeenLastCalledWith(true);
		await fireEvent(trigger(), "accessibilityTap");
		expect(onOpenChange).toHaveBeenLastCalledWith(false);
	});

	test("Android: a double-tap reaches it through `activate`", async () => {
		setPlatform("android");
		const onOpenChange = jest.fn();
		await renderWithProviders(<Rail onOpenChange={onOpenChange} />);
		expect(trigger().props.accessibilityActions).toContainEqual({ name: "activate" });
		await activate(trigger());
		expect(onOpenChange).toHaveBeenCalledWith(true);
	});
});
