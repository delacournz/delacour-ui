import { type ComponentProps, type ReactElement, useCallback } from "react";
import type { AccessibilityActionEvent, LayoutChangeEvent, ViewProps } from "react-native";
import Animated, { useAnimatedStyle, useDerivedValue, withSpring } from "react-native-reanimated";
import { useFieldContext } from "../field/field.context";
import { useFieldControlAccessibility } from "../field/field-control";
import { wireActivation } from "../pressable/wire-activation";
import { useSliderPart } from "./slider.context";
import {
	formatSliderValue,
	progressOf,
	resolveThumbAccessibilityLabel,
	SLIDER_THUMB_ANIMATION,
	SLIDER_THUMB_SPRING,
	sliderVariants,
} from "./slider.variants";

/** What one press of an assistive increment moves the value by, when `step` is continuous. */
const CONTINUOUS_ACCESSIBILITY_STEPS = 10;

export type SliderThumbProps = Omit<ViewProps, "children" | "style"> & {
	/** Which value this thumb drives. `0` unless the slider holds a range. */
	index?: number;
	/**
	 * The name a screen reader reads before the value.
	 *
	 * Defaults to the enclosing `Field.Label`'s text — "Volume", or for a range
	 * "Price range, minimum" and "Price range, maximum". Set it to name one thumb
	 * yourself; it wins outright. A slider with no `Field` and no label here reads
	 * only its value.
	 */
	accessibilityLabel?: string;
	className?: string;
	/**
	 * Passed to the knob inside the capsule.
	 *
	 * A prop rather than a `classNames` map, which is the shape `Radio.Indicator`
	 * already uses for its dot: one escape hatch, named after the thing it reaches,
	 * and it carries every `View` prop rather than only a class.
	 */
	knobProps?: Omit<ComponentProps<typeof Animated.View>, "children" | "className" | "style"> & { className?: string };
};

/**
 * The grab handle.
 *
 * **It holds no gesture of its own**, which is the design rather than an
 * omission. One `usePanGesture` on the track drives every thumb: a press 40pt
 * along an empty groove should still lift the thumb it is about to move, and a
 * per-thumb gesture could not know that. It would also nest a descendant handler
 * inside the track's, leaving two recognisers to negotiate for one drag.
 *
 * **One animated style, one node.** The position and the grabbed scale are two
 * entries in a single `transform`, because two `useAnimatedStyle` calls on one
 * view fight for the same prop and the later one silently wins — the rule
 * `Radio.Indicator` states, and the reason `Pressable` cannot be the thing that
 * moves here.
 *
 * The scale is a `useDerivedValue` rather than a branch inside the position
 * style: it depends only on which thumb is being dragged, so deriving it
 * separately means the spring is evaluated when the grab changes rather than on
 * every frame of the drag.
 *
 * **It is invisible until the track has been measured.** Both layouts arrive a
 * commit or two after mount, and a thumb drawn before then sits at a garbage
 * offset for a frame — which reads as a flicker on every mount.
 *
 * **The accessibility surface lives here**, and it is the whole of the control
 * for anyone not using a finger. `adjustable` plus a value is what VoiceOver and
 * TalkBack read; the increment and decrement actions are what their swipe
 * gestures call. Without them a slider with no gesture on its thumb would have no
 * assistive path to its value at all.
 *
 * **The name comes from the `Field.Label` a row away.** The thumb is a capsule
 * with no text, so a value alone — "40" — says nothing about what it is a value
 * *of*. React Native has no `<label for>`, so the field's context carries the
 * label's text down and `resolveThumbAccessibilityLabel` turns it into a name:
 * the label itself for a lone thumb, the label plus the end it holds for a
 * range. An `accessibilityLabel` written here wins over all of it.
 *
 * **Every thumb is its own focus stop, so every thumb carries the name and the
 * hint** — "Price range, minimum, required" and the field's "Invalid: …" error
 * and description. `useFieldControlAccessibility` runs once per thumb; its label
 * claim is a counter, so the `Field.Label` stays hidden until the last thumb
 * unmounts. The required word goes after the end it names, not before it.
 */
export function SliderThumb({
	index = 0,
	accessibilityHint,
	accessibilityLabel,
	className,
	knobProps,
	onLayout,
	...props
}: SliderThumbProps): ReactElement {
	const {
		positions,
		trackSize,
		thumbSize,
		activeIndex,
		values,
		minValue,
		maxValue,
		step,
		formatOptions,
		orientation,
		color,
		size,
		isInvalid,
		isDisabled,
		labels,
		updateValue,
	} = useSliderPart("Slider.Thumb");
	const field = useFieldContext();
	const isVertical = orientation === "vertical";
	const slots = sliderVariants({ color, isDisabled, isInvalid, orientation, size });

	const handleLayout = useCallback(
		(event: LayoutChangeEvent) => {
			// Every thumb writes the same number — they are one size — so the last
			// one to lay out wins with the value all of them hold.
			thumbSize.value = isVertical ? event.nativeEvent.layout.height : event.nativeEvent.layout.width;
			onLayout?.(event);
		},
		[isVertical, onLayout, thumbSize]
	);

	// The capsule carries the position and the knob carries the squeeze, on two
	// different nodes. Two animated styles on *one* node fight for the same prop
	// and the later one silently wins — the rule `Radio.Indicator` states — and
	// scaling the capsule would push it past the track it sits flush inside.
	const thumbStyle = useAnimatedStyle(() => {
		const measured = trackSize.value;
		const travel = measured - thumbSize.value;
		const progress = progressOf(positions.value[index] ?? minValue, minValue, maxValue);
		const offset = travel <= 0 ? 0 : progress * travel;

		return {
			opacity: measured > 0 ? 1 : 0,
			// A vertical slider counts up from the bottom, so the handle is anchored
			// there and travels the other way. This sign and `valueFromOffset`'s
			// inversion are the only two places the axis turns around.
			transform: isVertical ? [{ translateY: -offset }] : [{ translateX: offset }],
		};
	});

	// Derived rather than branched inside the style above: it depends only on which
	// thumb is being dragged, so the spring is evaluated when the grab changes
	// rather than on every frame of the drag.
	const scale = useDerivedValue(() =>
		withSpring(
			activeIndex.value === index ? SLIDER_THUMB_ANIMATION.grabbedScale : SLIDER_THUMB_ANIMATION.restScale,
			SLIDER_THUMB_SPRING
		)
	);
	const knobStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

	const value = values[index] ?? minValue;
	const explicitLabel = accessibilityLabel?.trim() || undefined;
	const fieldAccessibility = useFieldControlAccessibility({
		accessibilityHint,
		accessibilityLabel: explicitLabel,
		isInvalid,
	});
	const label = resolveThumbAccessibilityLabel({
		count: values.length,
		index,
		isRequired: fieldAccessibility.isRequired,
		label: field?.label,
		labels,
		override: explicitLabel,
	});
	const nudge = step > 0 ? step : (maxValue - minValue) / CONTINUOUS_ACCESSIBILITY_STEPS;

	const handleAccessibilityAction = useCallback(
		(event: AccessibilityActionEvent) => {
			if (isDisabled) return;
			const direction = event.nativeEvent.actionName === "increment" ? 1 : -1;
			updateValue(index, value + direction * nudge);
		},
		[index, isDisabled, nudge, updateValue, value]
	);

	return (
		<Animated.View
			accessibilityHint={fieldAccessibility.accessibilityHint}
			accessibilityLabel={label}
			accessibilityLabelledBy={label === undefined ? fieldAccessibility.accessibilityLabelledBy : undefined}
			accessibilityRole="adjustable"
			accessibilityState={{ disabled: isDisabled }}
			accessibilityValue={{
				max: maxValue,
				min: minValue,
				now: value,
				text: formatSliderValue([value], formatOptions),
			}}
			accessible
			className={slots.thumb({ className })}
			{...wireActivation({
				actions: ACCESSIBILITY_ACTIONS,
				isWired: !isDisabled,
				onAction: handleAccessibilityAction,
			})}
			onLayout={handleLayout}
			style={thumbStyle}
			{...props}
		>
			<Animated.View {...knobProps} className={slots.knob({ className: knobProps?.className })} style={knobStyle} />
		</Animated.View>
	);
}
SliderThumb.displayName = "DelacourUI.Slider.Thumb";

/**
 * The two actions an assistive swipe on an `adjustable` maps to.
 *
 * Module scope on purpose: a fresh array each render is a new prop every commit,
 * and React Native sends the whole accessibility config across on any change.
 */
const ACCESSIBILITY_ACTIONS = [{ name: "increment" }, { name: "decrement" }] as const;
