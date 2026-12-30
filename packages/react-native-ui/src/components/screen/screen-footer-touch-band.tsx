import type { ReactElement } from "react";
import { GestureDetector, useTapGesture } from "react-native-gesture-handler";
import Animated, { useAnimatedStyle } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useScreenBottomInset } from "../../hooks/use-screen-bottom-inset";
import { resolveFooterTouchBand, screenVariants } from "./screen.variants";

export type ScreenFooterTouchBandProps = {
	/** The footer's `touchBandHeight`, measured up from its content's bottom edge. */
	height: number;
	testID?: string;
};

/**
 * A strip across an overlay footer that takes touches and does nothing with them.
 *
 * The detector is what makes it take them all. On Android, Gesture Handler skips
 * a view with no background unless it is a detector's direct child, so a bare
 * view would stop the list behind it from scrolling and still let a row's press
 * through.
 */
export function ScreenFooterTouchBand({ height, testID }: ScreenFooterTouchBandProps): ReactElement {
	const tap = useTapGesture({});
	const { bottom } = useSafeAreaInsets();
	const bottomInset = useScreenBottomInset();

	const heightStyle = useAnimatedStyle(() => ({
		height: resolveFooterTouchBand({
			bottomInset: bottomInset.value,
			height,
			placement: "overlay",
			safeAreaBottom: bottom,
		}),
	}));

	return (
		<GestureDetector gesture={tap}>
			<Animated.View
				className={screenVariants().footerTouchBand()}
				collapsable={false}
				style={heightStyle}
				testID={testID}
			/>
		</GestureDetector>
	);
}
ScreenFooterTouchBand.displayName = "DelacourUI.Screen.Footer.TouchBand";
