import { useState } from "react";
import { type NativeModalProbe, useNativeModalProbe } from "../../hooks/use-native-modal";
import { useNearestOverlayHost, useOptionalOverlay } from "./overlay.context";
import { ROOT_OVERLAY_HOST, resolveFloatingHost, resolveOverlayHost } from "./overlay-host";

export type UseOverlayHostOptions = {
	/** The portal's own `hostName`, which wins. */
	hostName?: string;
	/** Drawing now: open, or animating closed. An overlay keeps its host while this is true. */
	isPresented: boolean;
	/** A toast draws in the window layer, and follows the topmost host where there is none. */
	isToast?: boolean;
};

export type OverlayHostTarget = {
	/** The teleport host to draw in. */
	hostName: string;
	/** Put on a view the portal renders, so it can tell whether it is in a native modal. */
	probeRef: NativeModalProbe["ref"];
	/** The portal is written inside a native modal. False until `probeRef`'s view has mounted. */
	isInNativeModal: boolean;
};

/**
 * The teleport host an overlay draws in — `resolveOverlayHost`, fed from the
 * provider, the nearest host and the host tree.
 *
 * Without an `OverlayProvider` it is the `hostName` given, or the root.
 */
export function useOverlayHost({ hostName, isPresented, isToast = false }: UseOverlayHostOptions): OverlayHostTarget {
	const overlay = useOptionalOverlay();
	const nearest = useNearestOverlayHost();
	const { ref, isInNativeModal } = useNativeModalProbe();
	const hosts = overlay?.hosts ?? [];

	const [held, setHeld] = useState<string | null>(null);
	const next = isPresented ? resolveFloatingHost(isToast ? null : held, hosts) : null;
	// Adjusted during render: an effect would draw one frame in the old host.
	if (next !== held) setHeld(next);

	return {
		hostName: resolveOverlayHost({
			floating: next ?? ROOT_OVERLAY_HOST,
			hasWindow: overlay?.hasWindow ?? false,
			hostName,
			isInNativeModal,
			isToast,
			nearest: nearest?.name ?? null,
		}),
		isInNativeModal,
		probeRef: ref,
	};
}
