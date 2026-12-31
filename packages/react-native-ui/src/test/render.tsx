import { act, type RenderOptions, render, type screen } from "@testing-library/react-native";
import type { ReactElement, ReactNode } from "react";
import { processColor, StyleSheet } from "react-native";
import { State } from "react-native-gesture-handler";
import { fireGestureHandler, getByGestureTestId } from "react-native-gesture-handler/jest-utils";
import { DelacourProvider } from "../components/provider";

/** The provider stack every component expects above it: gesture root, safe area, keyboard. */
function TestProviders({ children }: { children: ReactNode }): ReactElement {
	return <DelacourProvider>{children}</DelacourProvider>;
}

/**
 * `render` inside `DelacourProvider`. A `wrapper` passed in sits inside the
 * provider, so a test adds an `OverlayProvider` or a `DirectionProvider` on top.
 */
export function renderWithProviders(ui: ReactElement, options: RenderOptions = {}) {
	const { wrapper: Inner, ...rest } = options;
	const Wrapper = ({ children }: { children: ReactNode }): ReactElement => (
		<TestProviders>{Inner ? <Inner>{children}</Inner> : children}</TestProviders>
	);
	return render(ui, { ...rest, wrapper: Wrapper });
}

/**
 * Taps a `Pressable` the way a finger does: its tap gesture, `${testID}-press`, run through
 * `fireGestureHandler`. Use it for a touch-only press — a row or a box that is `accessible={false}`
 * and so has no accessibility activation to fire — where `fireEvent.press` cannot help: Gesture
 * Handler 3's detector declines the responder, and Testing Library drops the press.
 */
export async function pressGesture(testID: string): Promise<void> {
	await act(async () => {
		fireGestureHandler(getByGestureTestId(`${testID}-press`), [
			{ state: State.BEGAN },
			{ state: State.ACTIVE },
			{ state: State.END },
		]);
	});
}

type Node = ReturnType<typeof screen.getByTestId>;

/**
 * Whether a scrim holds a view that stops a touch on Android whatever colour the scrim is.
 *
 * Gesture Handler searches the views under a touch by itself there, and a view with no handler stops the search
 * only when it has a background drawable. React Native makes none for `transparent`, which is exactly `0`, and
 * flattens a view that draws nothing unless `collapsable` is false. The search itself needs a
 * device.
 */
export function blocksTouches(scrim: Node): boolean {
	const blockers = scrim.queryAll((node) => {
		const { backgroundColor, bottom, left, position, right, top } = StyleSheet.flatten(node.props.style) ?? {};
		const isFull = position === "absolute" && [top, right, bottom, left].every((edge) => edge === 0);
		const hasDrawable = backgroundColor !== undefined && processColor(backgroundColor) !== 0;
		return isFull && hasDrawable && node.props.collapsable === false && node.props.pointerEvents === undefined;
	});
	return blockers.length > 0;
}

export * from "@testing-library/react-native";
