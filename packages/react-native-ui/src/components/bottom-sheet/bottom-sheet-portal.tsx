import {
	type BottomSheetPortalProps,
	BottomSheet as Headless,
	useBottomSheetInternal,
	useOptionalBottomSheetHostName,
} from "@delacour/react-native-bottom-sheet";
import { type ReactElement, useContext, useEffect, useLayoutEffect, useMemo } from "react";
import type { ViewInstance } from "react-native";
import { composeRefs } from "../../lib/compose-refs";
import { OverlayHostContext, type OverlayHostContextValue, useOptionalOverlay } from "../overlay/overlay.context";
import { isBesideApp, ROOT_OVERLAY_HOST } from "../overlay/overlay-host";
import { zIndexOfOverlay } from "../overlay/overlay-registry";
import { useOverlayHost } from "../overlay/use-overlay-host";
import { BottomSheetHostContext, BottomSheetOverlayIdContext } from "./bottom-sheet-modal.context";

export type SheetHostQuery = {
	hostName: string | undefined;
	/** The nearest `BottomSheet.Host`, `"root"` with none, or `null` without a `BottomSheetProvider`. */
	nearest: string | null;
};

/**
 * The host the sheet was told to draw in: its own `hostName`, or a
 * `BottomSheet.Host` above it. `undefined` leaves the choice to the overlay
 * layer, which knows about native modals.
 */
export function explicitSheetHost({ hostName, nearest }: SheetHostQuery): string | undefined {
	return hostName ?? (nearest === null || nearest === ROOT_OVERLAY_HOST ? undefined : nearest);
}

/**
 * The engine's portal, plus where the overlay layer says it draws.
 *
 * A sheet with a `hostName`, or under a `BottomSheet.Host`, or `inline`, draws
 * where the engine puts it. Any other follows the rule every overlay does: the
 * nearest `Overlay.Host` — `Screen` mounts one inside a native modal — else the
 * one over the topmost native modal, else the root.
 *
 * **A sheet opened while a dialog or popover is up joins the overlay z-order**,
 * over what it was opened from. The engine numbers sheets from 1 and every
 * overlay from 1000, so on its own the sheet would draw behind the dialog.
 */
export function BottomSheetPortal({
	hostName,
	inline = false,
	ref,
	style,
	...props
}: BottomSheetPortalProps): ReactElement {
	const { presented, isModal, sheetId } = useBottomSheetInternal();
	const nearest = useOptionalBottomSheetHostName();
	const overlay = useOptionalOverlay();
	const outerHost = useContext(OverlayHostContext);
	const isTeleported = !inline && nearest !== null;
	const explicit = explicitSheetHost({ hostName, nearest });
	const target = useOverlayHost({ hostName: explicit, isPresented: presented });
	const destination = isTeleported ? target.hostName : null;

	const overlayId = useContext(BottomSheetOverlayIdContext) ?? sheetId;
	const presentAbove = overlay?.presentAbove;
	const dismissed = overlay?.dismissed;
	useLayoutEffect(() => {
		if (!presented || destination === null || presentAbove === undefined || dismissed === undefined) return;
		presentAbove(overlayId, !isBesideApp(destination), destination);
		return () => dismissed(overlayId);
	}, [presented, destination, presentAbove, dismissed, overlayId]);

	// A sheet that is closing, or that never held the screen, is not what a screen reader is kept in.
	const exiting = overlay?.exiting;
	const isStacked = overlay?.state.open.some((entry) => entry.id === overlayId) ?? false;
	useEffect(() => {
		if (isStacked) exiting?.(overlayId, !isModal);
	}, [exiting, isStacked, overlayId, isModal]);

	const zIndex = isStacked && overlay !== null ? zIndexOfOverlay(overlay.state, overlayId) : null;

	// A dialog opened from a sheet in the caller's own host inside a native modal
	// follows the sheet there. Any other host is under that sheet, or behind the modal.
	const ownHost = isTeleported && target.isInNativeModal ? explicit : undefined;
	const sheetHost = useMemo<OverlayHostContextValue | null>(
		() => (ownHost === undefined ? outerHost : { name: ownHost }),
		[ownHost, outerHost]
	);
	const { probeRef } = target;
	const frameRef = useMemo(() => composeRefs<ViewInstance>(probeRef, ref), [probeRef, ref]);

	return (
		<BottomSheetHostContext.Provider value={destination}>
			<OverlayHostContext.Provider value={sheetHost}>
				<Headless.Portal
					{...props}
					hostName={destination ?? hostName}
					inline={inline}
					ref={frameRef}
					style={zIndex === null ? style : [style, { zIndex }]}
				/>
			</OverlayHostContext.Provider>
		</BottomSheetHostContext.Provider>
	);
}
BottomSheetPortal.displayName = "DelacourUI.BottomSheet.Portal";
