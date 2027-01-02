import type { ReactElement } from "react";
import { StyleSheet, View } from "react-native";

/**
 * Fills its parent and stops a touch on Android, painting nothing.
 *
 * Gesture Handler searches the views under a touch by itself there, and a view with no handler stops the search
 * only when it has a background drawable. React Native makes none for a clear view, so a row behind a clear
 * scrim took the tap that closed the overlay. Put this inside any full-screen React Native `Pressable` whose
 * colour may be clear. This library's own `Pressable` has a handler and does not need it.
 */
export function OverlayTouchBlocker(): ReactElement {
	return <View collapsable={false} style={styles.blocker} />;
}
OverlayTouchBlocker.displayName = "DelacourUI.Overlay.TouchBlocker";

const styles = StyleSheet.create({
	// White at zero alpha, not `transparent`: Android's `setBackgroundColor` skips the drawable for a colour that is
	// exactly 0, and this one is 0x00ffffff. `collapsable={false}` keeps Fabric from flattening the view away.
	blocker: { ...StyleSheet.absoluteFill, backgroundColor: "rgba(255, 255, 255, 0)" },
});
