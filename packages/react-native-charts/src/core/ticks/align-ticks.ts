import { scaleValue } from "../scale/scale";
import type { DomainTuple, ScaleType } from "../scale/scale.types";

/** The steps a round tick interval is made of, per power of ten. */
const NICE_MULTIPLES = [1, 2, 2.5, 5, 10] as const;

/** How far two fractions may differ and still be the same gridline. */
const EPSILON = 1e-9;

/** What `tickFractions` needs of an axis: its kind and its domain, not its range. */
export type AxisSpan = {
	readonly kind: ScaleType;
	readonly domain: DomainTuple;
	readonly base?: number;
};

/**
 * Each tick's position along its axis, as a fraction from the domain's start.
 *
 * Measured through the axis' own scale onto a unit range, so a log axis'
 * ticks land where its gridlines are drawn rather than where they would be on
 * a linear one. This is what a secondary axis aligns to: the gridlines are the
 * primary's, and a secondary label belongs at the same height as one.
 */
export function tickFractions(axis: AxisSpan, values: readonly number[]): number[] {
	const unit =
		axis.kind === "log"
			? { kind: "log" as const, domain: axis.domain, range: [0, 1] as const, base: axis.base ?? 10 }
			: { kind: axis.kind, domain: axis.domain, range: [0, 1] as const };
	return values.map((value) => scaleValue(unit, value));
}

/**
 * Whether ticks start the axis, end it, and step evenly between.
 *
 * Only then can a secondary axis be given round numbers of its own: a niced
 * linear primary ticks `0, 20, … 100` across exactly `[0, 100]`, and a
 * secondary niced to the same number of intervals lands a round label on every
 * one of those gridlines. Anything else — an un-niced primary, a log axis —
 * gets its fractions mapped straight across instead.
 */
export function isEvenlySpanned(fractions: readonly number[]): boolean {
	if (fractions.length < 2) return false;
	const first = fractions[0] as number;
	const last = fractions[fractions.length - 1] as number;
	if (Math.abs(first) > EPSILON || Math.abs(last - 1) > EPSILON) return false;
	const step = 1 / (fractions.length - 1);
	return fractions.every((fraction, index) => Math.abs(fraction - index * step) < EPSILON);
}

/**
 * The secondary values at the primary's tick fractions.
 *
 * The general case of `normalizeTickCount`: same fractions, so same pixels, so
 * one set of gridlines — whatever the primary's ticks look like. The labels
 * are whatever the fractions make of the secondary domain, rounded to twelve
 * significant figures so `0.30000000000000004` prints as `0.3`.
 */
export function alignTickValues(fractions: readonly number[], domain: DomainTuple): number[] {
	const span = domain[1] - domain[0];
	return fractions.map((fraction) => roundNoise(domain[0] + fraction * span));
}

/**
 * The tightest domain over `extent` made of exactly `intervals` round steps.
 *
 * A secondary axis has to tick at the primary's count, or its labels sit
 * between gridlines. Dividing its own data extent by that count gives
 * gridlines at `0, 0.68, 1.36…`; choosing the step first — the smallest of
 * 1, 2, 2.5 or 5 × 10ⁿ that covers the extent from a multiple of itself —
 * gives `0, 1, 2…` on the same lines. The domain grows a little; the labels
 * become readable. That is the trade every dual-axis chart makes.
 *
 * A constant series is spread over one step of its own magnitude rather than
 * left zero-width. A non-finite extent or no intervals returns the extent
 * unchanged, for the caller's own guard to handle.
 */
export function niceAlignedDomain(extent: DomainTuple, intervals: number): DomainTuple {
	const [lo, hi] = extent;
	if (!(intervals >= 1) || !Number.isFinite(lo) || !Number.isFinite(hi)) return extent;

	const span = hi - lo;
	const width = span > 0 ? span : Math.abs(lo) || 1;
	let exponent = Math.floor(Math.log10(width / intervals));

	// Two decades always suffice: the largest multiple of one decade is the
	// smallest of the next, and a step of 10ⁿ⁺¹ covers anything 10ⁿ nearly did.
	for (let decade = 0; decade < 3; decade += 1, exponent += 1) {
		for (const multiple of NICE_MULTIPLES) {
			const step = roundNoise(multiple * 10 ** exponent);
			const start = roundNoise(Math.floor(lo / step + EPSILON) * step);
			const end = roundNoise(start + intervals * step);
			if (end >= hi - EPSILON * step && (span > 0 || end > start)) return [start, end];
		}
	}
	return extent;
}

function roundNoise(value: number): number {
	return Number(value.toPrecision(12));
}
