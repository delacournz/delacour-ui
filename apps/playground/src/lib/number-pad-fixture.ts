/**
 * What the number pad fixture (`src/app/e2e/number-pad.tsx`) and its spec
 * (`e2e/components/number-pad.e2e.ts`) both name. It imports nothing, so the spec can read it on the host.
 */
export const NUMBER_PAD_FIXTURE = {
	/** The value, between brackets, so an empty one is still text. */
	value: "pad-value",
	/** The pad, whose keys are `pad-<value>` and `pad-backspace`. */
	pad: "pad",
	/** Fills the value with {@link NUMBER_PAD_LONG_VALUE}. */
	fill: "pad-fill",
	clear: "pad-clear",
	/** Which end of the touch the pad types on now, and the two buttons that set it. */
	mode: "pad-mode",
	release: "pad-release",
	pressIn: "pad-press-in",
} as const;

export const NUMBER_PAD_LONG_VALUE = "5550100555010055501005550100";

/** A medium key's height in points, which gives a spec the screen's density. */
export const NUMBER_PAD_KEY_POINTS = 64;
