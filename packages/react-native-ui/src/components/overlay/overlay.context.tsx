import { createContext, useContext } from "react";
import type { OverlayLayer, OverlayRegistryState } from "./overlay-registry";

/** What a portal says about its overlay when it presents it. */
export type OverlayPresentation = {
	layer: OverlayLayer;
	/** Draws inside the app content rather than beside it. */
	isInApp: boolean;
	/** Read past, not held: a tooltip. */
	isPassive: boolean;
	/** The teleport host it draws in. */
	hostName: string;
};

/** What `OverlayProvider` shares with every overlay beneath it. */
export type OverlayContextValue = {
	/** The open set and its z-order. A change re-renders every presented portal. */
	state: OverlayRegistryState;
	/** A portal reports that its overlay is presented, in which layer and host. */
	present: (id: string, presentation: OverlayPresentation) => void;
	/**
	 * Presents something that is not an overlay — a bottom sheet — over the
	 * overlay on top, in that overlay's layer. Does nothing when no overlay is up.
	 */
	presentAbove: (id: string, presentation: Omit<OverlayPresentation, "layer">) => void;
	/** A portal reports that its overlay started, or stopped, animating closed. */
	exiting: (id: string, isExiting: boolean) => void;
	/** The overlay's portal unmounted. */
	dismissed: (id: string) => void;
	/**
	 * Hear every touch that starts anywhere under the provider — the app, a
	 * sheet, another overlay — without taking it. A non-modal overlay closes on
	 * an outside tap this way and the tap still reaches what was under it.
	 * Returns the unsubscribe.
	 */
	subscribeTouchStart: (listener: () => void) => () => void;
	/** The hosts mounted inside a native modal, in mount order; the last is the topmost modal's. */
	hosts: readonly string[];
	/** An `Overlay.Host` inside a native modal mounted. Returns its removal. */
	registerHost: (name: string) => () => void;
	/** Whether the window layer is mounted: iOS, with `react-native-screens` installed. */
	hasWindow: boolean;
	/** The hosts a bottom sheet holds the screen reader in. An overlay's come from `state`. */
	heldHosts: readonly string[];
	/** A modal bottom sheet opened in `hostName`. Returns the release. */
	holdHost: (hostName: string) => () => void;
};

export const OverlayContext = createContext<OverlayContextValue | null>(null);
OverlayContext.displayName = "DelacourUI.Overlay.Context";

/** The overlay registry, or `null` outside an `OverlayProvider`. */
export function useOptionalOverlay(): OverlayContextValue | null {
	return useContext(OverlayContext);
}

/** A host's frame, in the coordinates `measureInWindow` answers in. */
export type OverlayHostFrame = { x: number; y: number; width: number; height: number };

export type OverlayHostContextValue = {
	name: string;
	/** Reports the host's frame. Absent on a host that is not measured, which counts as filling the window. */
	measure?: (callback: (frame: OverlayHostFrame) => void) => void;
};

/**
 * The nearest `Overlay.Host` above a portal, or `null`. An overlay with no
 * `hostName` draws there, and so does this library's `BottomSheet`.
 */
export const OverlayHostContext = createContext<OverlayHostContextValue | null>(null);
OverlayHostContext.displayName = "DelacourUI.Overlay.HostContext";

/** The nearest `Overlay.Host`, or `null` with none above. */
export function useNearestOverlayHost(): OverlayHostContextValue | null {
	return useContext(OverlayHostContext);
}

/**
 * Whether a teleport `PortalProvider` is already mounted above.
 *
 * Teleport registers its hosts natively by name, so two providers would mean
 * two hosts called `"root"`. `OverlayProvider` and this library's
 * `BottomSheetProvider` both set this when they mount one, and both skip
 * their own when it is already set — which is what makes either mount order
 * work.
 *
 * This file is a leaf on purpose: `bottom-sheet/` imports it across folders,
 * and it imports nothing but React and types, so the import can never close a
 * cycle (package rule 3).
 */
export const TeleportProvidedContext = createContext(false);
TeleportProvidedContext.displayName = "DelacourUI.Overlay.TeleportProvided";

/** True beneath a provider that mounted teleport's `PortalProvider`. */
export function useIsTeleportProvided(): boolean {
	return useContext(TeleportProvidedContext);
}
