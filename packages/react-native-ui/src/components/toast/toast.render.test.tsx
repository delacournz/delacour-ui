import { afterEach, beforeEach, describe, expect, jest, test } from "@jest/globals";
import { type ReactElement, type ReactNode, StrictMode } from "react";
import { AccessibilityInfo, Platform, View } from "react-native";
import { State } from "react-native-gesture-handler";
import { fireGestureHandler, getByGestureTestId } from "react-native-gesture-handler/jest-utils";
import { makeMutable, type SharedValue } from "react-native-reanimated";
import { resetAnnouncer } from "../../hooks/use-announce";
import { CalmMotionProvider } from "../../hooks/use-calm-motion";
import { LabelsProvider } from "../../hooks/use-labels";
import { act, fireEvent, renderWithProviders, screen, within } from "../../test/render";
import { OverlayProvider } from "../overlay";
import { OVERLAY_MOTION } from "../overlay/overlay.variants";
import { Toast } from "./toast";
import { createToastOffsetStore, type ToastOffsetStore } from "./toast.offset";
import { createToastApi, createToastStore, type ToastApi, type ToastStore } from "./toast.store";
import { ToastViewport } from "./toast-viewport";
import { useToastOffset } from "./use-toast-offset";

const originalOS = Platform.OS;
function setPlatform(os: typeof Platform.OS) {
	Object.defineProperty(Platform, "OS", { configurable: true, get: () => os });
}

function Overlays({ children }: { children: ReactNode }): ReactElement {
	return <OverlayProvider>{children}</OverlayProvider>;
}

type Harness = { store: ToastStore; toast: ToastApi };

function makeHarness(): Harness {
	const store = createToastStore();
	return { store, toast: createToastApi(store) };
}

async function mountViewport(harness: Harness): Promise<void> {
	await renderWithProviders(<ToastViewport store={harness.store} />, { wrapper: Overlays });
}

/** The message a screen reader stops on: the title and the description as one element. */
const messageStop = () => screen.getByTestId(/^toast-toast-\d+-message$/);

/** The scale a card is drawn at: 1 at the front, smaller further back. */
function motionScale(id: string): number {
	const { jestAnimatedStyle } = screen.getByTestId(`toast-${id}-motion`).props as {
		jestAnimatedStyle?: { value: { transform?: { scale?: number }[] } };
	};
	return jestAnimatedStyle?.value.transform?.[2]?.scale ?? 1;
}

async function advance(ms: number): Promise<void> {
	await act(async () => {
		jest.advanceTimersByTime(ms);
	});
}

// Swipe-to-dismiss's decision logic (resolveToastDrag / resolveToastRelease) is covered by
// toast.variants.test.ts; the pan carries `toast-<id>-pan` so a render test can drive a release.
describe("Toast", () => {
	beforeEach(() => {
		jest.useFakeTimers();
		resetAnnouncer();
	});

	afterEach(() => {
		jest.useRealTimers();
		setPlatform(originalOS);
	});

	test("renders nothing until a toast is shown", async () => {
		const harness = makeHarness();
		await mountViewport(harness);
		expect(screen.queryByTestId(/^toast-/)).not.toBeOnTheScreen();
	});

	test("a shown toast draws its title and description", async () => {
		const harness = makeHarness();
		await mountViewport(harness);
		await act(async () => {
			harness.toast.show({ title: "Saved", description: "Your changes are live." });
		});
		expect(screen.getByText("Saved")).toBeOnTheScreen();
		expect(screen.getByText("Your changes are live.")).toBeOnTheScreen();
	});

	test("a plain string is the title", async () => {
		const harness = makeHarness();
		await mountViewport(harness);
		await act(async () => {
			harness.toast("Link copied");
		});
		expect(screen.getByText("Link copied")).toBeOnTheScreen();
	});

	test("the message is one accessible element with no live region of its own, and the card is none", async () => {
		const harness = makeHarness();
		await mountViewport(harness);
		await act(async () => {
			harness.toast.info("Heads up");
		});
		expect(screen.getByTestId(/^toast-toast-\d+$/).props.accessible).not.toBe(true);
		expect(messageStop().props.accessible).toBe(true);
		expect(messageStop().props.accessibilityLiveRegion).toBe("none");
		expect(messageStop().props.accessibilityRole).toBe("none");
	});

	test("the action and the close control are stops of their own, outside the message", async () => {
		const harness = makeHarness();
		await mountViewport(harness);
		await act(async () => {
			harness.toast.show({ title: "Archived", action: { label: "Undo", onPress: () => {} } });
		});
		for (const name of ["Undo", "Dismiss"]) {
			let node: ReturnType<typeof screen.getByRole>["parent"] = screen.getByRole("button", { name }).parent;
			while (node !== null) {
				expect(node.props.accessible).not.toBe(true);
				node = node.parent;
			}
		}
		expect(messageStop()).toHaveTextContent("Archived");
	});

	test("an error toast is announced as an alert", async () => {
		const harness = makeHarness();
		await mountViewport(harness);
		await act(async () => {
			harness.toast.error("Upload failed");
		});
		expect(screen.getByRole("alert")).toBeOnTheScreen();
	});

	test("each revision is announced once, on Android through the announcement route only", async () => {
		setPlatform("android");
		const announce = jest.spyOn(AccessibilityInfo, "announceForAccessibility").mockImplementation(() => {});
		announce.mockClear();
		const harness = makeHarness();
		await mountViewport(harness);
		let id = "";
		await act(async () => {
			({ id } = harness.toast({ title: "Saving", isLoading: true }));
		});
		expect(announce).toHaveBeenCalledTimes(1);
		expect(announce).toHaveBeenLastCalledWith("Saving");
		await advance(600);
		await act(async () => {
			harness.toast.update(id, { title: "Saved", isLoading: false, status: "success" });
		});
		expect(announce).toHaveBeenCalledTimes(2);
		expect(announce).toHaveBeenLastCalledWith("Saved");
		announce.mockRestore();
	});

	test("announce: false silences a toast on every platform", async () => {
		setPlatform("ios");
		const announce = jest.spyOn(AccessibilityInfo, "announceForAccessibility").mockImplementation(() => {});
		const announceWithOptions = jest
			.spyOn(AccessibilityInfo, "announceForAccessibilityWithOptions")
			.mockImplementation(() => {});
		announce.mockClear();
		announceWithOptions.mockClear();
		const harness = makeHarness();
		await mountViewport(harness);
		await act(async () => {
			harness.toast({ title: "Saved", announce: false });
		});
		expect(announce).not.toHaveBeenCalled();
		expect(announceWithOptions).not.toHaveBeenCalled();
		announce.mockRestore();
		announceWithOptions.mockRestore();
	});

	test("toasts shown together are each announced on iOS, queued behind each other", async () => {
		setPlatform("ios");
		const announceWithOptions = jest
			.spyOn(AccessibilityInfo, "announceForAccessibilityWithOptions")
			.mockImplementation(() => {});
		announceWithOptions.mockClear();
		const harness = makeHarness();
		await mountViewport(harness);
		await act(async () => {
			harness.toast.success("First");
			harness.toast.success("Second");
		});
		expect(announceWithOptions).toHaveBeenCalledWith("First", { queue: true });
		expect(announceWithOptions).toHaveBeenCalledWith("Second", { queue: true });
		announceWithOptions.mockRestore();
	});

	test("on iOS a plain toast queues its announcement behind VoiceOver speech", async () => {
		setPlatform("ios");
		const announceWithOptions = jest
			.spyOn(AccessibilityInfo, "announceForAccessibilityWithOptions")
			.mockImplementation(() => {});
		announceWithOptions.mockClear();
		const harness = makeHarness();
		await mountViewport(harness);
		await act(async () => {
			harness.toast.success("Saved");
		});
		expect(announceWithOptions).toHaveBeenCalledWith("Saved", { queue: true });
		announceWithOptions.mockRestore();
	});

	test("on iOS a failure interrupts VoiceOver speech", async () => {
		setPlatform("ios");
		const announceWithOptions = jest
			.spyOn(AccessibilityInfo, "announceForAccessibilityWithOptions")
			.mockImplementation(() => {});
		announceWithOptions.mockClear();
		const harness = makeHarness();
		await mountViewport(harness);
		await act(async () => {
			harness.toast.error("Upload failed");
		});
		expect(announceWithOptions).toHaveBeenCalledWith("Upload failed", { queue: false });
		announceWithOptions.mockRestore();
	});

	test("the action runs its callback and hides the toast", async () => {
		const onPress = jest.fn();
		const harness = makeHarness();
		await mountViewport(harness);
		await act(async () => {
			harness.toast.show({ title: "Archived", action: { label: "Undo", onPress } });
		});
		await fireEvent(screen.getByRole("button", { name: "Undo" }), "accessibilityTap");
		expect(onPress).toHaveBeenCalledTimes(1);
		expect(harness.store.getSnapshot()[0]?.isExiting).toBe(true);
	});

	test("the close control hides the toast", async () => {
		const harness = makeHarness();
		await mountViewport(harness);
		await act(async () => {
			harness.toast.show({ title: "Saved" });
		});
		await fireEvent(screen.getByRole("button", { name: "Dismiss" }), "accessibilityTap");
		expect(harness.store.getSnapshot()[0]?.isExiting).toBe(true);
	});

	test("a loading toast's spinner adds no name to the card", async () => {
		const harness = makeHarness();
		await mountViewport(harness);
		await act(async () => {
			harness.toast.show({ title: "Saving", isLoading: true });
		});
		expect(screen.queryByLabelText("Loading", { includeHiddenElements: true })).not.toBeOnTheScreen();
	});

	test("a loading toast has no close control", async () => {
		const harness = makeHarness();
		await mountViewport(harness);
		await act(async () => {
			harness.toast.show({ title: "Saving", isLoading: true });
		});
		expect(screen.getByText("Saving")).toBeOnTheScreen();
		expect(screen.queryByRole("button", { name: "Dismiss" })).not.toBeOnTheScreen();
	});

	test("the message offers escape and dismiss, and leaves the action to its own button", async () => {
		const harness = makeHarness();
		await mountViewport(harness);
		await act(async () => {
			harness.toast.show({ title: "Archived", action: { label: "Undo", onPress: () => {} } });
		});
		const names = (messageStop().props.accessibilityActions as { name: string }[]).map((action) => action.name);
		expect(names).toEqual(["escape", "dismiss"]);
	});

	test("the card's own accessibility props go to the message", async () => {
		const onAccessibilityAction = jest.fn();
		await renderWithProviders(
			<Toast
				accessibilityActions={[{ label: "Copy", name: "copy" }]}
				accessibilityHint="Saved to your library"
				accessibilityLabel="Photo saved"
				accessibilityLiveRegion="assertive"
				onAccessibilityAction={onAccessibilityAction}
				testID="card"
			>
				<Toast.Content testID="message">
					<Toast.Title>Saved</Toast.Title>
				</Toast.Content>
			</Toast>
		);
		const message = screen.getByTestId("message");
		expect(message.props).toMatchObject({
			accessibilityHint: "Saved to your library",
			accessibilityLabel: "Photo saved",
			accessibilityLiveRegion: "assertive",
		});
		expect(screen.getByTestId("card").props.accessibilityLabel).toBeUndefined();
		await fireEvent(message, "accessibilityAction", { nativeEvent: { actionName: "copy" } });
		expect(onAccessibilityAction).toHaveBeenCalledTimes(1);
	});

	test("the card's role, state, value and aria props go to the message too", async () => {
		await renderWithProviders(
			<Toast
				accessibilityState={{ busy: true }}
				accessibilityValue={{ text: "Half done" }}
				aria-label="Photo saved"
				aria-live="assertive"
				role="status"
				testID="card"
			>
				<Toast.Content testID="message">
					<Toast.Title>Saved</Toast.Title>
				</Toast.Content>
			</Toast>
		);
		expect(screen.getByLabelText("Photo saved")).toBe(screen.getByTestId("message"));
		expect(screen.getByTestId("message").props).toMatchObject({
			accessibilityState: { busy: true },
			accessibilityValue: { text: "Half done" },
			"aria-live": "assertive",
			role: "status",
		});
		const card = screen.getByTestId("card").props;
		for (const name of ["accessibilityState", "accessibilityValue", "aria-label", "aria-live", "role"]) {
			expect(card[name]).toBeUndefined();
		}
	});

	test("a control inside Toast.Content warns, and one beside it does not", async () => {
		const warn = jest.spyOn(console, "warn").mockImplementation(() => {});
		await renderWithProviders(
			<Toast>
				<Toast.Content>
					<Toast.Title>Archived</Toast.Title>
				</Toast.Content>
				<Toast.Action onPress={() => {}}>Undo</Toast.Action>
			</Toast>
		);
		expect(warn).not.toHaveBeenCalledWith(expect.stringContaining("[Toast.Content]"));
		await renderWithProviders(
			<Toast>
				<Toast.Content>
					<Toast.Title>Archived</Toast.Title>
					<Toast.Action onPress={() => {}}>Undo</Toast.Action>
				</Toast.Content>
			</Toast>
		);
		expect(warn).toHaveBeenCalledWith(expect.stringContaining("[Toast.Content]"));
		warn.mockRestore();
	});

	test("a toast revived by show after a swipe comes back on screen", async () => {
		const harness = makeHarness();
		await mountViewport(harness);
		await act(async () => {
			harness.toast({ id: "sync", title: "Syncing", duration: 0 });
		});
		await act(async () => {
			jest.advanceTimersByTime(500);
		});
		await act(async () => {
			fireGestureHandler(getByGestureTestId("toast-sync-pan"), [
				{ state: State.BEGAN, translationX: 0, translationY: 0, velocityX: 0, velocityY: 0 },
				{ state: State.ACTIVE, translationX: 300, translationY: 0, velocityX: 2000, velocityY: 0 },
				{ state: State.END, translationX: 300, translationY: 0, velocityX: 2000, velocityY: 0 },
			]);
			jest.advanceTimersByTime(16);
		});
		expect(harness.store.getSnapshot()[0]?.isExiting).toBe(true);
		await act(async () => {
			harness.toast({ id: "sync", title: "Synced", duration: 0 });
		});
		await act(async () => {
			jest.advanceTimersByTime(1000);
		});
		const { jestAnimatedStyle } = screen.getByTestId("toast-sync-motion").props as {
			jestAnimatedStyle?: { value: { transform?: { translateX?: number }[] } };
		};
		// `|| 0` folds -0 into 0.
		expect(jestAnimatedStyle?.value.transform?.[0]?.translateX || 0).toBe(0);
		expect(screen.getByText("Synced")).toBeOnTheScreen();
	});

	test("a cancelled pan puts the toast back instead of dismissing it", async () => {
		const harness = makeHarness();
		await mountViewport(harness);
		await act(async () => {
			harness.toast({ id: "sync", title: "Syncing", duration: 0 });
		});
		await act(async () => {
			jest.advanceTimersByTime(500);
		});
		await act(async () => {
			fireGestureHandler(getByGestureTestId("toast-sync-pan"), [
				{ state: State.BEGAN, translationX: 0, translationY: 0, velocityX: 0, velocityY: 0 },
				{ state: State.ACTIVE, translationX: 300, translationY: 0, velocityX: 2000, velocityY: 0 },
				{ state: State.CANCELLED, translationX: 300, translationY: 0, velocityX: 2000, velocityY: 0 },
			]);
			jest.advanceTimersByTime(1000);
		});
		expect(harness.store.getSnapshot()[0]?.isExiting).toBe(false);
		const { jestAnimatedStyle } = screen.getByTestId("toast-sync-motion").props as {
			jestAnimatedStyle?: { value: { transform?: { translateX?: number }[] } };
		};
		// `|| 0` folds -0 into 0.
		expect(jestAnimatedStyle?.value.transform?.[0]?.translateX || 0).toBe(0);
	});

	test("a disabled action says so to assistive tech and cannot run", async () => {
		const onPress = jest.fn();
		const harness = makeHarness();
		await mountViewport(harness);
		await act(async () => {
			harness.toast.show({
				duration: 0,
				render: () => (
					<Toast status="info" testID="custom-toast">
						<Toast.Content>
							<Toast.Title>Syncing</Toast.Title>
						</Toast.Content>
						<Toast.Action disabled onPress={onPress}>
							Undo
						</Toast.Action>
					</Toast>
				),
			});
		});
		expect(screen.getByRole("button", { name: "Undo" })).toBeDisabled();
		await fireEvent(screen.getByRole("button", { name: "Undo" }), "accessibilityTap");
		expect(onPress).not.toHaveBeenCalled();
		expect(harness.store.getSnapshot()[0]?.isExiting).toBe(false);
	});

	test("a toast shown again with its id while leaving survives the old exit", async () => {
		const onHide = jest.fn();
		const harness = makeHarness();
		await mountViewport(harness);
		await act(async () => {
			harness.toast.show({ id: "sync", title: "Syncing", duration: 0, onHide });
		});
		await act(async () => {
			harness.toast.hide("sync");
		});
		await act(async () => {
			harness.toast.show({ id: "sync", title: "Synced", duration: 0, onHide });
		});
		await act(async () => {
			jest.advanceTimersByTime(1000);
		});
		expect(harness.store.getSnapshot().map((item) => item.id)).toEqual(["sync"]);
		expect(screen.getByText("Synced")).toBeOnTheScreen();
		expect(onHide).not.toHaveBeenCalled();
	});

	test("hiding a queued toast removes it and calls its onHide", async () => {
		const onHide = jest.fn();
		const harness = makeHarness();
		await mountViewport(harness);
		let oldest: { hide: () => void } | undefined;
		await act(async () => {
			oldest = harness.toast({ title: "Oldest", duration: 0, onHide });
			for (let index = 0; index < 3; index += 1) harness.toast({ title: `Newer ${index}`, duration: 0 });
		});
		expect(screen.queryByText("Oldest")).not.toBeOnTheScreen();
		await act(async () => {
			oldest?.hide();
		});
		expect(harness.store.getSnapshot().map((item) => (item.kind === "message" ? item.title : item.id))).toEqual([
			"Newer 0",
			"Newer 1",
			"Newer 2",
		]);
		expect(onHide).toHaveBeenCalledTimes(1);
	});

	test("a VoiceOver double-tap on the action runs it once and hides the toast", async () => {
		setPlatform("ios");
		const onPress = jest.fn();
		const harness = makeHarness();
		await mountViewport(harness);
		await act(async () => {
			harness.toast.show({ title: "Archived", action: { label: "Undo", onPress } });
		});
		await fireEvent(screen.getByRole("button", { name: "Undo" }), "accessibilityTap");
		expect(onPress).toHaveBeenCalledTimes(1);
		expect(harness.store.getSnapshot()[0]?.isExiting).toBe(true);
	});

	test("a double-tap on the message does nothing", async () => {
		const harness = makeHarness();
		await mountViewport(harness);
		await act(async () => {
			harness.toast.show({ title: "Archived", action: { label: "Undo", onPress: () => {} } });
		});
		expect(messageStop().props.onAccessibilityTap).toBeUndefined();
	});

	test("hideAll keeps the card behind at its depth while it leaves", async () => {
		const harness = makeHarness();
		await mountViewport(harness);
		await act(async () => {
			harness.toast({ id: "back", title: "Back", duration: 0 });
			harness.toast({ id: "front", title: "Front", duration: 0 });
		});
		await advance(1000);
		const scaleBehind = motionScale("back");
		await act(async () => {
			harness.toast.hideAll();
		});
		// Less than the 160 ms exit, so the card is still drawn.
		await advance(150);
		expect(scaleBehind).toBeLessThan(1);
		expect(motionScale("back")).toBeCloseTo(scaleBehind, 3);
	});

	test("a card hidden while it moves up keeps moving up as it leaves", async () => {
		const harness = makeHarness();
		await mountViewport(harness);
		await act(async () => {
			harness.toast({ id: "back", title: "Back", duration: 0 });
			harness.toast({ id: "front", title: "Front", duration: 0 });
		});
		await advance(1000);
		await act(async () => {
			harness.toast.hide("front");
		});
		await advance(60);
		const scaleWhenHidden = motionScale("back");
		await act(async () => {
			harness.toast.hide("back");
		});
		await advance(60);
		expect(motionScale("back")).toBeGreaterThanOrEqual(scaleWhenHidden);
	});

	test("VoiceOver's escape gesture hides the toast", async () => {
		const harness = makeHarness();
		await mountViewport(harness);
		await act(async () => {
			harness.toast("Link copied");
		});
		await fireEvent(screen.getByTestId(/^toast-toast-\d+$/), "accessibilityEscape");
		expect(harness.store.getSnapshot()[0]?.isExiting).toBe(true);
	});

	test("a screen reader's dismiss action hides the toast", async () => {
		const harness = makeHarness();
		await mountViewport(harness);
		await act(async () => {
			harness.toast("Link copied");
		});
		await fireEvent(messageStop(), "accessibilityAction", {
			nativeEvent: { actionName: "dismiss" },
		});
		expect(harness.store.getSnapshot()[0]?.isExiting).toBe(true);
	});

	test("auto-dismisses once its duration has run", async () => {
		const harness = makeHarness();
		await mountViewport(harness);
		await act(async () => {
			harness.toast.show({ title: "Gone soon", duration: 1000 });
		});
		expect(harness.store.getSnapshot()[0]?.isExiting).toBe(false);
		await act(async () => {
			jest.advanceTimersByTime(999);
		});
		expect(harness.store.getSnapshot()[0]?.isExiting).toBe(false);
		await act(async () => {
			jest.advanceTimersByTime(2);
		});
		expect(harness.store.getSnapshot()[0]?.isExiting).toBe(true);
	});

	test("a staggered toast's clock starts once it has entered", async () => {
		const harness = makeHarness();
		await mountViewport(harness);
		await act(async () => {
			for (let index = 0; index < 6; index += 1) harness.toast({ title: `Toast ${index}`, duration: 1000 });
		});
		const newest = harness.store.getSnapshot()[5];
		expect(newest?.batchIndex).toBe(5);
		// The newest enters after 5 × 220 ms, so at 1500 ms it has been up for 400 ms.
		await act(async () => {
			jest.advanceTimersByTime(1500);
		});
		expect(harness.store.getSnapshot().find((item) => item.id === newest?.id)?.isExiting).toBe(false);
		await act(async () => {
			jest.advanceTimersByTime(700);
		});
		expect(harness.store.getSnapshot().find((item) => item.id === newest?.id)?.isExiting ?? true).toBe(true);
	});

	test("an update during the stagger still waits for the entrance", async () => {
		const harness = makeHarness();
		await mountViewport(harness);
		await act(async () => {
			for (let index = 0; index < 6; index += 1) harness.toast({ title: `Toast ${index}`, duration: 0 });
		});
		const newest = harness.store.getSnapshot()[5];
		await act(async () => {
			jest.advanceTimersByTime(100);
		});
		await act(async () => {
			if (newest) harness.toast.update(newest.id, { duration: 500 });
		});
		// The newest enters at 1100 ms, so a 500 ms clock runs until 1600 ms.
		await act(async () => {
			jest.advanceTimersByTime(1300);
		});
		expect(harness.store.getSnapshot().find((item) => item.id === newest?.id)?.isExiting).toBe(false);
	});

	test("duration 0 stays until hidden", async () => {
		const harness = makeHarness();
		await mountViewport(harness);
		await act(async () => {
			harness.toast.show({ title: "Persistent", duration: 0 });
		});
		await act(async () => {
			jest.advanceTimersByTime(60_000);
		});
		expect(harness.store.getSnapshot()[0]?.isExiting).toBe(false);
		expect(screen.getByText("Persistent")).toBeOnTheScreen();
	});

	test("toast.hideAll marks every toast as leaving", async () => {
		const harness = makeHarness();
		await mountViewport(harness);
		await act(async () => {
			harness.toast.show({ title: "One", duration: 0 });
			harness.toast.show({ title: "Two", duration: 0 });
		});
		await act(async () => {
			harness.toast.hideAll();
		});
		expect(harness.store.getSnapshot().every((item) => item.isExiting)).toBe(true);
	});

	test("hideAll with a queued toast never draws or announces it", async () => {
		const announce = jest.spyOn(AccessibilityInfo, "announceForAccessibility");
		const harness = makeHarness();
		await mountViewport(harness);
		await act(async () => {
			for (let index = 0; index < 4; index += 1) harness.toast.info(`Toast ${index}`, { duration: 0 });
		});
		const announced = announce.mock.calls.length;
		await act(async () => {
			harness.toast.hideAll();
		});
		expect(screen.queryByText("Toast 0")).not.toBeOnTheScreen();
		expect(announce.mock.calls.length).toBe(announced);
		expect(harness.store.getSnapshot().some((item) => item.kind === "message" && item.title === "Toast 0")).toBe(false);
		announce.mockRestore();
	});

	test("toast.update changes the text in place", async () => {
		const harness = makeHarness();
		await mountViewport(harness);
		let id = "";
		await act(async () => {
			id = harness.toast.show({ title: "Saving", duration: 0 }).id;
		});
		await act(async () => {
			harness.toast.update(id, { title: "Saved" });
		});
		expect(screen.getByText("Saved")).toBeOnTheScreen();
		expect(screen.queryByText("Saving")).not.toBeOnTheScreen();
	});

	test("a custom render hides the toast it is drawn in without an onHide", async () => {
		const harness = makeHarness();
		await mountViewport(harness);
		await act(async () => {
			harness.toast.show({
				duration: 0,
				render: () => (
					<Toast status="success">
						<Toast.Content>
							<Toast.Title>Invite sent</Toast.Title>
						</Toast.Content>
						<Toast.Close />
					</Toast>
				),
			});
		});
		expect(screen.getByText("Invite sent")).toBeOnTheScreen();
		await fireEvent(screen.getByRole("button", { name: "Dismiss" }), "accessibilityTap");
		expect(harness.store.getSnapshot()[0]?.isExiting).toBe(true);
	});

	test("a part used outside a Toast throws its documented error", async () => {
		const spy = jest.spyOn(console, "error").mockImplementation(() => {});
		try {
			await expect(renderWithProviders(<Toast.Close />)).rejects.toThrow(
				"Toast.Close must be rendered inside a <Toast>."
			);
			await expect(renderWithProviders(<Toast.Title>x</Toast.Title>)).rejects.toThrow(
				"Toast.Title must be rendered inside a <Toast>."
			);
		} finally {
			spy.mockRestore();
		}
	});
});

describe("Toast offset", () => {
	beforeEach(() => {
		jest.useFakeTimers();
	});

	afterEach(() => {
		jest.useRealTimers();
	});

	type OffsetHarness = Harness & { offsets: ToastOffsetStore<SharedValue<number>> };

	function makeOffsetHarness(): OffsetHarness {
		return { ...makeHarness(), offsets: createToastOffsetStore<SharedValue<number>>() };
	}

	function OffsetViewport({ harness, children }: { harness: OffsetHarness; children?: ReactNode }): ReactElement {
		return (
			<>
				{children}
				<ToastViewport offsetStore={harness.offsets} store={harness.store} />
			</>
		);
	}

	/** Registers `bottom` through the hook, the way an app's tab bar does. */
	function TabBarOffset({ bottom, harness }: { bottom: number | null; harness: OffsetHarness }): null {
		useToastOffset(bottom === null ? null : { bottom }, { store: harness.offsets });
		return null;
	}

	async function showToast(harness: Harness, placement: "top" | "bottom" = "bottom"): Promise<void> {
		await act(async () => {
			harness.toast.show({ title: "Saved", duration: 0, placement });
		});
	}

	/** The translateY a stack is drawn at right now. */
	function liftOf(testID: string): number {
		const { jestAnimatedStyle } = screen.getByTestId(testID).props as {
			jestAnimatedStyle?: { value: { transform?: { translateY?: number }[] } };
		};
		// `|| 0` folds -0 into 0.
		return jestAnimatedStyle?.value.transform?.[0]?.translateY || 0;
	}

	/** Reanimated's JS mappers run on animation frames, so let them catch up. */
	async function settle(): Promise<void> {
		await act(async () => {
			jest.advanceTimersByTime(1000);
		});
	}

	test("the bottom stack lifts by a registered shared value", async () => {
		const harness = makeOffsetHarness();
		const source = makeMutable(0);
		await renderWithProviders(<OffsetViewport harness={harness} />, { wrapper: Overlays });
		await showToast(harness);
		await act(async () => {
			harness.offsets.set({ bottom: source });
		});
		await act(async () => {
			source.value = 84;
		});
		await settle();
		expect(liftOf("toast-stack-bottom")).toBe(-84);
	});

	test("useToastOffset animates a number in and back to 0 on null", async () => {
		const harness = makeOffsetHarness();
		const view = await renderWithProviders(
			<OffsetViewport harness={harness}>
				<TabBarOffset bottom={84} harness={harness} />
			</OffsetViewport>,
			{ wrapper: Overlays }
		);
		await showToast(harness);
		await settle();
		expect(liftOf("toast-stack-bottom")).toBe(-84);

		await view.rerender(
			<OffsetViewport harness={harness}>
				<TabBarOffset bottom={null} harness={harness} />
			</OffsetViewport>
		);
		await settle();
		expect(liftOf("toast-stack-bottom")).toBe(0);
		expect(harness.offsets.getSnapshot().bottom).toBeDefined();
	});

	/** Registers a caller-owned shared value through the hook, or `null`. */
	function SharedBarOffset({
		source,
		isActive,
		harness,
	}: {
		source: SharedValue<number>;
		isActive: boolean;
		harness: OffsetHarness;
	}): null {
		useToastOffset(isActive ? { bottom: source } : null, { store: harness.offsets });
		return null;
	}

	/** The bottom offset the hook has registered right now, in points. */
	function registeredBottom(harness: OffsetHarness): number | undefined {
		return harness.offsets.getSnapshot().bottom?.value;
	}

	// Asserts the registered shared value rather than the stack's lift: the viewport's JS mapper
	// does not redraw after a re-render of a sibling here, while the registered value is exact.
	test("useToastOffset follows a shared value and slides back to 0 on null", async () => {
		const harness = makeOffsetHarness();
		const source = makeMutable(0);
		const view = await renderWithProviders(<SharedBarOffset harness={harness} isActive source={source} />, {
			wrapper: Overlays,
		});
		await act(async () => {
			source.value = 84;
		});
		await settle();
		expect(registeredBottom(harness)).toBe(84);

		await view.rerender(<SharedBarOffset harness={harness} isActive={false} source={source} />);
		await settle();
		expect(registeredBottom(harness)).toBe(0);
		expect(harness.offsets.getSnapshot().bottom).toBeDefined();

		await act(async () => {
			source.value = 120;
		});
		await settle();
		expect(registeredBottom(harness)).toBe(0);

		await view.rerender(<SharedBarOffset harness={harness} isActive source={source} />);
		await settle();
		expect(registeredBottom(harness)).toBe(120);
	});

	test("useToastOffset releases its registration on unmount", async () => {
		const harness = makeOffsetHarness();
		const view = await renderWithProviders(<TabBarOffset bottom={84} harness={harness} />, { wrapper: Overlays });
		expect(harness.offsets.getSnapshot().bottom).toBeDefined();
		await view.unmount();
		expect(harness.offsets.getSnapshot().bottom).toBeUndefined();
	});

	test("the top stack moves down by a top offset", async () => {
		const harness = makeOffsetHarness();
		await renderWithProviders(<OffsetViewport harness={harness} />, { wrapper: Overlays });
		await showToast(harness, "top");
		await act(async () => {
			harness.offsets.set({ top: makeMutable(44) });
		});
		await settle();
		expect(liftOf("toast-stack-top")).toBe(44);
	});
});

describe("Toast labels", () => {
	beforeEach(() => {
		jest.useFakeTimers();
		resetAnnouncer();
	});

	afterEach(() => {
		jest.useRealTimers();
		setPlatform(originalOS);
	});

	const german = {
		dismiss: "Schließen",
		action: "Aktion",
		announcement: (title: string, description: string) => `${title} – ${description}`,
	};

	test("the labels prop names the close control, the dismiss action and a non-string action", async () => {
		await renderWithProviders(
			<Toast labels={german}>
				<Toast.Content testID="message">
					<Toast.Title>Fehler</Toast.Title>
				</Toast.Content>
				<Toast.Action>{<Toast.Title>Go</Toast.Title>}</Toast.Action>
				<Toast.Close />
			</Toast>
		);
		expect(screen.getByRole("button", { name: "Schließen" })).toBeOnTheScreen();
		expect(screen.getByRole("button", { name: "Aktion" })).toBeOnTheScreen();
		const actions = (
			screen.getByTestId("message").props as { accessibilityActions: { name: string; label?: string }[] }
		).accessibilityActions;
		expect(actions.find((entry) => entry.name === "dismiss")?.label).toBe("Schließen");
	});

	test("a LabelsProvider changes them too, and the prop wins key by key", async () => {
		await renderWithProviders(
			<LabelsProvider labels={{ toast: german }}>
				<Toast labels={{ dismiss: "Zu" }}>
					<Toast.Close />
				</Toast>
			</LabelsProvider>
		);
		expect(screen.getByRole("button", { name: "Zu" })).toBeOnTheScreen();
	});

	test("an accessibilityLabel beats labels", async () => {
		await renderWithProviders(
			<Toast labels={german}>
				<Toast.Close accessibilityLabel="Weg" />
			</Toast>
		);
		expect(screen.getByRole("button", { name: "Weg" })).toBeOnTheScreen();
	});

	test("the viewport announces through the provider's announcement", async () => {
		const announce = jest.spyOn(AccessibilityInfo, "announceForAccessibilityWithOptions").mockImplementation(() => {});
		announce.mockClear();
		setPlatform("ios");
		const harness = makeHarness();
		await renderWithProviders(
			<LabelsProvider labels={{ toast: german }}>
				<ToastViewport store={harness.store} />
			</LabelsProvider>,
			{ wrapper: Overlays }
		);
		await act(async () => {
			harness.toast({ title: "Fehler", description: "Bank" });
		});
		expect(announce).toHaveBeenCalledWith("Fehler – Bank", expect.anything());
		announce.mockRestore();
		setPlatform(originalOS);
	});
});

describe("Toast options", () => {
	beforeEach(() => {
		jest.useFakeTimers();
		resetAnnouncer();
	});

	afterEach(() => {
		jest.useRealTimers();
		setPlatform(originalOS);
	});

	function Glyph(): ReactElement {
		return <View testID="own-glyph" />;
	}

	/** How far sideways a card is drawn, in points. */
	function motionX(id: string): number {
		const { jestAnimatedStyle } = screen.getByTestId(`toast-${id}-motion`).props as {
			jestAnimatedStyle?: { value: { transform?: { translateX?: number }[] } };
		};
		// `|| 0` folds -0 into 0.
		return jestAnimatedStyle?.value.transform?.[0]?.translateX || 0;
	}

	/** The furthest a card strays sideways over the next `ms`. */
	async function furthestX(id: string, ms: number): Promise<number> {
		let furthest = 0;
		for (let elapsed = 0; elapsed < ms; elapsed += 32) {
			await advance(32);
			furthest = Math.max(furthest, Math.abs(motionX(id)));
		}
		return furthest;
	}

	async function fling(id: string): Promise<void> {
		await act(async () => {
			fireGestureHandler(getByGestureTestId(`toast-${id}-pan`), [
				{ state: State.BEGAN, translationX: 0, translationY: 0, velocityX: 0, velocityY: 0 },
				{ state: State.ACTIVE, translationX: 300, translationY: 0, velocityX: 2000, velocityY: 0 },
				{ state: State.END, translationX: 300, translationY: 0, velocityX: 2000, velocityY: 0 },
			]);
			jest.advanceTimersByTime(1000);
		});
	}

	test("a fling leaves a toast that is not swipeable up and at rest; its close control still works", async () => {
		const harness = makeHarness();
		await mountViewport(harness);
		await act(async () => {
			harness.toast({ id: "call", title: "Call on hold", duration: 0, isSwipeable: false });
		});
		await advance(500);
		await fling("call");
		expect(harness.store.getSnapshot()[0]?.isExiting).toBe(false);
		expect(motionX("call")).toBe(0);
		setPlatform("ios");
		await act(async () => {
			harness.toast.update("call", { title: "Call on hold" });
		});
		await fireEvent(screen.getByRole("button", { name: "Dismiss" }), "accessibilityTap");
		expect(harness.store.getSnapshot()[0]?.isExiting).toBe(true);
	});

	test("the viewport's defaults place and time a toast that names neither", async () => {
		const harness = makeHarness();
		await renderWithProviders(<ToastViewport defaultDuration={1500} defaultPlacement="top" store={harness.store} />, {
			wrapper: Overlays,
		});
		await act(async () => {
			harness.toast({ id: "plain", title: "Plain" });
			harness.toast({ id: "own", title: "Own", placement: "bottom", duration: 0 });
		});
		expect(within(screen.getByTestId("toast-stack-top")).getByText("Plain")).toBeOnTheScreen();
		expect(within(screen.getByTestId("toast-stack-bottom")).getByText("Own")).toBeOnTheScreen();
		await advance(2500);
		expect(screen.queryByText("Plain")).not.toBeOnTheScreen();
		expect(screen.getByText("Own")).toBeOnTheScreen();
	});

	test("an icon replaces the status glyph, and a spinner replaces both", async () => {
		const harness = makeHarness();
		await mountViewport(harness);
		await act(async () => {
			harness.toast({ id: "a", title: "Lights off", icon: Glyph, duration: 0 });
		});
		expect(screen.getByTestId("own-glyph", { includeHiddenElements: true })).toBeOnTheScreen();
		await act(async () => {
			harness.toast.update("a", { isLoading: true });
		});
		expect(screen.queryByTestId("own-glyph", { includeHiddenElements: true })).not.toBeOnTheScreen();
	});

	test("onPress makes the message a button that runs it once with the handle and hides the toast", async () => {
		setPlatform("ios");
		const onPress = jest.fn();
		const harness = makeHarness();
		await mountViewport(harness);
		await act(async () => {
			harness.toast({ id: "msg", title: "New message", description: "From Priya", onPress });
		});
		const message = screen.getByTestId("toast-msg-message");
		expect(message.props).toMatchObject({ accessibilityRole: "button", accessible: true });
		const names = (message.props.accessibilityActions as { name: string }[]).map((action) => action.name);
		expect(names).toEqual(expect.arrayContaining(["escape", "dismiss"]));
		await fireEvent(message, "accessibilityTap");
		expect(onPress).toHaveBeenCalledTimes(1);
		expect(onPress).toHaveBeenCalledWith(expect.objectContaining({ id: "msg" }));
		expect(harness.store.getSnapshot()[0]?.isExiting).toBe(true);
	});

	test("a message with onPress is a button whatever role the card names", async () => {
		await renderWithProviders(
			<Toast role="status">
				<Toast.Content onPress={() => {}} testID="message">
					<Toast.Title>New</Toast.Title>
				</Toast.Content>
			</Toast>
		);
		expect(screen.getByRole("button", { name: "New" })).toBe(screen.getByTestId("message"));
	});

	test("a tap on the message runs onPress; a tap on the action does not", async () => {
		const onPress = jest.fn();
		const onAction = jest.fn();
		const harness = makeHarness();
		await mountViewport(harness);
		const show = () =>
			harness.toast({ id: "msg", title: "New", onPress, action: { label: "Reply", onPress: onAction } });
		const tap = async (testID: string) => {
			await act(async () => {
				fireGestureHandler(getByGestureTestId(`${testID}-press`), [
					{ state: State.BEGAN },
					{ state: State.ACTIVE },
					{ state: State.END },
				]);
				jest.advanceTimersByTime(16);
			});
		};
		await act(async () => {
			show();
		});
		await tap("toast-msg-action");
		expect(onAction).toHaveBeenCalledTimes(1);
		expect(onPress).not.toHaveBeenCalled();
		await act(async () => {
			show();
		});
		await tap("toast-msg-message");
		expect(onPress).toHaveBeenCalledTimes(1);
		expect(onAction).toHaveBeenCalledTimes(1);
	});

	test("the dismiss action on a pressable message hides it without running onPress", async () => {
		const onPress = jest.fn();
		const harness = makeHarness();
		await mountViewport(harness);
		await act(async () => {
			harness.toast({ id: "msg", title: "New message", onPress });
		});
		await fireEvent(screen.getByTestId("toast-msg-message"), "accessibilityAction", {
			nativeEvent: { actionName: "dismiss" },
		});
		expect(harness.store.getSnapshot()[0]?.isExiting).toBe(true);
		expect(onPress).not.toHaveBeenCalled();
	});

	test("entrance shake moves the card sideways once it is in, then rests", async () => {
		const harness = makeHarness();
		await mountViewport(harness);
		await act(async () => {
			harness.toast.error("Wrong code", { id: "pin", entrance: "shake", duration: 0 });
		});
		expect(await furthestX("pin", 1000)).toBeGreaterThan(3);
		expect(motionX("pin")).toBe(0);
	});

	test("a toast without the option does not shake", async () => {
		const harness = makeHarness();
		await mountViewport(harness);
		await act(async () => {
			harness.toast.error("Wrong code", { id: "pin", duration: 0 });
		});
		expect(await furthestX("pin", 1000)).toBe(0);
	});

	test("showing the same failure again shakes it again", async () => {
		const harness = makeHarness();
		await mountViewport(harness);
		const show = () => harness.toast.error("Wrong code", { id: "pin", entrance: "shake", duration: 0 });
		await act(async () => {
			show();
		});
		await advance(1500);
		await act(async () => {
			show();
		});
		expect(await furthestX("pin", 600)).toBeGreaterThan(3);
	});

	test("an update that does not ask for a shake cancels one still waiting to run", async () => {
		const harness = makeHarness();
		await mountViewport(harness);
		await act(async () => {
			harness.toast.error("Wrong code", { id: "pin", entrance: "shake", duration: 0 });
		});
		await advance(50);
		await act(async () => {
			harness.toast.update("pin", { status: "success", title: "Signed in" });
		});
		expect(await furthestX("pin", 1000)).toBe(0);
	});

	test("a toast that comes back from the queue does not shake again", async () => {
		const harness = makeHarness();
		await mountViewport(harness);
		await act(async () => {
			harness.toast.error("Wrong code", { id: "pin", entrance: "shake", duration: 0 });
		});
		expect(await furthestX("pin", 1000)).toBeGreaterThan(3);
		for (const id of ["a", "b", "c"]) {
			await act(async () => {
				harness.toast({ id, title: id, duration: 0 });
			});
		}
		await advance(1000);
		expect(screen.queryByTestId("toast-pin-motion")).toBeNull();
		await act(async () => {
			harness.store.dispatch({ type: "hide", id: "c" });
		});
		await advance(OVERLAY_MOTION.exitMs + 20);
		expect(screen.getByTestId("toast-pin-motion", { includeHiddenElements: true })).toBeTruthy();
		expect(await furthestX("pin", 1000)).toBe(0);
	});

	test("the shake runs in StrictMode, where the first mount effect is thrown away", async () => {
		const harness = makeHarness();
		await renderWithProviders(
			<StrictMode>
				<ToastViewport store={harness.store} />
			</StrictMode>,
			{ wrapper: Overlays }
		);
		await act(async () => {
			harness.toast.error("Wrong code", { id: "pin", entrance: "shake", duration: 0 });
		});
		expect(await furthestX("pin", 1000)).toBeGreaterThan(3);
	});

	test("the shake rests under calm motion", async () => {
		const harness = makeHarness();
		await renderWithProviders(
			<CalmMotionProvider isMotionCalm>
				<ToastViewport store={harness.store} />
			</CalmMotionProvider>,
			{ wrapper: Overlays }
		);
		await act(async () => {
			harness.toast.error("Wrong code", { id: "pin", entrance: "shake", duration: 0 });
		});
		expect(await furthestX("pin", 1000)).toBe(0);
		expect(screen.getByText("Wrong code")).toBeOnTheScreen();
	});
});
