import { SHEET_STATE, type SheetState } from "../sheet.types";

/**
 * Whether a scrollable inside the sheet is pinned in place.
 *
 * Below the highest snap point a drag on the list moves the sheet, not the rows,
 * so the list is held at its lock offset every frame. At the highest snap point
 * and beyond it scrolls. With the content pan disabled there is nothing else
 * the drag could do, so the list is never locked.
 */
export function shouldLockScroll(state: SheetState, enableContentPan: boolean): boolean {
	"worklet";
	if (!enableContentPan) return false;
	return state !== SHEET_STATE.EXTENDED && state !== SHEET_STATE.OVER_EXTENDED && state !== SHEET_STATE.FILL;
}

export type ContentPanInput = {
	/** `shouldLockScroll` right now. */
	locked: boolean;
	/** The scrollable's offset; negative when bounced past the top. */
	contentOffsetY: number;
	/** The pan's translation this gesture; positive is downward. */
	translationY: number;
};

/**
 * Whether the content pan should move the sheet rather than let the list
 * scroll: always while locked, and at the top of an unlocked list only when
 * the finger is pulling down. Everything else is the list's.
 */
export function contentPanDrivesSheet(input: ContentPanInput): boolean {
	"worklet";
	if (input.locked) return true;
	return input.contentOffsetY <= 0 && input.translationY > 0;
}

/** What `ScrollView` turns its two named rates into, per platform. */
const DECELERATION_RATES = {
	android: { fast: 0.9, normal: 0.985 },
	ios: { fast: 0.99, normal: 0.998 },
} as const;

/**
 * A scroll view's `decelerationRate` as the number its native view takes.
 *
 * React Native's `ScrollView` converts the names, but an animated prop goes to
 * the native view directly and skips it: iOS ignores the string, and Android's
 * setter throws a `ClassCastException` that takes the app down.
 */
export function resolveDecelerationRate(rate: "fast" | "normal" | number, isAndroid: boolean): number {
	return typeof rate === "number" ? rate : DECELERATION_RATES[isAndroid ? "android" : "ios"][rate];
}
