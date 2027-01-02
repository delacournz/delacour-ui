import type { ReactElement } from "react";
import { View } from "react-native";
import { GestureDetector, useTapGesture } from "react-native-gesture-handler";
import { screenVariants } from "./screen.variants";

export type ScreenFooterTouchBandProps = {
	/** Height from the footer's bottom edge. */
	height: number;
	testID?: string;
};

/**
 * A strip across the footer that takes touches and does nothing with them.
 *
 * The detector is what makes it take them all. On Android, Gesture Handler skips
 * a view with no background unless it is a detector's direct child, so a bare
 * view would stop the list behind it from scrolling and still let a row's press
 * through.
 */
export function ScreenFooterTouchBand({ height, testID }: ScreenFooterTouchBandProps): ReactElement {
	const tap = useTapGesture({});

	return (
		<GestureDetector gesture={tap}>
			<View className={screenVariants().footerTouchBand()} collapsable={false} style={{ height }} testID={testID} />
		</GestureDetector>
	);
}
ScreenFooterTouchBand.displayName = "DelacourUI.Screen.Footer.TouchBand";
