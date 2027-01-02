/** The style keys that place a view: where it sits, how big it is, and any transform. */
const FRAME_KEYS = [
	"position",
	"top",
	"right",
	"bottom",
	"left",
	"start",
	"end",
	"inset",
	"insetBlock",
	"insetBlockEnd",
	"insetBlockStart",
	"insetInline",
	"insetInlineEnd",
	"insetInlineStart",
	"margin",
	"marginBlock",
	"marginBlockEnd",
	"marginBlockStart",
	"marginBottom",
	"marginEnd",
	"marginHorizontal",
	"marginInline",
	"marginInlineEnd",
	"marginInlineStart",
	"marginLeft",
	"marginRight",
	"marginStart",
	"marginTop",
	"marginVertical",
	"width",
	"minWidth",
	"maxWidth",
	"height",
	"minHeight",
	"maxHeight",
	"aspectRatio",
	"alignSelf",
	"display",
	"transform",
	"transformOrigin",
	"zIndex",
] as const;

/**
 * The part of a flattened overlay style that places it, without what it paints.
 *
 * The overlay's touch blocker is a sibling of the scrim, so an overlay the
 * caller insets — to leave a header usable — must inset the blocker with it.
 */
export function overlayFrame<S extends object>(style: S | null | undefined): Partial<S> {
	const keys: ReadonlySet<string> = new Set(FRAME_KEYS);
	const placed = Object.entries(style ?? {}).filter(([key]) => keys.has(key));
	return Object.fromEntries(placed) as Partial<S>;
}
