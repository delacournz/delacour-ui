/**
 * The arithmetic for whatever covers the bottom of the screen: the safe area, a
 * bar floating over it, and the keyboard.
 *
 * Every reader derives its number from {@link resolveBottomObstruction}, so a
 * footer and the content clearing it cannot disagree about where the bar ends.
 *
 * Every function is a worklet and imports nothing, so it runs in an animated
 * style and in a plain unit test.
 */

/**
 * Where content's bottom edge is with the keyboard closed, in points above the
 * bottom of the screen.
 *
 * A bar's height already includes the safe area it stands on, so this is the
 * larger of the two and never their sum. It also means a bar that slides away
 * leaves content on the safe area rather than on the screen edge.
 */
export function resolveBottomEdge(state: {
	/** What the bar occupies, measured from the bottom of the screen. 0 for no bar. */
	bottomInset: number;
	/** `useSafeAreaInsets().bottom`. */
	safeAreaBottom: number;
}): number {
	"worklet";
	return Math.max(state.bottomInset, state.safeAreaBottom);
}

/**
 * How much of the screen's bottom is covered, in any keyboard state.
 *
 * The bar is behind an open keyboard, not under it, so the two are not added:
 * the result runs from `bottomEdge` to the keyboard's height as it opens. A
 * keyboard shorter than the bar (the shortcut strip of a hardware keyboard)
 * covers nothing the bar did not, and the result stays on the bar.
 */
export function resolveBottomObstruction(state: {
	/** {@link resolveBottomEdge}. */
	bottomEdge: number;
	/** Negative while the keyboard is open, as `useReanimatedKeyboardAnimation` reports it. */
	keyboardHeight: number;
	/** 0 closed through 1 open. */
	keyboardProgress: number;
}): number {
	"worklet";
	return state.bottomEdge + Math.max(0, -state.keyboardHeight - state.keyboardProgress * state.bottomEdge);
}
