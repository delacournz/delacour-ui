/** The part of a host node this file reads: React Native 0.88's `tagName` and `parentElement`. */
export type NativeAncestor = {
	readonly tagName?: string;
	readonly parentElement?: NativeAncestor | null;
};

/**
 * The host components that put their children in a view controller or a window of their own.
 *
 * `RNSModalScreen` is what `react-native-screens` renders on iOS for `modal`, `fullScreenModal`,
 * `formSheet`, `pageSheet` and `transparentModal`; on Android it renders `RNSScreen` for all of
 * them, in the app's own window, so nothing matches there and nothing has to. The other two are
 * React Native's `Modal`, which is a separate window on both platforms.
 */
const NATIVE_MODAL_TAGS: ReadonlySet<string> = new Set([
	"RN:RNSModalScreen",
	"RN:ModalHostView",
	"RN:RCTModalHostView",
]);

/**
 * Whether a mounted view is inside a native modal, where the app's root overlay host cannot draw.
 *
 * It asks the host tree rather than the navigator, so it needs no navigation library, holds for a
 * screen nested any depth inside a modal, and answers for React Native's `Modal` too. Teleport
 * moves the native view only, so a teleported view still answers for where it is written.
 *
 * False where the host tree cannot be walked: before mount, on the web and under Jest.
 */
export function isInsideNativeModal(node: NativeAncestor | null): boolean {
	let current = node;
	while (current) {
		if (current.tagName !== undefined && NATIVE_MODAL_TAGS.has(current.tagName)) return true;
		current = current.parentElement ?? null;
	}
	return false;
}
