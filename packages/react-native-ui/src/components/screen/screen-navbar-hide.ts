/**
 * When a `hideOnScroll` navbar is away, decided from the scroll alone.
 *
 * Free of React Native imports, so the whole behaviour is unit-tested, and each
 * worklet is self-contained: a module helper called from one is not always
 * captured into the UI runtime. See AGENTS.md.
 */

/** Points scrolled down before the bar leaves. Longer than the way back, so a settling finger never hides it. */
export const NAVBAR_HIDE_DISTANCE = 24;

/** Points scrolled up before the bar returns. Small: it is what a reader does to ask for it. */
export const NAVBAR_SHOW_DISTANCE = 8;

export type NavbarHideInput = {
	/** Which body is scrolling. Another one arriving shows the bar. */
	bodyId: string;
	scrollY: number;
	/** 0 before the body has measured. */
	contentHeight: number;
	/** 0 before the body has measured. */
	layoutHeight: number;
	/** How far the bar slides: its height without the safe-area band. 0 before it has measured. */
	reach: number;
	/** `false` holds the bar in place: the prop is off, the bar is static, or a screen reader is on. */
	isEnabled: boolean;
};

export type NavbarHideState = {
	isHidden: boolean;
	bodyId: string;
	contentHeight: number;
	/** The last frame's scroll, corrections taken out. What the next frame is expected to continue. */
	delta: number;
	/** What the content grew by in the last frame with no move to match it. The move may be one frame late. */
	growth: number;
	/** Whether this body has moved since it arrived. Its first move is where it opens, not a scroll. */
	hasMoved: boolean;
	/** The last offset, within the range the page can rest in. */
	offset: number;
	/** Distance since the scroll last turned: positive down, negative up. */
	travel: number;
};

/** The bar shown, on a page that has not scrolled. */
export const NAVBAR_HIDE_REST: NavbarHideState = {
	bodyId: "",
	contentHeight: 0,
	delta: 0,
	growth: 0,
	hasMoved: false,
	isHidden: false,
	offset: 0,
	travel: 0,
};

/**
 * The next state for one scroll or size change.
 *
 * - **Overscroll is not a scroll.** The offset is clamped to where the page can
 *   rest, so a pull to refresh, its settle and a bounce past the end all read as
 *   standing still.
 * - **The top always has its bar.** Content starts below the bar, so hiding it
 *   within `reach` of the top would uncover an empty gap. A page that cannot
 *   scroll is always at the top.
 * - **Where a page opens is not a scroll.** A list with an `initialScrollIndex`,
 *   or a bar measured after the page has moved, jumps from 0 to its offset in one
 *   step. So a body's first move only says where it starts. A finger loses the
 *   one frame, which is a few points.
 * - **A list correcting itself is not a scroll.** When rows above the viewport
 *   turn out taller than estimated, a recycling list grows its content and moves
 *   its offset by the same amount, in one frame or the next. Rows below it grow
 *   the content too, and move nothing. The numbers alone do not say which it was,
 *   so the reading that best continues the last frame's scroll wins.
 */
export function stepNavbarHide(previous: NavbarHideState, input: NavbarHideInput): NavbarHideState {
	"worklet";
	const { bodyId, contentHeight, isEnabled, layoutHeight, reach, scrollY } = input;
	const isMeasured = contentHeight > 0 && layoutHeight > 0 && reach > 0;
	const end = isMeasured ? Math.max(0, contentHeight - layoutHeight) : 0;
	const offset = Math.min(end, Math.max(0, scrollY));

	if (bodyId !== previous.bodyId) {
		return { bodyId, contentHeight, delta: 0, growth: 0, hasMoved: false, isHidden: false, offset, travel: 0 };
	}

	const moved = offset - previous.offset;
	if (!previous.hasMoved) {
		return { ...previous, contentHeight, hasMoved: moved !== 0, isHidden: false, offset };
	}

	const grown = contentHeight - previous.contentHeight;
	let delta = moved;
	let growth = grown;
	for (const correction of [grown, grown + previous.growth]) {
		if (Math.abs(moved - correction - previous.delta) >= Math.abs(delta - previous.delta)) continue;
		delta = moved - correction;
		growth = 0;
	}

	if (!isEnabled || offset <= reach) {
		return { bodyId, contentHeight, delta, growth, hasMoved: true, isHidden: false, offset, travel: 0 };
	}

	let { isHidden, travel } = previous;
	if (delta > 0) travel = Math.max(0, travel) + delta;
	else if (delta < 0) travel = Math.min(0, travel) + delta;

	if (!isHidden && travel >= NAVBAR_HIDE_DISTANCE) isHidden = true;
	else if (isHidden && travel <= -NAVBAR_SHOW_DISTANCE) isHidden = false;

	return { bodyId, contentHeight, delta, growth, hasMoved: true, isHidden, offset, travel };
}
