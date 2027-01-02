const warned = new Set<string>();

/** One development warning per process for each `message`. */
function warnOnce(message: string): void {
	if (typeof __DEV__ === "undefined" || !__DEV__ || warned.has(message)) return;
	warned.add(message);
	console.warn(message);
}

/** A back button with nowhere to go: no `onPress`, and no `NavigationBackProvider` above it. */
export function warnBackButtonUnwired(): void {
	warnOnce(
		"[Screen] Screen.Navbar.BackButton has no onPress and no app-wide back. Pass onPress, or give DelacourProvider an onBack."
	);
}

/** `hideOnScroll` on a bar in the flow, where sliding it away would leave its space empty. */
export function warnStaticNavbarCannotHide(): void {
	warnOnce('[Screen] Screen.Navbar hideOnScroll needs placement="overlay". A static bar stays where it is.');
}
