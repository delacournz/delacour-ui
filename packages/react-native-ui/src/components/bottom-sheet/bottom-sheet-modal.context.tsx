import { createContext, useContext, useEffect, useId } from "react";
import { useOptionalOverlay } from "../overlay/overlay.context";
import { isBesideApp } from "../overlay/overlay-host";

/**
 * What `BottomSheetProvider` shares so a sheet can hide the app behind it.
 *
 * `register` adds one modal sheet and returns its removal. While any is
 * registered the provider hides its children from VoiceOver and TalkBack.
 */
export type BottomSheetModalContextValue = {
	register: (id: string) => () => void;
};

export const BottomSheetModalContext = createContext<BottomSheetModalContextValue | null>(null);
BottomSheetModalContext.displayName = "DelacourUI.BottomSheet.ModalContext";

/**
 * The host the nearest `BottomSheet.Portal` teleports to, or `null` when it
 * draws where it is written.
 *
 * Only the root host and the window layer are outside the provider's children.
 * An inline sheet, or one in a host inside the app (a native modal screen),
 * draws inside them, so hiding the app would hide the sheet too.
 */
export const BottomSheetHostContext = createContext<string | null>(null);
BottomSheetHostContext.displayName = "DelacourUI.BottomSheet.HostContext";

/**
 * The id a sheet has in the overlay registry while it is over an overlay.
 *
 * The root makes it, since it has to tell its own entry from one drawn over it,
 * and it renders above the engine's context, which has the engine's own id.
 */
export const BottomSheetOverlayIdContext = createContext<string | null>(null);
BottomSheetOverlayIdContext.displayName = "DelacourUI.BottomSheet.OverlayIdContext";

/**
 * Keeps screen readers in the sheet while `isModal` is true: hides the app when
 * the sheet draws beside it, and tells the sheet's host that it is held.
 *
 * The first is a no-op without a `BottomSheetProvider` above, the second
 * without an `OverlayProvider`.
 */
export function useHoldScreenReader(isHolding: boolean): void {
	const id = useId();
	const hostName = useContext(BottomSheetHostContext);
	const isModal = isHolding && hostName !== null && isBesideApp(hostName);
	const register = useContext(BottomSheetModalContext)?.register;

	useEffect(() => {
		if (!isModal || register === undefined) return;
		return register(id);
	}, [isModal, register, id]);

	const holdHost = useOptionalOverlay()?.holdHost;
	useEffect(() => {
		if (!isHolding || hostName === null || holdHost === undefined) return;
		return holdHost(hostName);
	}, [isHolding, hostName, holdHost]);
}
