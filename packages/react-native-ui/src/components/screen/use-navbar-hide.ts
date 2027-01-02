import { useEffect } from "react";
import {
	cancelAnimation,
	type DerivedValue,
	ReduceMotion,
	type SharedValue,
	useAnimatedReaction,
	useDerivedValue,
	useSharedValue,
	withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useCalmMotion } from "../../hooks/use-calm-motion";
import { useScreenReaderEnabled } from "../../hooks/use-looping-motion";
import { useScreenPart } from "./screen.context";
import type { ScreenPlacement } from "./screen.variants";
import { NAVBAR_HIDE_REST, type NavbarHideInput, type NavbarHideState, stepNavbarHide } from "./screen-navbar-hide";

/** How long the bar takes to leave or return, in ms. */
const NAVBAR_HIDE_MS = 200;

/** How much of the slide the row fades over: gone before it would cross the status bar's clock. */
const NAVBAR_SLIDE_FADE = 0.4;

/** The fade that stands in for the slide under calm motion, in ms. */
const NAVBAR_CALM_FADE_MS = 120;

export type NavbarHide = {
	/** How far the bar has slid up, in points. */
	offset: SharedValue<number>;
	/** The row's opacity. Calm motion keeps this fade when it drops the slide. */
	opacity: DerivedValue<number>;
};

/**
 * Drives a `hideOnScroll` navbar from the screen's own scroll values, and
 * publishes how far it has slid as `navbar.offset` for anything drawn against
 * the bar's edge.
 *
 * Runs on the UI thread and reads what every Screen body already publishes, so
 * no scrollable has to know the bar can hide.
 *
 * **The bar stays while a screen reader is on**, and returns if one is turned on
 * while it is away: a control that leaves when the page moves cannot be found
 * again by swiping. **Under calm motion nothing slides**: the bar fades out and
 * is then gone, and returns in place with a fade.
 */
export function useNavbarHide({
	hideOnScroll,
	placement,
}: {
	hideOnScroll: boolean;
	placement: ScreenPlacement;
}): NavbarHide {
	const { bodyId, contentHeight, layoutHeight, navbar, scrollY } = useScreenPart("Screen.Navbar");
	const { top } = useSafeAreaInsets();
	const isCalm = useCalmMotion();
	const isScreenReader = useScreenReaderEnabled();
	const isEnabled = hideOnScroll && placement === "overlay" && !isScreenReader;

	const state = useSharedValue<NavbarHideState>(NAVBAR_HIDE_REST);
	const progress = useSharedValue(0);
	const { height, offset } = navbar;

	useAnimatedReaction(
		(): NavbarHideInput => ({
			bodyId: bodyId.value,
			contentHeight: contentHeight.value,
			isEnabled,
			layoutHeight: layoutHeight.value,
			reach: Math.max(0, height.value - top),
			scrollY: scrollY.value,
		}),
		(input) => {
			const wasHidden = state.value.isHidden;
			const next = stepNavbarHide(state.value, input);
			state.value = next;
			if (next.isHidden === wasHidden) return;
			progress.value = withTiming(next.isHidden ? 1 : 0, {
				duration: isCalm ? NAVBAR_CALM_FADE_MS : NAVBAR_HIDE_MS,
				reduceMotion: ReduceMotion.Never,
			});
		},
		[isCalm, isEnabled, top]
	);

	useAnimatedReaction(
		() => {
			const reach = Math.max(0, height.value - top);
			if (isCalm) return progress.value >= 1 ? reach : 0;
			return progress.value * reach;
		},
		(next) => {
			offset.value = next;
		},
		[isCalm, top]
	);

	useEffect(
		() => () => {
			cancelAnimation(progress);
			offset.value = 0;
		},
		[offset, progress]
	);

	const opacity = useDerivedValue(() => Math.max(0, 1 - progress.value / (isCalm ? 1 : NAVBAR_SLIDE_FADE)), [isCalm]);

	return { offset, opacity };
}
