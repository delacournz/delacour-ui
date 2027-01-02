import {
	Children,
	type ComponentRef,
	type ComponentType,
	createElement,
	isValidElement,
	type ReactElement,
	type ReactNode,
	type Ref,
	useMemo,
} from "react";
import { type AccessibilityActionEvent, type AccessibilityState, Platform, type ViewProps } from "react-native";
import {
	GestureDetector,
	useLongPressGesture,
	useSimultaneousGestures,
	useTapGesture,
} from "react-native-gesture-handler";
import { Presets } from "react-native-pulsar";
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { useResolveClassNames } from "uniwind";
import { composeRefs } from "../../lib/compose-refs";
import { mergeProps } from "../../lib/merge-props";
import {
	dispatchPressableAccessibilityAction,
	invokePressableHandler,
	isPressableInteractive,
	normalizeHitSlop,
	type PressableFeedback,
	type PressFirePoint,
	type PressRetention,
	resolvePressableAccessibilityState,
	resolvePressableActivation,
	resolvePressedState,
	resolvePressTracking,
	resolveRestOpacity,
} from "./pressable.variants";

const PRESS_SPRING = { damping: 18, mass: 0.4, stiffness: 320 } as const;

/**
 * Animated counterpart of each component type seen by `asChild`.
 *
 * `Animated.createAnimatedComponent` must be called once per type, never per
 * render — a fresh wrapper each render remounts the subtree.
 */
const animatedTypeCache = new WeakMap<object, ComponentType<Record<string, unknown>>>();

function resolveAnimatedType(type: unknown): ComponentType<Record<string, unknown>> {
	if (typeof type !== "function" && typeof type !== "object") {
		throw new Error("Pressable asChild expects a component element, not an intrinsic or text node.");
	}

	const key = type as object;
	const cached = animatedTypeCache.get(key);
	if (cached) return cached;

	const created = Animated.createAnimatedComponent(type as ComponentType<Record<string, unknown>>) as ComponentType<
		Record<string, unknown>
	>;
	animatedTypeCache.set(key, created);
	return created;
}

export type HapticFeedback = "selection" | "light" | "medium" | "heavy" | "success" | "warning" | "error";

/**
 * Fires a haptic preset from the UI thread.
 *
 * Every branch is a worklet, so this runs inside the gesture callback itself —
 * the tap and the haptic land in the same frame rather than waiting on a round
 * trip to the JS thread.
 *
 * Exported because it is the library's *only* haptic vocabulary, and a second
 * component with a gesture of its own — `Slider`, whose pan ticks as the value
 * crosses a step — must reach this switch rather than fork one. It is safe to
 * import across a component folder: nothing in `pressable/` imports a component
 * that could import it back, so there is no cycle for Metro to serve half of.
 */
export function playHaptic(feedback: HapticFeedback): void {
	"worklet";
	switch (feedback) {
		case "selection":
			Presets.System.selection();
			return;
		case "light":
			Presets.System.impactLight();
			return;
		case "medium":
			Presets.System.impactMedium();
			return;
		case "heavy":
			Presets.System.impactHeavy();
			return;
		case "success":
			Presets.System.notificationSuccess();
			return;
		case "warning":
			Presets.System.notificationWarning();
			return;
		case "error":
			Presets.System.notificationError();
			return;
		default:
			return;
	}
}

export type PressableProps = Omit<ViewProps, "style"> & {
	children?: ReactNode;
	className?: string;
	disabled?: boolean;
	/**
	 * Work is in flight: presses are blocked and a screen reader announces the
	 * element as busy, but not as disabled. Use this over `disabled` for a
	 * temporary state the component clears itself, so assistive tech reports a
	 * control that is momentarily unavailable rather than one that is inert.
	 */
	busy?: boolean;
	onPress?: () => void;
	onLongPress?: () => void;
	/**
	 * What happens when the finger leaves the element while it is down. `cancel`,
	 * the default, drops the press, which is how someone backs out of a button.
	 * `retain` keeps it, for a small key a fast thumb rolls off — a keypad, a
	 * stepper. A retained press also has no half-second limit unless there is an
	 * `onLongPress` to take over.
	 */
	pressRetention?: PressRetention;
	/**
	 * How far a retained press may travel from where the finger landed, in points.
	 * Past it the press is dropped. Unbounded by default; ignored under `cancel`.
	 */
	pressRetentionDistance?: number;
	/**
	 * Which end of the touch `onPress` fires on: `release`, the default, or
	 * `pressIn`, the moment the finger lands. `pressIn` cannot be backed out of and
	 * fires at the start of a scroll, so keep it for keys outside a scrollable.
	 * With an `onLongPress`, a hold runs both: `onPress` as the finger lands, then
	 * `onLongPress`.
	 */
	fireOn?: PressFirePoint;
	/** Haptic played on press-in. Off by default. */
	haptic?: false | HapticFeedback;
	/**
	 * How the press moves the element: `scale`, `fade`, `scale-fade` or `none`.
	 * `pressedScale` / `pressedOpacity` still win on the axis they name.
	 */
	feedback?: PressableFeedback;
	/** Scale at full press. 1 disables the scale. Overrides `feedback`. */
	pressedScale?: number;
	/** Opacity at full press. 1 disables the fade. Overrides `feedback`. */
	pressedOpacity?: number;
	/** Render into the single child element instead of emitting a View. */
	asChild?: boolean;
	ref?: Ref<ComponentRef<typeof Animated.View>>;
};

/**
 * The interaction primitive every pressable component in this library builds on.
 *
 * Press feedback runs entirely on the UI thread: a Gesture Handler tap drives a
 * shared value, a spring maps it to scale and opacity, and the haptic fires in
 * the same worklet. Only `onPress` and `onLongPress` cross back to JS.
 *
 * How far each axis travels comes from `feedback`, the named vocabulary every
 * pressable in this library shares, or from `pressedScale` / `pressedOpacity`
 * for a value the named modes do not cover.
 *
 * Built on Gesture Handler 3's gesture hooks rather than a ready-made pressable
 * so the animation, the haptic and the gesture stay on one thread, and so
 * nothing depends on Gesture Handler's own `Pressable`.
 *
 * A gesture only ever sees touches, so a screen reader's activation is wired
 * to `onPress` separately — `onAccessibilityTap` on iOS, an `activate` action on
 * Android — and TalkBack's long press to `onLongPress` through a `longpress`
 * action, all behind the same `disabled` / `busy` guard. See
 * `resolvePressableActivation` and `dispatchPressableAccessibilityAction`.
 */
export function Pressable({
	children,
	className,
	disabled = false,
	busy = false,
	onPress,
	onLongPress,
	pressRetention = "cancel",
	pressRetentionDistance,
	fireOn = "release",
	haptic = false,
	feedback,
	pressedScale,
	pressedOpacity,
	asChild = false,
	accessible,
	accessibilityState,
	accessibilityActions,
	onAccessibilityAction,
	onAccessibilityTap,
	hitSlop,
	ref,
	...props
}: PressableProps): ReactElement {
	const pressed = useSharedValue(0);
	// The slop goes to the view and to the gestures, and each platform reads a
	// different one: iOS hit-tests the view's `hitSlop`, Gesture Handler's
	// Android orchestrator only the gesture's. As primitives, so the gesture's
	// memo holds. See AGENTS.md.
	const slop = normalizeHitSlop(hitSlop);
	const slopTop = slop?.top ?? 0;
	const slopRight = slop?.right ?? 0;
	const slopBottom = slop?.bottom ?? 0;
	const slopLeft = slop?.left ?? 0;
	const hasSlop = slop !== undefined;
	const interactive = isPressableInteractive({ busy, disabled });
	// Destructured to primitives on purpose. Reanimated's plugin collects what
	// the worklet closes over, and a fresh object each render would rebuild the
	// animated style every render.
	const { opacity: targetOpacity, scale: targetScale } = resolvePressedState(feedback, pressedScale, pressedOpacity);
	// The animated style below owns `opacity` on the view, so a className's own
	// opacity — a disabled variant's `opacity-50` — is read here and multiplied
	// in rather than overwritten by the resting 1. See `resolveRestOpacity`.
	const restOpacity = resolveRestOpacity(useResolveClassNames(className ?? "").opacity);

	// Both hooks run every render — the rules of hooks allow no early return —
	// so a pressable with no `onLongPress` keeps the long press but disables it.
	// `onDeactivate` also fires when the tap is cancelled (the finger slid off,
	// or another gesture won), which is not a press.
	const gestureSlop = useMemo(
		() => (hasSlop ? { bottom: slopBottom, left: slopLeft, right: slopRight, top: slopTop } : undefined),
		[hasSlop, slopBottom, slopLeft, slopRight, slopTop]
	);
	// `${testID}-press` lets a render test fire the tap through Gesture Handler's
	// `fireGestureHandler`, the only way a test reaches a touch. Inert in production.
	const pressTestID = props.testID ? `${props.testID}-press` : undefined;
	// Destructured to primitives, as above, so an unchanged press keeps its gestures.
	const { cancelsOutside, longPressMaxDistance, tapMaxDistance, tapMaxDuration } = resolvePressTracking({
		distance: pressRetentionDistance,
		hasLongPress: onLongPress !== undefined,
		retention: pressRetention,
	});
	const firesOnPressIn = fireOn === "pressIn";
	const tap = useTapGesture({
		testID: pressTestID,
		enabled: interactive,
		shouldCancelWhenOutside: cancelsOutside,
		maxDistance: tapMaxDistance,
		maxDuration: tapMaxDuration,
		hitSlop: gestureSlop,
		onBegin: () => {
			"worklet";
			pressed.value = withSpring(1, PRESS_SPRING);
			if (haptic) playHaptic(haptic);
			if (firesOnPressIn && onPress) scheduleOnRN(onPress);
		},
		onDeactivate: (event) => {
			"worklet";
			if (!firesOnPressIn && !event.canceled && onPress) scheduleOnRN(onPress);
		},
		onFinalize: () => {
			"worklet";
			pressed.value = withSpring(0, PRESS_SPRING);
		},
	});

	const longPress = useLongPressGesture({
		testID: props.testID ? `${props.testID}-longpress` : undefined,
		enabled: interactive && onLongPress !== undefined,
		shouldCancelWhenOutside: cancelsOutside,
		maxDistance: longPressMaxDistance,
		hitSlop: gestureSlop,
		onActivate: () => {
			"worklet";
			if (onLongPress) scheduleOnRN(onLongPress);
		},
	});

	const gesture = useSimultaneousGestures(tap, longPress);

	const animatedStyle = useAnimatedStyle(() => ({
		opacity: restOpacity * (1 - pressed.value * (1 - targetOpacity)),
		transform: [{ scale: 1 - pressed.value * (1 - targetScale) }],
	}));

	// Built once and spread at both render sites: a caller-supplied
	// `accessibilityState` merges into it rather than being clobbered by the
	// `{...props}` spread that lands after it. A caller's `busy: true` survives
	// the prop's default — see `resolvePressableAccessibilityState`.
	const state: AccessibilityState = resolvePressableAccessibilityState({ accessibilityState, busy, disabled });

	// `accessible={false}` makes this layout that happens to take a touch — a
	// field's row, an input group's box — so it carries no role, state or
	// activation. Left with them, TalkBack stops on it as an unnamed button in
	// front of the control it wraps. See AGENTS.md.
	const isElement = accessible !== false;
	const activation = resolvePressableActivation({
		accessibilityActions,
		hasAccessibilityTap: onAccessibilityTap !== undefined,
		hasLongPress: onLongPress !== undefined,
		hasPress: onPress !== undefined,
		isAccessible: isElement,
		platform: Platform.OS,
	});
	// Built once and spread last at both render sites, after `{...props}`, so a
	// caller's actions and handlers are merged in here rather than replacing the
	// activation the pressable adds. `activate` and `longpress` are consumed only
	// when the pressable added them; every other action reaches the caller's
	// handler. Both paths share the gesture's `disabled` / `busy` guard.
	const accessibilityWiring = {
		accessibilityActions: activation.accessibilityActions,
		onAccessibilityAction: (event: AccessibilityActionEvent) => {
			const consumed = dispatchPressableAccessibilityAction({
				actionName: event.nativeEvent.actionName,
				activation,
				busy,
				disabled,
				onLongPress,
				onPress,
			});
			if (!consumed) onAccessibilityAction?.(event);
		},
		onAccessibilityTap: activation.wiresAccessibilityTap
			? () => {
					invokePressableHandler(onPress, { busy, disabled });
				}
			: onAccessibilityTap,
	};

	// `accessible` is what makes the view an accessibility element on iOS:
	// without it the role, state and label never reach VoiceOver — a composed
	// label on an icon-sized button included. It also merges the children into
	// one element, which is what a control should be.
	const exposure = isElement
		? { accessibilityRole: "button" as const, accessibilityState: state, accessible: true }
		: { accessible: false, importantForAccessibility: "no" as const };

	const content = asChild ? (
		renderAsChild(children, {
			...(isElement ? { accessibilityState: state, accessible: true } : exposure),
			className,
			hitSlop,
			ref,
			style: animatedStyle,
			...props,
			...accessibilityWiring,
		})
	) : (
		<Animated.View
			{...exposure}
			className={className}
			hitSlop={hitSlop}
			ref={ref}
			style={animatedStyle}
			{...props}
			{...accessibilityWiring}
		>
			{children}
		</Animated.View>
	);

	return <GestureDetector gesture={gesture}>{content}</GestureDetector>;
}
Pressable.displayName = "DelacourUI.Pressable";

/**
 * Renders the pressable's props into its single child, with no wrapper element.
 *
 * The child is rendered through the animated counterpart of its own type rather
 * than cloned as-is. A Reanimated style handed to a plain component is deep
 * frozen by React Native in development, and Reanimated's own effect then fails
 * writing to it — so the element receiving the style has to be an animated one.
 */
function renderAsChild(children: ReactNode, slotProps: Record<string, unknown>): ReactElement {
	const count = Children.count(children);
	if (count !== 1) {
		throw new Error(
			`Pressable asChild expects exactly one child element, received ${count}. Drop \`asChild\` to render a View.`
		);
	}

	const [child] = Children.toArray(children);
	if (!isValidElement(child)) {
		throw new Error("Pressable asChild expects a single React element child; text and fragments cannot take props.");
	}

	const childProps = child.props as Record<string, unknown> & { ref?: Ref<unknown> };
	const merged = mergeProps<Record<string, unknown>>(slotProps, childProps);
	merged.ref = composeRefs(slotProps.ref as Ref<unknown> | undefined, childProps.ref);

	return createElement(resolveAnimatedType(child.type), merged);
}
