/** Teleport's own host, which fills the app beside its content. */
export const ROOT_OVERLAY_HOST = "root";

/**
 * The host in the window layer: iOS's `FullWindowOverlay`, a sibling of every
 * presented view controller and above all of them.
 */
export const WINDOW_OVERLAY_HOST = "delacour-overlay-window";

/** Whether a host sits beside the app's content, so hiding the content does not hide the overlay. */
export function isBesideApp(hostName: string): boolean {
	return hostName === ROOT_OVERLAY_HOST || hostName === WINDOW_OVERLAY_HOST;
}

export type OverlayHostQuery = {
	/** The portal's own `hostName`. */
	hostName: string | undefined;
	/** The nearest `Overlay.Host` above the portal, or `null`. */
	nearest: string | null;
	/** Where a portal that is not in a native modal draws: `resolveFloatingHost`. */
	floating: string;
	/** The portal is written inside a native modal. */
	isInNativeModal: boolean;
	/** The window layer is mounted — iOS, with `react-native-screens` installed. */
	hasWindow: boolean;
	isToast: boolean;
};

/**
 * The host an overlay draws in. The first that applies:
 *
 * 1. its own `hostName`;
 * 2. for a toast, the window layer, above every native modal;
 * 3. the nearest host — the one `Screen` mounts inside a native modal;
 * 4. in a native modal with no host, the window layer;
 * 5. the floating host: the topmost native modal's, else the root.
 *
 * A host inside the modal comes before the window layer because a view in that
 * layer has no view controller above it. A React Native `Modal` rendered there —
 * a `Menu` opened from a dialog — has nothing to present itself from, so it
 * never appears. A toast opens nothing, and has to outlive the modal it was
 * raised in, so it takes the window.
 */
export function resolveOverlayHost(query: OverlayHostQuery): string {
	if (query.hostName !== undefined) return query.hostName;
	if (query.isToast) return query.hasWindow ? WINDOW_OVERLAY_HOST : query.floating;
	if (query.nearest !== null) return query.nearest;
	if (query.isInNativeModal && query.hasWindow) return WINDOW_OVERLAY_HOST;
	return query.floating;
}

/**
 * Where an overlay written outside every native modal draws: a sheet mounted
 * beside the navigator, or one in the screen under a modal.
 *
 * On opening (`previous` is `null`) that is the host registered last, the
 * topmost modal's. While it stays open it keeps that host, so a modal presented
 * over an open sheet covers it rather than having the sheet jump on top, and it
 * moves only when the host is unmounted under it.
 */
export function resolveFloatingHost(previous: string | null, hosts: readonly string[]): string {
	if (previous !== null && (previous === ROOT_OVERLAY_HOST || hosts.includes(previous))) return previous;
	return hosts.at(-1) ?? ROOT_OVERLAY_HOST;
}
