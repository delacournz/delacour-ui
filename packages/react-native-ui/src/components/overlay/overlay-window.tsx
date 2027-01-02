import type { ComponentType, ReactElement, ReactNode } from "react";
import { Platform, StyleSheet } from "react-native";
import { PortalHost } from "react-native-teleport";
import { WINDOW_OVERLAY_HOST } from "./overlay-host";

type FullWindowOverlayComponent = ComponentType<{
	children: ReactNode;
	unstable_accessibilityContainerViewIsModal?: boolean;
}>;

/**
 * `FullWindowOverlay` on iOS, or `null` without `react-native-screens`.
 *
 * Required inside a `try` rather than imported: `react-native-screens` is an
 * optional peer, there through the navigator in nearly every app, and Metro lets
 * a module required this way be missing. An app without it has no native modal
 * screens either.
 */
function loadFullWindowOverlay(): FullWindowOverlayComponent | null {
	if (Platform.OS !== "ios") return null;
	try {
		const screens = require("react-native-screens") as { FullWindowOverlay?: FullWindowOverlayComponent };
		return screens.FullWindowOverlay ?? null;
	} catch {
		return null;
	}
}

const FullWindowOverlay = loadFullWindowOverlay();

/** Whether this platform and install have a window layer to draw in. */
export const HAS_OVERLAY_WINDOW = FullWindowOverlay !== null;

export type OverlayWindowProps = {
	/** A modal overlay is open in the window layer, so it holds the screen reader. */
	isModal: boolean;
};

/**
 * The window layer: a host in a view added to the iOS window itself, above every
 * view controller a navigator or a React Native `Modal` presents, whether it was
 * presented before or after.
 *
 * Mounted for as long as the provider is, not per overlay. The native view posts
 * a layout-changed notification when it mounts, which moves VoiceOver's focus,
 * and a toast must not. Empty, it takes no touch: the native container answers a
 * hit only for a subview that wants it.
 *
 * Its container is modal for VoiceOver by default, which would hide the whole
 * app from the first render; `isModal` turns that on only under a dialog.
 */
export function OverlayWindow({ isModal }: OverlayWindowProps): ReactElement | null {
	if (FullWindowOverlay === null) return null;

	return (
		<FullWindowOverlay unstable_accessibilityContainerViewIsModal={isModal}>
			<PortalHost name={WINDOW_OVERLAY_HOST} style={StyleSheet.absoluteFill} />
		</FullWindowOverlay>
	);
}
OverlayWindow.displayName = "DelacourUI.Overlay.Window";
