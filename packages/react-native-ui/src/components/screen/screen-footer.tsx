import { type ReactElement, useCallback, useEffect, useRef, useState } from "react";
import { type LayoutChangeEvent, View } from "react-native";
import { useKeyboardState, useReanimatedKeyboardAnimation } from "react-native-keyboard-controller";
import Animated, { useAnimatedStyle } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useKeyboardAnimationGuard } from "../../hooks/use-keyboard-state-sync";
import { useScreenBottomInset } from "../../hooks/use-screen-bottom-inset";
import { resolveBottomEdge } from "../../lib/bottom-inset";
import { useScreenDebug, useScreenPart } from "./screen.context";
import type { ScreenPlacementProps } from "./screen.types";
import {
	resolveFooterLift,
	resolveFooterPointerEvents,
	SCREEN_FLOATING_BOTTOM_GAP,
	SCREEN_FOOTER_PADDING,
	screenVariants,
} from "./screen.variants";
import { SCREEN_DEBUG_COLORS } from "./screen-debug";
import { ScreenFooterBackground } from "./screen-footer-background";
import { ScreenFooterTouchBand } from "./screen-footer-touch-band";

export type ScreenFooterProps = ScreenPlacementProps & {
	/**
	 * Ride the keyboard, so the footer stays directly above it. Off by default —
	 * a footer holding a submit button wants to stay put, while one holding a
	 * composer does not.
	 */
	sticky?: boolean;
	/**
	 * Fade the top hairline out as the content runs out, instead of drawing it at
	 * rest.
	 *
	 * The mirror of `Screen.Navbar`'s `fadeBorderOnScroll`, and off by default
	 * for the same reason: the line separates chrome from content, and content
	 * sitting right against the footer wants it from the first frame. Turn it on
	 * for a footer that should read as joined to the content once there is
	 * nothing left to scroll to.
	 *
	 * Only applies to a `static` footer — an overlay one draws no hairline.
	 *
	 * @default false
	 */
	fadeBorderOnScroll?: boolean;
	/**
	 * Whether the enclosing screen is the focused one. Defaults to `true`.
	 *
	 * A sticky footer on a backgrounded screen would otherwise follow a keyboard
	 * opened on the screen in front of it. This library takes no navigation
	 * dependency, so an app that has one passes its own signal — expo-router and
	 * React Navigation both expose `useIsFocused()`.
	 */
	isFocused?: boolean;
	/**
	 * Lift a sticky footer this many points further while the keyboard is open,
	 * so it sits on a bar that rides the keyboard — a form's previous / next /
	 * done toolbar — instead of hiding under it. A keyboard-aware scroll area
	 * clears the same extra distance, through the screen context.
	 *
	 * The distance from the keyboard's top edge to the bar's top edge: the bar's
	 * height plus any gap it floats at. Build it from the bar's own constants,
	 * never a literal. Only applies to a `sticky` footer.
	 *
	 * @default 0
	 */
	keyboardOffset?: number;
	/**
	 * Height of a full-width strip that takes touches instead of letting them
	 * through, for a footer that wants a larger grab area than it paints — a
	 * composer where a near miss should not press the message beside it.
	 *
	 * Measured up from the bottom edge of the footer's content, so the content's
	 * own height covers exactly the rows level with it. Everything under the
	 * content is part of the band, and it stops at the footer's top edge. Only
	 * applies to an `overlay` footer; a `static` one takes every touch already.
	 *
	 * @default 0
	 */
	touchBandHeight?: number;
	/**
	 * Classes for the box around the children, inside the footer's gutter — to
	 * cap its width on a tablet: `w-full max-w-lg self-center`.
	 *
	 * Its height is what a scrollable reserves, so add padding here rather than a
	 * vertical margin, which is not measured.
	 */
	contentClassName?: string;
};

/**
 * A pinned region at the bottom of a screen, optionally riding the keyboard.
 *
 * Measures its CONTENT height — excluding its own padding and the band under
 * it — into the screen context, so a scrollable can reserve exactly what the
 * footer covers. `footerOccupancy` in `screen.variants` adds the rest back; the
 * two must agree, which is why the padding is applied from the same constants
 * rather than as a class.
 *
 * The VERTICAL padding is a style rather than a class for that reason alone. A
 * class is unreadable from JS, so the reserve would have to restate the number
 * and the two could drift — the failure being a list whose last row hides under the
 * footer only on some devices.
 *
 * Four nested boxes, each with one job:
 * 1. the positioned outer view, which the caller's `className` reaches;
 * 2. the sticky view, which rides the keyboard and carries the footer's padding;
 * 3. the backing and its top hairline, filling the sticky view behind the rest;
 * 4. the measured content box, whose height reaches the screen context.
 *
 * The backing lives INSIDE the sticky view, not on the positioned outer one, so
 * it travels with the translation. A static footer lifted over the content by
 * the keyboard would otherwise let that content show straight through it — the
 * buttons legible only where they happened to overlap blank space.
 *
 * An `overlay` footer takes touches only where its children are: every box above
 * is `box-none`, so a row showing beside a narrow footer can be tapped or
 * dragged from. `touchBandHeight` keeps a strip that takes them.
 *
 * It sits above a bar floating over the screen (`useScreenBottomInset`), and
 * follows it on the UI thread: the bar takes the place of the safe-area band
 * under the content. The sticky view is this file's own rather than
 * `KeyboardStickyView` for that reason — its `offset` is a plain number, and
 * following a hiding bar through it would be a re-render per frame.
 *
 * @example
 * <Screen.Footer>
 *   <Button onPress={save}>Save</Button>
 * </Screen.Footer>
 *
 * @example
 * <Screen.Footer sticky>
 *   <MessageComposer />
 * </Screen.Footer>
 *
 * @example
 * <Screen.Footer keyboardOffset={TOOLBAR_OFFSET} sticky>
 *   <Button onPress={submit}>Submit</Button>
 * </Screen.Footer>
 */
export function ScreenFooter({
	placement = "overlay",
	sticky = false,
	fadeBorderOnScroll = false,
	isFocused = true,
	keyboardOffset = 0,
	touchBandHeight = 0,
	className,
	contentClassName,
	children,
	style,
	testID,
	...props
}: ScreenFooterProps): ReactElement {
	const { footer } = useScreenPart("Screen.Footer");
	const slots = screenVariants({ placement });
	const { bottom } = useSafeAreaInsets();
	const bottomInset = useScreenBottomInset();
	const keyboard = useReanimatedKeyboardAnimation();
	const keyboardState = useKeyboardState();
	const debug = useScreenDebug();
	const pointerEvents = resolveFooterPointerEvents(placement);
	// The shared keyboard values are a global with no per-screen reset, so a
	// footer can mount into a state left "open" by a keyboard that vanished
	// without a `keyboardWillHide` — and then float a keyboard-height off the
	// bottom of a screen with no keyboard on it. Repair on mount; a no-op
	// whenever an input is genuinely focused, which is what keeps the
	// `isKeyboardOpen` hand-off below working.
	useKeyboardAnimationGuard();

	// Sticking before the first measure would translate a zero-height box.
	const [hasMeasured, setHasMeasured] = useState(false);
	// A JS ref, never a SharedValue read in a memoized closure: React Compiler
	// hoists such loads into memo-cache comparisons that run during render,
	// which is a Reanimated strict-mode violation.
	const hasCapturedBaselineRef = useRef(false);

	// A screen navigated away from while its keyboard is still up has to keep
	// reacting, or its footer snaps down behind the outgoing transition.
	const isEnabled = sticky && hasMeasured && (isFocused || keyboardState.isVisible);

	// Shift by the bottom edge rather than animating the padding away: the band
	// under the content is meaningless once the keyboard covers it, and animating
	// padding leaves a visible gap between the two mid-transition.
	const stickyStyle = useAnimatedStyle(() => {
		if (!isEnabled) return { transform: [{ translateY: 0 }] };
		return {
			transform: [
				{
					translateY: resolveFooterLift({
						bottomEdge: resolveBottomEdge({ bottomInset: bottomInset.value, safeAreaBottom: bottom }),
						keyboardHeight: keyboard.height.value,
						keyboardOffset,
						keyboardProgress: keyboard.progress.value,
					}),
				},
			],
		};
	});

	const bottomEdgeStyle = useAnimatedStyle(() => ({
		paddingBottom: resolveBottomEdge({ bottomInset: bottomInset.value, safeAreaBottom: bottom }),
	}));

	const handleContentLayout = useCallback(
		(event: LayoutChangeEvent) => {
			const { height } = event.nativeEvent.layout;
			setHasMeasured(true);
			footer.height.value = height;
			if (!hasCapturedBaselineRef.current) {
				hasCapturedBaselineRef.current = true;
				footer.initialHeight.value = height;
			}
		},
		[footer]
	);

	useEffect(() => {
		footer.placement.value = placement;
	}, [placement, footer.placement]);

	// Published so a keyboard-aware scrollable clears the bar under the footer
	// too, and cleared on unmount so a screen without the bar stops clearing it.
	// A footer that is not sticky never lifts, so it publishes 0: otherwise the
	// scrollable would scroll the focused field past a gap that is not there.
	useEffect(() => {
		footer.keyboardOffset.value = sticky ? keyboardOffset : 0;
		return () => {
			footer.keyboardOffset.value = 0;
		};
	}, [sticky, keyboardOffset, footer.keyboardOffset]);

	useEffect(() => {
		return () => {
			footer.height.value = 0;
			footer.initialHeight.value = 0;
			hasCapturedBaselineRef.current = false;
		};
	}, [footer.height, footer.initialHeight]);

	return (
		<View
			className={slots.footer({ className })}
			pointerEvents={pointerEvents}
			style={style}
			testID={testID}
			{...props}
		>
			<Animated.View
				pointerEvents={pointerEvents}
				style={[{ paddingBottom: SCREEN_FLOATING_BOTTOM_GAP, paddingTop: SCREEN_FOOTER_PADDING }, stickyStyle]}
				testID={testID ? `${testID}-sticky` : undefined}
			>
				<ScreenFooterBackground fadeOnScroll={fadeBorderOnScroll} placement={placement} />
				{placement === "overlay" && touchBandHeight > 0 ? (
					<ScreenFooterTouchBand height={touchBandHeight} testID={testID ? `${testID}-touch-band` : undefined} />
				) : null}
				<Animated.View
					pointerEvents={pointerEvents}
					style={[bottomEdgeStyle, debug ? { backgroundColor: SCREEN_DEBUG_COLORS.footerSafeArea } : null]}
					testID={testID ? `${testID}-bottom-edge` : undefined}
				>
					<View
						className={slots.footerContent({ className: contentClassName })}
						onLayout={handleContentLayout}
						pointerEvents={pointerEvents}
						style={debug ? { backgroundColor: SCREEN_DEBUG_COLORS.footerContent } : undefined}
					>
						{children}
					</View>
				</Animated.View>
			</Animated.View>
		</View>
	);
}
ScreenFooter.displayName = "DelacourUI.Screen.Footer";
