import { createContext, type ReactElement, type ReactNode, use, useLayoutEffect } from "react";
import { type DerivedValue, type SharedValue, useSharedValue } from "react-native-reanimated";

const ScreenBottomInsetContext = createContext<DerivedValue<number> | null>(null);

export type ScreenBottomInsetProviderProps = {
	/**
	 * How much of the bottom of the screen the bar occupies, in points measured
	 * up from the screen's edge: the bar, the gap it floats at and the safe area
	 * beneath it. Usually the measured height of its outer view.
	 *
	 * Pass a shared or derived value for a bar that hides, moving with the bar;
	 * every screen follows on the UI thread. Pass `0` to opt a subtree out of an
	 * outer provider's bar.
	 */
	height: number | SharedValue<number> | DerivedValue<number>;
	children?: ReactNode;
};

/**
 * Tells every `Screen` beneath it that a bar floats over its bottom edge.
 *
 * For a bar no screen can measure because it is drawn outside all of them: a
 * floating tab bar in a navigator's layout. Whoever draws the bar mounts this
 * around the screens. The nearest provider wins, and a screen with none has no
 * bar.
 *
 * @example
 * const [barHeight, setBarHeight] = useState(0);
 *
 * <ScreenBottomInsetProvider height={barHeight}>
 *   <Slot />
 *   <TabBar onLayout={(event) => setBarHeight(event.nativeEvent.layout.height)} />
 * </ScreenBottomInsetProvider>
 */
export function ScreenBottomInsetProvider({ height, children }: ScreenBottomInsetProviderProps): ReactElement {
	const fixed = typeof height === "number" ? height : null;
	const own = useSharedValue(fixed ?? 0);

	useLayoutEffect(() => {
		if (fixed !== null) own.value = fixed;
	}, [fixed, own]);

	return (
		<ScreenBottomInsetContext value={typeof height === "number" ? own : height}>{children}</ScreenBottomInsetContext>
	);
}
ScreenBottomInsetProvider.displayName = "DelacourUI.ScreenBottomInsetProvider";

/**
 * What the nearest {@link ScreenBottomInsetProvider}'s bar occupies, as a
 * read-only shared value; 0 with no provider.
 *
 * It includes the safe area, so clear `resolveBottomEdge({ bottomInset, safeAreaBottom })`
 * from `lib/bottom-inset` rather than the sum of the two. Read `.value` in a
 * worklet, never during render.
 */
export function useScreenBottomInset(): DerivedValue<number> {
	const none = useSharedValue(0);
	return use(ScreenBottomInsetContext) ?? none;
}
