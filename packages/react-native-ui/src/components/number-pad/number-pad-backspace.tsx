import { type ReactElement, type ReactNode, useCallback, useEffect, useMemo } from "react";
import type { AccessibilityActionEvent } from "react-native";
import { GestureDetector, useLongPressGesture } from "react-native-gesture-handler";
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { scheduleOnRN, scheduleOnUI } from "react-native-worklets";
import { IconArrowLeftX } from "../../icons/central";
import { Icon, IconDefaultsProvider } from "../icon";
import { playHaptic } from "../pressable";
import { useNumberPadPart, useNumberPadValue } from "./number-pad.context";
import { resolveBackspaceTick } from "./number-pad.editing";
import {
	NUMBER_PAD_FOREGROUND_TOKEN,
	NUMBER_PAD_RETENTION_DISTANCE,
	type NumberPadVariant,
	numberPadVariants,
} from "./number-pad.variants";
import { useKeyRepeat } from "./use-key-repeat";

export type NumberPadBackspaceProps = {
	/** Default `ghost`, so the one key that takes away does not read as a digit. */
	variant?: NumberPadVariant;
	isDisabled?: boolean;
	/** Read by a screen reader. Defaults to the `backspace` label ("Delete"). */
	accessibilityLabel?: string;
	className?: string;
	/** Replaces the glyph. An `Icon` inherits the key's size and colour. */
	children?: ReactNode;
	testID?: string;
};

const PRESS_FADE = { duration: 90 } as const;

/** Opacity at full press. */
const PRESSED_OPACITY = 0.5;

/** Opacity with nothing to delete, or on a disabled pad. */
const DISABLED_OPACITY = 0.5;

/**
 * Deletes the last character on press, repeats while held, then clears.
 *
 * Not built on `Pressable`, for the reason a `NumberInput` stepper is not: a tap
 * reports neither a press-in nor a long hold. A `LongPress` with no minimum
 * duration activates on touch-down and finalises on release, which is exactly
 * what a repeat needs. It keeps the press through the same roll-off as a key.
 *
 * With nothing to delete it is disabled rather than hidden, so the grid never
 * moves and a screen reader still finds it in its place.
 */
export function NumberPadBackspace({
	variant = "ghost",
	isDisabled: isDisabledProp = false,
	accessibilityLabel,
	className,
	children,
	testID: testIDProp,
}: NumberPadBackspaceProps): ReactElement {
	const pad = useNumberPadPart("NumberPad.Backspace");
	const { value } = useNumberPadValue();
	const testID = testIDProp ?? (pad.testID ? `${pad.testID}-backspace` : undefined);
	const { clear, deleteLast, haptic, hasValue, labels, shape, size } = pad;
	const isDisabled = pad.isDisabled || isDisabledProp || value === "";

	const tick = useCallback(
		(count: number): "continue" | "stop" => {
			if (!hasValue()) return "stop";
			const action = resolveBackspaceTick(count);
			if (action === "clear") clear();
			else deleteLast();
			// The press and the clear are felt; eleven taps a second in between are noise.
			if (haptic !== false && (count === 0 || action === "clear")) scheduleOnUI(playHaptic, haptic);
			return action === "clear" || !hasValue() ? "stop" : "continue";
		},
		[clear, deleteLast, haptic, hasValue]
	);
	const { start, stop } = useKeyRepeat(tick);

	useEffect(() => {
		if (isDisabled) stop();
	}, [isDisabled, stop]);

	const pressed = useSharedValue(0);
	const gesture = useLongPressGesture({
		testID: testID ? `${testID}-press` : undefined,
		enabled: !isDisabled,
		minDuration: 0,
		maxDistance: NUMBER_PAD_RETENTION_DISTANCE,
		shouldCancelWhenOutside: false,
		onActivate: () => {
			"worklet";
			pressed.value = withTiming(1, PRESS_FADE);
			scheduleOnRN(start);
		},
		onFinalize: () => {
			"worklet";
			pressed.value = withTiming(0, PRESS_FADE);
			scheduleOnRN(stop);
		},
	});

	// The style owns the view's opacity, so the disabled fade is multiplied in here
	// rather than left to a class the animated value would overwrite.
	const restOpacity = isDisabled ? DISABLED_OPACITY : 1;
	const pressStyle = useAnimatedStyle(() => ({
		opacity: restOpacity * (1 - pressed.value * (1 - PRESSED_OPACITY)),
	}));

	const handleAccessibilityAction = useCallback(
		(event: AccessibilityActionEvent) => {
			if (isDisabled) return;
			if (event.nativeEvent.actionName === "activate") deleteLast();
			if (event.nativeEvent.actionName === "clear") clear();
		},
		[clear, deleteLast, isDisabled]
	);

	const slots = numberPadVariants({ material: pad.material, shape, size, variant });
	const iconClass = slots.icon();
	const iconDefaults = useMemo(
		() => ({ className: iconClass, color: NUMBER_PAD_FOREGROUND_TOKEN[variant] }),
		[iconClass, variant]
	);

	// `activate` is what a screen reader's double-tap calls. Declaring it means the
	// double-tap deletes one through this handler, not a synthesised touch the hold
	// would read as a press-in with no press-out.
	return (
		<GestureDetector gesture={gesture}>
			<Animated.View
				accessibilityActions={[{ name: "activate" }, { label: labels.clear, name: "clear" }]}
				accessibilityLabel={accessibilityLabel ?? labels.backspace}
				accessibilityRole="button"
				accessibilityState={{ disabled: isDisabled }}
				accessible
				className={slots.key({ className })}
				onAccessibilityAction={handleAccessibilityAction}
				style={pressStyle}
				testID={testID}
			>
				<IconDefaultsProvider value={iconDefaults}>{children ?? <Icon icon={IconArrowLeftX} />}</IconDefaultsProvider>
			</Animated.View>
		</GestureDetector>
	);
}
NumberPadBackspace.displayName = "DelacourUI.NumberPad.Backspace";
