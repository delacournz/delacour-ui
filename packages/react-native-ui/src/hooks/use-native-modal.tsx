import { type ComponentType, createContext, type ReactNode, useCallback, useContext, useState } from "react";
import type { ViewInstance } from "react-native";
import { isInsideNativeModal } from "../lib/native-modal";

export type NativeModalProbe = {
	/** Put on a view that is mounted where the answer is wanted. */
	ref: (node: ViewInstance | null) => void;
	/** Whether that view is inside a native modal. False until it has mounted. */
	isInNativeModal: boolean;
};

/**
 * Finds out whether a view is inside a native modal once it has mounted.
 *
 * The answer lands in the commit that mounted the view, before a frame is drawn,
 * and does not change after: a view never moves between a modal and the app.
 */
export function useNativeModalProbe(): NativeModalProbe {
	const [isInNativeModal, setInNativeModal] = useState(false);
	const ref = useCallback((node: ViewInstance | null) => {
		if (node !== null) setInNativeModal(isInsideNativeModal(node));
	}, []);

	return { isInNativeModal, ref };
}

export type NativeModalHostProps = {
	/** Mount a host over `children`. Off, the children keep whatever host is above. */
	isEnabled: boolean;
	/**
	 * The native modal starts here, so a host above is behind it and does not
	 * serve `children`. Off, one above is taken to be in the same modal.
	 */
	startsModal?: boolean;
	children?: ReactNode;
};

/**
 * The component that gives a native modal a place for overlays to draw, or
 * `null` with no `OverlayProvider` above.
 *
 * `OverlayProvider` supplies it and `Screen` and `ImageViewer` render it. It is
 * handed over by context so that neither of them imports `overlay/`: that folder
 * needs `react-native-teleport`, an optional peer, and an app that has a
 * `Screen` and no overlays must not have to install it.
 */
export const NativeModalHostContext = createContext<ComponentType<NativeModalHostProps> | null>(null);
NativeModalHostContext.displayName = "DelacourUI.NativeModalHostContext";

/** Wraps a native modal's content in a host for overlays, when an `OverlayProvider` is above. */
export function NativeModalHost({ children, ...props }: NativeModalHostProps): ReactNode {
	const Host = useContext(NativeModalHostContext);
	if (Host === null) return children;

	return <Host {...props}>{children}</Host>;
}
NativeModalHost.displayName = "DelacourUI.NativeModalHost";
