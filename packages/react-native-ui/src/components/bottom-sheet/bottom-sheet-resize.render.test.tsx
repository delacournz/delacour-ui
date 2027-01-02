import { useBottomSheetInternal } from "@delacour/react-native-bottom-sheet";
import { afterEach, beforeEach, describe, expect, jest, test } from "@jest/globals";
import { createRef, type ReactElement, type ReactNode } from "react";
import { act, renderWithProviders, screen } from "../../test/render";
import { OverlayProvider } from "../overlay";
import { Text } from "../text";
import { BottomSheet, type BottomSheetProps, type BottomSheetRef } from "./bottom-sheet";
import { BottomSheetProvider } from "./bottom-sheet-provider";

/** The body's height at open. With `HANDLE` and no bottom inset, the sheet's snap point is `HANDLE` more. */
const SHORT = 180;
const HANDLE = 20;
/** Long enough for either platform's animation to end, and a second one after it. */
const SETTLED = 3000;
/** `ANIM_STATUS.RUNNING`, which the engine keeps to itself. */
const RUNNING = 1;
/** Into the opening animation, and nowhere near its end. */
const MID_ANIMATION = 64;

let sheet: ReturnType<typeof useBottomSheetInternal>;
const ref = createRef<BottomSheetRef>();

function Providers({ children }: { children: ReactNode }): ReactElement {
	return (
		<OverlayProvider>
			<BottomSheetProvider>{children}</BottomSheetProvider>
		</OverlayProvider>
	);
}

function Body(): ReactElement {
	sheet = useBottomSheetInternal("Body");
	return <Text>Body</Text>;
}

const advance = (ms: number) =>
	act(async () => {
		jest.advanceTimersByTime(ms);
	});

/** Jest lays nothing out, so a test writes the heights `onLayout` would have measured. */
async function grow(contentHeight: number): Promise<void> {
	await act(async () => {
		sheet.state.contentHeight.value = contentHeight;
	});
}

/** Opens a sheet and stops part way through its opening animation. */
async function openHalfWay(props: Omit<BottomSheetProps, "children"> = {}): Promise<void> {
	await renderWithProviders(
		<BottomSheet ref={ref} defaultOpen {...props}>
			<BottomSheet.Portal>
				<BottomSheet.Container>
					<BottomSheet.Content>
						<Body />
					</BottomSheet.Content>
				</BottomSheet.Container>
			</BottomSheet.Portal>
		</BottomSheet>,
		{ wrapper: Providers }
	);
	await act(async () => {
		sheet.state.containerWidth.value = 400;
		sheet.state.containerHeight.value = 800;
		sheet.state.handleHeight.value = HANDLE;
		sheet.state.contentHeight.value = SHORT;
	});
	await advance(MID_ANIMATION);
	expect(sheet.state.base.value).toBeGreaterThan(0);
	expect(sheet.state.animStatus.value).toBe(RUNNING);
}

describe("a BottomSheet whose snap points move while it animates", () => {
	beforeEach(() => {
		jest.useFakeTimers();
	});
	afterEach(() => {
		jest.useRealTimers();
	});

	test("ends at the new height when its content grows", async () => {
		const onIndexChange = jest.fn();
		await openHalfWay({ onIndexChange });
		await grow(300);
		await advance(SETTLED);
		expect(sheet.state.base.value).toBe(300 + HANDLE);
		expect(sheet.state.currentIndex.value).toBe(0);
		expect(onIndexChange).toHaveBeenCalledTimes(1);
	});

	test("stays open when its content more than doubles", async () => {
		const onClose = jest.fn();
		const onOpenChange = jest.fn();
		await openHalfWay({ onClose, onOpenChange });
		await grow(480);
		await advance(SETTLED);
		expect(onClose).not.toHaveBeenCalled();
		expect(onOpenChange).not.toHaveBeenCalledWith(false);
		expect(screen.getByText("Body")).toBeOnTheScreen();
		expect(sheet.state.base.value).toBe(480 + HANDLE);
	});

	test("ends at the new height when its content shrinks", async () => {
		await openHalfWay();
		await grow(100);
		await advance(SETTLED);
		expect(sheet.state.base.value).toBe(100 + HANDLE);
	});

	test("follows content that grows again on the way to the new height", async () => {
		await openHalfWay();
		await grow(300);
		await advance(400);
		await grow(700);
		await advance(SETTLED);
		expect(sheet.state.base.value).toBe(700 + HANDLE);
	});

	test("stays on its snap point when only a lower one moves", async () => {
		await openHalfWay({ snapPoints: [600], initialIndex: 1 });
		await grow(400);
		await advance(SETTLED);
		expect(sheet.state.base.value).toBe(600);
		expect(sheet.state.currentIndex.value).toBe(1);
	});

	test("leaves a height asked for by snapToPosition alone", async () => {
		await openHalfWay();
		await advance(SETTLED);
		await act(async () => {
			ref.current?.snapToPosition(150);
		});
		await advance(MID_ANIMATION);
		await grow(200);
		await advance(SETTLED);
		expect(sheet.state.base.value).toBe(150);
	});

	test("closes when asked to after its content grew on the way up", async () => {
		const onClose = jest.fn();
		await openHalfWay({ onClose });
		await grow(480);
		await act(async () => {
			ref.current?.close();
		});
		await advance(SETTLED);
		expect(onClose).toHaveBeenCalledTimes(1);
		expect(screen.queryByText("Body")).not.toBeOnTheScreen();
	});

	test("still closes when its content grows on the way down", async () => {
		const onClose = jest.fn();
		await openHalfWay({ onClose });
		await advance(SETTLED);
		await act(async () => {
			ref.current?.close();
		});
		await advance(MID_ANIMATION);
		await grow(480);
		await advance(SETTLED);
		expect(onClose).toHaveBeenCalledTimes(1);
		expect(screen.queryByText("Body")).not.toBeOnTheScreen();
	});
});
