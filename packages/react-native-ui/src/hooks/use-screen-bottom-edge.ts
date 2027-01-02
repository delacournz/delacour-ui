import { useEffect, useRef, useState } from "react";
import { useReanimatedKeyboardAnimation } from "react-native-keyboard-controller";
import { type DerivedValue, useAnimatedReaction, useSharedValue } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { scheduleOnRN, scheduleOnUI } from "react-native-worklets";
import { resolveBottomEdge } from "../lib/bottom-inset";
import { useScreenBottomInset } from "./use-screen-bottom-inset";

/** How long the bottom edge must hold still before {@link useScreenBottomEdge} re-renders with it. */
const BOTTOM_EDGE_SETTLE_MS = 100;

export type ScreenBottomEdge = {
	/** For a spacer on the UI thread. Read-only; follows a hiding bar frame by frame. */
	edge: DerivedValue<number>;
	/** The same number as JS state, for a list prop that takes one. Settles after the bar stops moving. */
	offset: number;
};

/**
 * The bottom edge a keyboard-lifted list clears, held still while the keyboard
 * is up: the safe area, or the nearest `ScreenBottomInsetProvider`'s bar when
 * that is taller.
 *
 * A chat list is lifted by `keyboardHeight - offset`, on top of a spacer that
 * already holds `offset`. The two only cancel out when they are the same number,
 * and the lift is fixed when the keyboard starts to open. So a bar that hides
 * BECAUSE the keyboard opened must not shrink the spacer: the newest message
 * would drop behind the composer by the bar's height. Behind an open keyboard
 * the bar's height changes nothing on screen, and the edge catches up once the
 * keyboard has closed.
 *
 * A keyboard that opens while the bar is still moving puts `edge` back to
 * `offset`, the number the list was lifted by, for the same reason.
 *
 * Hiding the bar costs one re-render through `offset` rather than one per frame.
 * Needs no `Screen` above it.
 */
export function useScreenBottomEdge(): ScreenBottomEdge {
	const { bottom } = useSafeAreaInsets();
	const bottomInset = useScreenBottomInset();
	const keyboard = useReanimatedKeyboardAnimation();
	const [offset, setOffset] = useState(() =>
		resolveBottomEdge({ bottomInset: bottomInset.value, safeAreaBottom: bottom })
	);
	const edge = useSharedValue(offset);
	const settled = useSharedValue(offset);
	const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

	// On the UI thread, where the keyboard's state is current: a timer that ends after the keyboard
	// started to open must not move the offset the list is being lifted by.
	const commit = () => {
		"worklet";
		if (keyboard.progress.value !== 0) return;
		settled.value = edge.value;
		scheduleOnRN(setOffset, edge.value);
	};

	const settle = () => {
		if (timer.current) clearTimeout(timer.current);
		timer.current = setTimeout(() => scheduleOnUI(commit), BOTTOM_EDGE_SETTLE_MS);
	};

	useEffect(() => {
		return () => {
			if (timer.current) clearTimeout(timer.current);
		};
	}, []);

	useAnimatedReaction(
		() => ({
			isClosed: keyboard.progress.value === 0,
			next: resolveBottomEdge({ bottomInset: bottomInset.value, safeAreaBottom: bottom }),
		}),
		({ isClosed, next }) => {
			if (!isClosed) {
				if (edge.value !== settled.value) edge.value = settled.value;
				return;
			}
			if (next === edge.value && next === settled.value) return;
			edge.value = next;
			scheduleOnRN(settle);
		}
	);

	return { edge, offset };
}
