import { type ComponentRef, type ReactElement, type ReactNode, type Ref, useCallback, useEffect, useMemo } from "react";
import type { LayoutChangeEvent, ScrollViewProps } from "react-native";
import Animated, {
	Extrapolation,
	interpolate,
	scrollTo,
	useAnimatedReaction,
	useAnimatedRef,
	useAnimatedScrollHandler,
	useSharedValue,
} from "react-native-reanimated";
import { composeRefs } from "../../lib/compose-refs";
import { TabsScrollableProvider, useTabsListPart, useTabsMotionPart, useTabsPart } from "./tabs.context";
import { resolveScrollOffset, TABS_DEFAULT_SCROLL_ALIGN, type TabsScrollAlign, tabsVariants } from "./tabs.variants";

export type TabsScrollViewProps = Omit<ScrollViewProps, "children" | "horizontal"> & {
	/**
	 * Where the selected trigger is scrolled to when the selection changes.
	 *
	 * `none` leaves the bar exactly where it is — for a row the caller drives
	 * itself. Every alignment is clamped at both ends, so the first and last tabs
	 * never scroll the row past its own content.
	 */
	scrollAlign?: TabsScrollAlign;
	className?: string;
	/** Merged after the row's own layout, never instead of it. */
	contentContainerClassName?: string;
	children?: ReactNode;
	ref?: Ref<ComponentRef<typeof Animated.ScrollView>>;
};

/** How long a scroll the platform has not acted on is sent again: half a second at 60 frames a second. */
const SCROLL_RETRY_FRAMES = 30;

/**
 * The horizontal scroller a bar with more tabs than room puts its row in.
 *
 * `horizontal` is `Omit`ed rather than defaulted. Every measurement in this
 * component is an `x` and a width, so `horizontal={false}` would leave all of that
 * arithmetic intact and silently wrong — a bar that scrolled the wrong way with an
 * indicator that did not move.
 *
 * **It scrolls from the UI thread**, through the package's only `useAnimatedRef`.
 * The reaction interpolates the *fractional* trigger geometry off the same
 * `position` the indicator reads, so the row tracks a finger through a drag rather
 * than jumping once the swipe has settled. Mirroring the offset back to JS and
 * calling `scrollTo` there would be a round trip per frame, which is the one thing
 * this whole component is arranged to avoid.
 *
 * **A hand-scroll always wins, and the flag it sets clears on momentum end rather
 * than on the finger lifting.** A flick leaves the bar coasting after the touch is
 * gone, and retargeting into that coast is a tug-of-war the user feels as the row
 * snapping backwards mid-flight.
 *
 * The caller's `ref` is composed rather than taken: this needs an animated handle
 * of its own, and someone who wants the same handle should not have to give one up.
 */
export function TabsScrollView({
	scrollAlign = TABS_DEFAULT_SCROLL_ALIGN,
	className,
	contentContainerClassName,
	children,
	ref,
	innerViewRef,
	onLayout,
	onContentSizeChange,
	...props
}: TabsScrollViewProps): ReactElement {
	const { size, variant } = useTabsPart("Tabs.ScrollView");
	const { position } = useTabsMotionPart("Tabs.ScrollView");
	const { tracks, scrollX, scrollRow, viewportWidth, contentWidth, isBarDragging, remeasure } =
		useTabsListPart("Tabs.ScrollView");

	// The list measures its triggers against this view, so a caller's ref joins it rather than replacing it.
	const composedInnerViewRef = useMemo(() => composeRefs(innerViewRef, scrollRow), [innerViewRef, scrollRow]);

	const scrollRef = useAnimatedRef<ComponentRef<typeof Animated.ScrollView>>();

	// The animated ref is the one this ScrollView has to carry — `scrollTo`
	// resolves a view tag through it and a composed callback is not that — so a
	// caller's ref is forwarded after mount rather than merged into the prop.
	useEffect(() => {
		if (!ref) return;
		const node = scrollRef.current;
		if (typeof ref === "function") {
			ref(node);
			return () => {
				ref(null);
			};
		}
		ref.current = node;
		return () => {
			ref.current = null;
		};
	}, [ref, scrollRef]);

	/** The offset last asked for, or null once a hand has taken the bar. */
	const requested = useSharedValue<number | null>(null);

	const scrollHandler = useAnimatedScrollHandler({
		onScroll: (event) => {
			scrollX.value = event.contentOffset.x;
			// Written only on a change: the reaction below reads both, and a scroll that
			// re-ran it would pull the row out from under the finger's own offset.
			const { width } = event.layoutMeasurement;
			if (viewportWidth.value !== width) viewportWidth.value = width;
			if (contentWidth.value !== event.contentSize.width) contentWidth.value = event.contentSize.width;
		},
		onBeginDrag: () => {
			isBarDragging.value = true;
			requested.value = null;
		},
		onEndDrag: (event) => {
			// Only when the finger left nothing behind it. Anything else is handed to
			// `onMomentumEnd`, which is the callback that knows the bar has stopped.
			if (!event.velocity || event.velocity.x === 0) isBarDragging.value = false;
		},
		onMomentumEnd: () => {
			isBarDragging.value = false;
		},
	});

	// Seeded here as well as from `onScroll`, because a bar whose row fits never
	// fires a scroll event at all — and would then auto-scroll against a content
	// width of zero.
	const handleLayout = useCallback(
		(event: LayoutChangeEvent) => {
			onLayout?.(event);
			viewportWidth.value = event.nativeEvent.layout.width;
		},
		[onLayout, viewportWidth]
	);

	const handleContentSizeChange = useCallback(
		(width: number, height: number) => {
			onContentSizeChange?.(width, height);
			contentWidth.value = width;
			remeasure();
		},
		[contentWidth, onContentSizeChange, remeasure]
	);

	// The measurements are watched beside the position: a tab selected from the first
	// render never moves `position`, and its place is only known a layout later.
	useAnimatedReaction(
		() => ({
			content: contentWidth.value,
			current: position.value,
			measured: tracks.value,
			viewport: viewportWidth.value,
		}),
		({ content, current, measured, viewport }) => {
			if (scrollAlign === "none" || isBarDragging.value) return;
			if (!measured) return;

			const offset = resolveScrollOffset({
				align: scrollAlign,
				contentWidth: content,
				currentOffset: scrollX.value,
				viewportWidth: viewport,
				width: interpolate(current, measured.index, measured.width, Extrapolation.CLAMP),
				x: interpolate(current, measured.index, measured.x, Extrapolation.CLAMP),
			});
			requested.value = offset;

			// The measurements can arrive before the platform has mounted the row, and a
			// scroll sent then is clamped to an empty content or dropped. So it is sent
			// again each frame until the scroller says it is there.
			let framesLeft = SCROLL_RETRY_FRAMES;
			const send = () => {
				// The spring is already animating `position`; a second animated scroll
				// on top of it would be two easing curves fighting for the same pixels.
				scrollTo(scrollRef, offset, 0, false);
				framesLeft -= 1;
				if (framesLeft > 0) requestAnimationFrame(check);
			};
			const check = () => {
				if (requested.value !== offset || Math.abs(scrollX.value - offset) < 1) return;
				send();
			};
			send();
		}
	);

	const slots = tabsVariants({ isScrollable: true, size, variant });

	return (
		<TabsScrollableProvider value={true}>
			<Animated.ScrollView
				className={slots.scroll({ className })}
				contentContainerClassName={slots.row({ className: contentContainerClassName })}
				horizontal
				innerViewRef={composedInnerViewRef}
				onContentSizeChange={handleContentSizeChange}
				onLayout={handleLayout}
				onScroll={scrollHandler}
				ref={scrollRef}
				showsHorizontalScrollIndicator={false}
				{...props}
			>
				{children}
			</Animated.ScrollView>
		</TabsScrollableProvider>
	);
}
TabsScrollView.displayName = "DelacourUI.Tabs.ScrollView";
