import { createContext, type ReactElement, type ReactNode, useCallback, useContext, useRef } from "react";

const NavigationBackContext = createContext<(() => void) | undefined>(undefined);

export type NavigationBackProviderProps = {
	/** Goes back one screen: `() => router.back()`. Leave it out to pass an enclosing provider's through. */
	onBack?: () => void;
	children: ReactNode;
};

/**
 * Tells every back control beneath it how the app goes back, so a screen does not
 * wire its router into each one.
 *
 * This library imports no router, so the app hands its own over once.
 * `DelacourProvider` mounts this from its `onBack`; mount it by hand to give a
 * part of the app another way back, such as a flow inside a modal.
 *
 * An inline handler is fine: consumers hold a stable function that calls the
 * latest one, and a new handler re-renders none of them.
 */
export function NavigationBackProvider({ onBack, children }: NavigationBackProviderProps): ReactElement {
	const enclosing = useContext(NavigationBackContext);
	const latest = useRef(onBack);
	latest.current = onBack;
	const goBack = useCallback(() => latest.current?.(), []);

	return (
		<NavigationBackContext.Provider value={onBack ? goBack : enclosing}>{children}</NavigationBackContext.Provider>
	);
}
NavigationBackProvider.displayName = "DelacourUI.NavigationBackProvider";

/** How the app goes back, or `undefined` when nothing above says. */
export function useNavigationBack(): (() => void) | undefined {
	return useContext(NavigationBackContext);
}
