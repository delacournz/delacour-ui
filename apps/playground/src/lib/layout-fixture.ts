/**
 * What the layout fixture (`src/app/e2e/layout.tsx`) and its spec (`e2e/components/layout.e2e.ts`) both name:
 * the cases, and the ids a case draws. No React Native imports, so the spec can read it on the host.
 */
export const LAYOUT_CASES = ["tabs", "tabs-scroll", "tabs-swipe", "calendar", "textarea", "group-textarea"] as const;

export type LayoutCase = (typeof LAYOUT_CASES)[number];

export function isLayoutCase(value: unknown): value is LayoutCase {
	return LAYOUT_CASES.some((name) => name === value);
}

export const LAYOUT_FIXTURE = {
	/** The bar's sliding indicator, exposed to the accessibility tree so a spec can read its frame. */
	indicator: "layout-indicator",
	/** Widens the first tab, which moves every tab after it and changes the size of none of them. */
	widen: "layout-widen",
	/** Selects the second tab at the next touch on the panels: a tab change grabbed mid-spring. */
	arm: "layout-arm",
	/** The selected value, as text. */
	selected: "layout-selected",
	/** The first panel's button, and its press count in its label. */
	panelButton: "layout-panel-button",
	panel: "layout-panel",
	calendar: "layout-calendar",
	/** An uncontrolled growing `Textarea`, and the button that changes its text colour. */
	growingField: "layout-growing-field",
	recolour: "layout-recolour",
	/** A growing `Textarea` in an `Input.Group`, the button beside it and the one in the block under it. */
	groupField: "layout-group-field",
	groupRowButton: "layout-group-row-button",
	groupBlockButton: "layout-group-block-button",
	tab: (value: string) => `layout-tab-${value}`,
} as const;

/** The scrolling bar's tabs, and the one it opens on, which starts past the right edge. */
export const LAYOUT_SECTIONS = Array.from({ length: 12 }, (_, index) => `section-${index + 1}`);
export const LAYOUT_INITIAL_SECTION = "section-9";

/** The year the calendar opens on, far enough down its list to need the scroll. */
export const LAYOUT_YEAR = 2026;

/** The most lines the uncontrolled `Textarea` grows to. */
export const LAYOUT_GROWING_MAX_ROWS = 5;

/** The most lines the grouped `Textarea` grows to. */
export const LAYOUT_MAX_ROWS = 6;
