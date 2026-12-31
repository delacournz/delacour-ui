/**
 * What the scrim fixture (`src/app/e2e/scrim.tsx`) and its spec (`e2e/components/scrim.e2e.ts`) both name.
 * No React Native imports, so the spec can read it on the host.
 *
 * Every case puts a colourless scrim over the same counting row: a sheet's, one that does nothing when
 * pressed, the same with its opacity at zero, one that lets touches through, a dialog's, and the layer a popover draws with no scrim at all.
 */
export const SCRIM_CASES = ["sheet", "sheet-inert", "sheet-faded", "sheet-through", "dialog", "popover"] as const;

export type ScrimCase = (typeof SCRIM_CASES)[number];

export function isScrimCase(value: unknown): value is ScrimCase {
	return SCRIM_CASES.some((name) => name === value);
}

export const SCRIM_FIXTURE = {
	/** The row behind the scrim. Its label is its press count. */
	row: "scrim-row",
	open: "scrim-open",
	/** Inside the overlay: there while it is open. */
	close: "scrim-close",
	/** The sheet's text field, and how often it has taken focus, as text. */
	field: "scrim-field",
	focused: "scrim-focused",
} as const;
