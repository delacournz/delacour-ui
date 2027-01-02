import { type ReactElement, type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { type LayoutChangeEvent, Platform, View } from "react-native";
import { GestureDetector, usePanGesture } from "react-native-gesture-handler";
import Animated, {
	Easing,
	type SharedValue,
	useAnimatedStyle,
	useReducedMotion,
	useSharedValue,
	withDelay,
	withSequence,
	withSpring,
	withTiming,
} from "react-native-reanimated";
import { scheduleOnRN, scheduleOnUI } from "react-native-worklets";
import { useAnnounce } from "../../hooks/use-announce";
import { useCalmMotion } from "../../hooks/use-calm-motion";
import { useLabels } from "../../hooks/use-labels";
import { type AnnounceLiveRegion, resolveAnnounceRoute, resolveLiveRegion } from "../../lib/announce";
import { Icon } from "../icon";
import { OVERLAY_MOTION } from "../overlay/overlay.variants";
import { playHaptic } from "../pressable";
import { Spinner } from "../spinner";
import { Toast } from "./toast";
import { ToastItemProvider } from "./toast.context";
import type { ToastHandle, ToastItem, ToastPlacement, ToastStore } from "./toast.store";
import {
	createToastTimer,
	pauseToastTimer,
	startToastTimer,
	type ToastTimer,
	toastTimerRemaining,
} from "./toast.timer";
import {
	resolveToastAnnouncement,
	resolveToastDepthStyle,
	resolveToastDrag,
	resolveToastDuration,
	resolveToastEnterDelay,
	resolveToastHaptic,
	resolveToastPoliteness,
	resolveToastRelease,
	resolveToastShakeDelay,
	resolveToastStackedHeight,
	TOAST_ENTER_DISTANCE,
	TOAST_SHAKE,
	toastVariants,
} from "./toast.variants";

const ENTER_EASING = Easing.out(Easing.cubic);
const EXIT_EASING = Easing.in(Easing.cubic);
const SETTLE_SPRING = { damping: 20, stiffness: 260, mass: 0.6 } as const;
const DEPTH_MS = 220;
const SWIPE_OUT_MS = 180;
/**
 * The showings that have shaken to the end. It outlives the drawn toast, which unmounts while newer ones cover
 * it: the store keeps the same item until an update replaces it, and then that is a new showing.
 */
const SHAKEN = new WeakSet<ToastItem>();

export type ToastViewportItemProps = {
	item: ToastItem;
	store: ToastStore;
	placement: ToastPlacement;
	depth: number;
	isExiting: boolean;
	/** Points from the screen edge to the toast's edge — safe area plus offset. */
	edgeOffset: number;
	/** The viewport's, for a toast with no `duration`. */
	defaultDuration?: number;
	/** False while the app is backgrounded; the clock stops. */
	isAppActive: boolean;
	isScreenReaderEnabled: boolean;
	/** The front toast's height in this stack — the front one writes it, the ones behind take it. */
	frontHeight: SharedValue<number>;
};

/** A spinner while loading, else the toast's own icon, else nothing — and the indicator draws the status glyph. */
function renderIndicator({ icon, isLoading }: ToastItem & { kind: "message" }): ReactNode {
	if (isLoading) return <Spinner accessibilityLabel="" />;
	return icon ? <Icon icon={icon} /> : undefined;
}

/**
 * The default card for a message toast. `liveRegion` is `none` wherever the item announces itself,
 * and the live region only where there is no announcement API (the web).
 */
function renderMessage(
	item: ToastItem & { kind: "message" },
	handle: ToastHandle,
	liveRegion: AnnounceLiveRegion
): ReactNode {
	const { action, onPress } = item;
	return (
		<Toast accessibilityLiveRegion={liveRegion} onHide={handle.hide} status={item.status} testID={`toast-${item.id}`}>
			<Toast.Indicator>{renderIndicator(item)}</Toast.Indicator>
			<Toast.Content onPress={onPress ? () => onPress(handle) : undefined} testID={`toast-${item.id}-message`}>
				<Toast.Title>{item.title}</Toast.Title>
				{item.description ? <Toast.Description>{item.description}</Toast.Description> : null}
			</Toast.Content>
			{action ? (
				<Toast.Action onPress={() => action.onPress(handle)} testID={`toast-${item.id}-action`}>
					{action.label}
				</Toast.Action>
			) : null}
			{item.isLoading ? null : <Toast.Close testID={`toast-${item.id}-close`} />}
		</Toast>
	);
}

/**
 * One toast in the viewport: its motion, its clock and its swipe.
 *
 * - **Motion.** It enters from its edge — 16pt and a fade, after its stagger
 *   delay — and recedes with `depth`: further toward the edge, smaller and
 *   fainter, animated as depth changes. Hidden, it fades back toward its edge
 *   and only then leaves the store. Under reduce motion the entrance is a fade.
 * - **Clock.** The auto-hide clock restarts on every update (a promise toast's
 *   success gets a full duration), covers what is left of the entrance
 *   stagger, and pauses while the app is in the
 *   background and while a finger is on the toast.
 * - **Swipe.** A pan follows the finger sideways and toward the edge and
 *   rubber-bands toward the centre; `resolveToastRelease` decides on release.
 *   It activates only past 10pt, so a tap still reaches the action and the ✕.
 *   With `isSwipeable` false it resists every way and always springs back.
 * - **Shake.** A revision whose `entrance` is `"shake"` shakes once, after the
 *   card is in — at once on one already up — and not at all under calm motion.
 * - **Announcement.** Each revision is announced and plays its haptic once.
 */
export function ToastViewportItem({
	item,
	store,
	placement,
	depth,
	isExiting,
	edgeOffset,
	defaultDuration,
	isAppActive,
	isScreenReaderEnabled,
	frontHeight,
}: ToastViewportItemProps): ReactElement {
	const { id, createdAt, batchIndex, revision, onHide, isSwipeable, entrance } = item;
	const isReduced = useReducedMotion();
	const isCalm = useCalmMotion();
	const presence = useSharedValue(0);
	const depthValue = useSharedValue(depth);
	const dragX = useSharedValue(0);
	const dragY = useSharedValue(0);
	const shakeX = useSharedValue(0);
	// When this showing finishes sliding in; null while it is leaving.
	const enteredAt = useRef<number | null>(null);
	const width = useSharedValue(0);
	const height = useSharedValue(0);
	const isFront = depth === 0 && !isExiting;
	const [isTouched, setTouched] = useState(false);

	const hide = useCallback(() => store.dispatch({ type: "hide", id }), [store, id]);
	const handle = useMemo<ToastHandle>(() => ({ id, hide }), [id, hide]);
	const itemContext = useMemo(() => ({ id, hide }), [id, hide]);

	// The exit callback reaches the JS thread a frame later, and by then `show`
	// may have revived this id. Remove and call `onHide` only for the exit that ran.
	const remove = useCallback(() => {
		const current = store.getSnapshot().find((entry) => entry.id === id);
		if (!current?.isExiting || current.revision !== revision) return;
		store.dispatch({ type: "remove", id, revision });
		onHide?.();
	}, [store, id, revision, onHide]);

	useEffect(() => {
		if (isExiting) {
			enteredAt.current = null;
			presence.value = withTiming(0, { duration: OVERLAY_MOTION.exitMs, easing: EXIT_EASING }, (finished) => {
				if (finished) scheduleOnRN(remove);
			});
			return;
		}
		// A toast revived while a swipe was carrying it off starts back at rest;
		// assigning cancels the swipe-out animation.
		dragX.value = 0;
		dragY.value = 0;
		const delay = resolveToastEnterDelay({ createdAt, batchIndex, now: Date.now() });
		enteredAt.current ??= Date.now() + delay + OVERLAY_MOTION.enterMs;
		presence.value = withDelay(delay, withTiming(1, { duration: OVERLAY_MOTION.enterMs, easing: ENTER_EASING }));
	}, [isExiting, createdAt, batchIndex, presence, dragX, dragY, remove]);

	// Once per revision, so showing the same failure again shakes it again, and a toast drawn again
	// from the queue does not. An update that is no shake also drops one still waiting to run.
	// biome-ignore lint/correctness/useExhaustiveDependencies: revision is the trigger; the rest only changes with it
	useEffect(() => {
		if (isExiting || SHAKEN.has(item)) return;
		if (entrance !== "shake" || isCalm) {
			shakeX.value = withTiming(0, { duration: TOAST_SHAKE.stepMs });
			return;
		}
		// Only a shake that ran to its end counts: StrictMode throws the first mount's animation away.
		const markShaken = () => {
			SHAKEN.add(item);
		};
		const last = TOAST_SHAKE.offsets.length - 1;
		const now = Date.now();
		shakeX.value = withDelay(
			resolveToastShakeDelay({ enteredAt: enteredAt.current ?? now, now }),
			withSequence(
				...TOAST_SHAKE.offsets.map((offset, index) =>
					withTiming(offset, { duration: TOAST_SHAKE.stepMs }, (finished) => {
						if (finished && index === last) scheduleOnRN(markShaken);
					})
				)
			)
		);
	}, [revision]);

	// A leaving toast holds the depth it was at, or moving to, when it was hidden.
	// Its `depth` prop still orders it (zIndex), but the stack's depth for a
	// leaving toast counts every newer toast, which would slide it back down.
	useEffect(() => {
		if (isExiting) return;
		depthValue.value = withTiming(depth, { duration: DEPTH_MS, easing: ENTER_EASING });
	}, [depth, isExiting, depthValue]);

	useEffect(() => {
		if (isFront && height.value > 0) frontHeight.value = height.value;
	}, [isFront, height, frontHeight]);

	const duration =
		item.kind === "message"
			? resolveToastDuration(
					{
						duration: item.duration,
						hasAction: item.action !== undefined || item.onPress !== undefined,
						isLoading: item.isLoading,
					},
					{ isScreenReaderEnabled, defaultDuration }
				)
			: resolveToastDuration({ duration: item.duration }, { isScreenReaderEnabled, defaultDuration });
	const isPaused = !isAppActive || isTouched;
	const clock = useRef<{ key: string; timer: ToastTimer } | null>(null);

	useEffect(() => {
		if (isExiting) return;
		const key = `${revision}:${duration}`;
		if (clock.current?.key !== key) {
			// Every new clock also covers what is left of the entrance stagger, so a
			// toast — or an update to one — is up for its full duration even while
			// it waits to enter. Once it has entered the wait is 0.
			const wait = resolveToastEnterDelay({ createdAt, batchIndex, now: Date.now() });
			clock.current = { key, timer: createToastTimer(duration > 0 ? duration + wait : duration) };
		}
		if (isPaused) return;
		const running = clock.current;
		running.timer = startToastTimer(running.timer, Date.now());
		const remaining = toastTimerRemaining(running.timer, Date.now());
		const timeout = Number.isFinite(remaining) ? setTimeout(hide, remaining) : null;
		return () => {
			if (timeout !== null) clearTimeout(timeout);
			running.timer = pauseToastTimer(running.timer, Date.now());
		};
	}, [revision, duration, isPaused, isExiting, hide, createdAt, batchIndex]);

	const labels = useLabels("toast");
	const status = item.kind === "message" ? item.status : "default";
	const announcement =
		item.kind === "message"
			? resolveToastAnnouncement({ title: item.title, description: item.description }, labels)
			: null;
	const haptic = resolveToastHaptic(status, item.haptic);

	const speak = useAnnounce();
	// One route per platform: iOS and Android announce (queued, or cutting in for a failure or
	// warning, once per revision); the web has no announcement API and keeps the live region.
	const route = resolveAnnounceRoute({
		channel: "announcement",
		enabled: item.announce !== false,
		platform: Platform.OS,
		politeness: resolveToastPoliteness(status),
	});

	// Once per revision: a promise toast is announced loading and again when it settles.
	// biome-ignore lint/correctness/useExhaustiveDependencies: revision is the trigger; the rest only changes with it
	useEffect(() => {
		if (haptic !== false) scheduleOnUI(playHaptic, haptic);
		if (announcement === null || route.kind !== "announcement") return;
		speak(announcement, { politeness: resolveToastPoliteness(status) });
	}, [revision]);

	const pan = usePanGesture({
		testID: `toast-${id}-pan`,
		activeOffsetX: [-10, 10],
		activeOffsetY: [-10, 10],
		onBegin: () => {
			"worklet";
			scheduleOnRN(setTouched, true);
		},
		onUpdate: (event) => {
			"worklet";
			const drag = resolveToastDrag({
				placement,
				translationX: event.translationX,
				translationY: event.translationY,
				isSwipeable,
			});
			dragX.value = drag.x;
			dragY.value = drag.y;
		},
		onDeactivate: (event) => {
			"worklet";
			// A pan the system cancelled (a notification shade, an alert) is not a
			// release: the toast goes back to rest, however far it was dragged.
			if (event.canceled) {
				dragX.value = withSpring(0, SETTLE_SPRING);
				dragY.value = withSpring(0, SETTLE_SPRING);
				return;
			}
			const release = resolveToastRelease({
				placement,
				translationX: event.translationX,
				translationY: event.translationY,
				velocityX: event.velocityX,
				velocityY: event.velocityY,
				width: width.value,
				height: height.value,
				isSwipeable,
			});
			if (release.kind === "settle") {
				dragX.value = withSpring(0, SETTLE_SPRING);
				dragY.value = withSpring(0, SETTLE_SPRING);
				return;
			}
			if (release.axis === "x") {
				dragX.value = withTiming(release.direction * (width.value + 48), { duration: SWIPE_OUT_MS });
			} else {
				dragY.value = withTiming(release.direction * (height.value + edgeOffset + 24), {
					duration: SWIPE_OUT_MS,
				});
			}
			scheduleOnRN(hide);
		},
		onFinalize: () => {
			"worklet";
			scheduleOnRN(setTouched, false);
		},
	});

	const animatedStyle = useAnimatedStyle(() => {
		const stack = resolveToastDepthStyle(depthValue.value, placement);
		const towardEdge = placement === "bottom" ? 1 : -1;
		const enter = isReduced ? 0 : towardEdge * TOAST_ENTER_DISTANCE * (1 - presence.value);
		const stackedHeight = resolveToastStackedHeight({
			depth: depthValue.value,
			natural: height.value,
			front: frontHeight.value,
		});
		return {
			height: stackedHeight ?? undefined,
			opacity: Math.max(0, presence.value * stack.opacity),
			transform: [
				{ translateX: dragX.value + shakeX.value },
				{ translateY: stack.translateY + enter + dragY.value },
				{ scale: stack.scale },
			],
		};
	});

	const onLayout = useCallback(
		(event: LayoutChangeEvent) => {
			width.value = event.nativeEvent.layout.width;
		},
		[width]
	);

	// The card's own height, measured inside the clip, so a toast behind still
	// knows how tall it is when it moves up — and the front one publishes it.
	const onCardLayout = useCallback(
		(event: LayoutChangeEvent) => {
			height.value = event.nativeEvent.layout.height;
			if (isFront) frontHeight.value = event.nativeEvent.layout.height;
		},
		[height, isFront, frontHeight]
	);

	const zIndex = 2 * (50 - depth) - (isExiting ? 1 : 0);
	const edge = placement === "bottom" ? { bottom: edgeOffset } : { top: edgeOffset };

	return (
		<View className={toastVariants().item()} pointerEvents="box-none" style={[edge, { zIndex }]}>
			<GestureDetector gesture={pan}>
				<Animated.View
					onLayout={onLayout}
					pointerEvents={isExiting ? "none" : "auto"}
					testID={`toast-${id}-motion`}
					style={[
						{
							width: "100%",
							maxWidth: 560,
							overflow: "hidden",
							justifyContent: placement === "bottom" ? "flex-end" : "flex-start",
							transformOrigin: placement === "bottom" ? "bottom" : "top",
						},
						animatedStyle,
					]}
				>
					<View onLayout={onCardLayout} style={{ flexShrink: 0 }}>
						<ToastItemProvider value={itemContext}>
							{item.kind === "message" ? renderMessage(item, handle, resolveLiveRegion(route)) : item.render(handle)}
						</ToastItemProvider>
					</View>
				</Animated.View>
			</GestureDetector>
		</View>
	);
}
ToastViewportItem.displayName = "DelacourUI.ToastViewport.Item";
