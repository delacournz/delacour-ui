import type { ChartBounds, ChartOrientation, ChartSize } from "../chart.types";
import { makeScale } from "../scale/make-scale";
import type { DomainTuple, RangeTuple, ScaleDescriptor, ScaleType } from "../scale/scale.types";
import {
	resolveAxisGutters,
	type YAxisLabelSet,
	type YAxisPlacement,
	type YAxisReservations,
	type YAxisSide,
	yAxesOnSides,
} from "../text/axis-gutters";
import { alignTickValues, isEvenlySpanned, niceAlignedDomain, tickFractions } from "../ticks/align-ticks";
import { buildTicks } from "../ticks/build-ticks";
import type { ChartTick } from "../ticks/tick.types";
import { normalizeTickCount } from "../ticks/tick-count";
import type { SidedNumber } from "../util/sided-number";
import { getChartBounds } from "./chart-bounds";
import { resolveDomain } from "./domain";

/**
 * Something per axis role, picked out of something per canvas axis.
 *
 * A chart has a category axis and a value axis; the canvas has x and y.
 * Vertical maps category to x; horizontal maps it to y. Every place that
 * would otherwise write `horizontal ? y : x` goes through here, so the swap
 * is made in one spot and cannot be made in one direction only.
 */
export function pickAxisRoles<T>(x: T, y: T, orientation: ChartOrientation): { category: T; value: T } {
	return orientation === "horizontal" ? { category: y, value: x } : { category: x, value: y };
}

/** The inverse of `pickAxisRoles`: per role back onto the canvas axes. */
export function placeAxisRoles<T>(category: T, value: T, orientation: ChartOrientation): { x: T; y: T } {
	return orientation === "horizontal" ? { x: value, y: category } : { x: category, y: value };
}

/**
 * The canvas range each role maps into.
 *
 * Values always grow away from the origin corner: up the y axis, or right
 * along x. Categories run left to right, or **top to bottom** when horizontal
 * — so the first row is the top one, as in a table, and the category
 * positions ascend, which the scrub's binary search requires.
 */
export function axisRanges(
	outer: ChartBounds,
	orientation: ChartOrientation
): { category: RangeTuple; value: RangeTuple } {
	return orientation === "horizontal"
		? { category: [outer.top, outer.bottom], value: [outer.left, outer.right] }
		: { category: [outer.left, outer.right], value: [outer.bottom, outer.top] };
}

/** What one axis decided before anything was measured. */
export type AxisPlan = {
	readonly domain: DomainTuple;
	readonly kind: ScaleType;
	readonly tickValues: readonly number[];
	readonly labels: readonly string[];
};

export type ChartPlan = {
	readonly x: AxisPlan;
	readonly y: AxisPlan;
	/** A second value scale up the canvas' y axis, for the series bound to it. Vertical charts only. */
	readonly secondaryY?: AxisPlan;
};

export type PlanAxisOptions = {
	readonly domain: DomainTuple;
	readonly kind: ScaleType;
	readonly range: readonly [number, number];
	readonly tickCount: number;
	/** Explicit values, instead of generating any. */
	readonly tickValues?: readonly number[];
	readonly format: (value: number, index: number) => string;
	readonly show: boolean;
	readonly nice?: boolean;
};

/**
 * Pass one: what an axis will say, decided against the whole canvas.
 *
 * The tick *values* are chosen here and never chosen again. That is what
 * breaks the measure/gutter cycle — label width sets the gutter, the gutter
 * sets the plot rect, and the plot rect would set the tick count, which is a
 * loop. Fixing the values after one look at the full canvas means the second
 * pass moves positions only, and there is nothing left to iterate.
 */
export function planAxis(options: PlanAxisOptions): AxisPlan {
	const scale = makeScale({
		kind: options.kind,
		domain: options.domain,
		range: options.range,
		// Nice to the count this axis will actually tick at, not to d3's default
		// of ten. `[28, 91]` niced at ten rounds to `[25, 95]`, and four ticks
		// across that lands on 40/60/80 — three labels, neither of them at an
		// end of the axis. Niced at four it rounds to `[20, 100]` and ticks
		// 20/40/60/80/100, which both ends and every gridline agree with.
		nice: options.nice === true ? options.tickCount : options.nice,
	});

	const ticks = buildTicks(scale, { values: options.tickValues, count: options.tickCount });
	const tickValues = ticks.map((tick) => tick.value);

	return {
		domain: scale.domain,
		kind: options.kind,
		tickValues,
		labels: options.show ? tickValues.map((value, index) => options.format(value, index)) : [],
	};
}

export type PlanSecondaryAxisOptions = {
	/** The primary value axis' plan. Its ticks are the gridlines this axis labels. */
	readonly primary: AxisPlan;
	/** Every value of every series bound to this axis. */
	readonly values: Iterable<number | null | undefined>;
	/** Explicit bounds; either end may be omitted to keep the data's own. */
	readonly domain?: readonly [number | undefined, number | undefined];
	/** Extra span at each end, as a fraction of the measured extent. */
	readonly padding?: number;
	readonly includeZero?: boolean;
	/** Explicit values, instead of aligning any. They will not meet the primary's gridlines. */
	readonly tickValues?: readonly number[];
	readonly format: (value: number, index: number) => string;
	readonly show: boolean;
	/** Round the domain out so the aligned ticks are round numbers too. */
	readonly nice?: boolean;
};

/**
 * Pass one for a secondary value axis: its own domain, the primary's gridlines.
 *
 * The secondary measures only the series bound to it — that is the point of a
 * second scale — but it never chooses its own tick positions. It ticks where
 * the primary does, at the same fractions of the axis, so the chart has one
 * set of gridlines and every secondary label sits on one of them.
 *
 * When the primary's ticks run evenly from end to end — a niced linear axis —
 * and the caller pinned no bound, the secondary domain is niced to the same
 * number of intervals (`niceAlignedDomain`) and its labels come out round as
 * well. Otherwise the primary's fractions are mapped across the measured
 * domain as they stand: aligned gridlines, labels that may not be round.
 */
export function planSecondaryAxis(options: PlanSecondaryAxisOptions): AxisPlan {
	const { primary } = options;
	const measured = resolveDomain({
		values: options.values,
		domain: options.domain,
		padding: options.padding,
		includeZero: options.includeZero,
	});

	const resolved = ((): { domain: DomainTuple; tickValues: readonly number[] } => {
		if (options.tickValues !== undefined) return { domain: measured, tickValues: options.tickValues };
		const fractions = tickFractions(primary, primary.tickValues);
		const pinned = options.domain?.[0] !== undefined || options.domain?.[1] !== undefined;
		if (options.nice === true && !pinned && isEvenlySpanned(fractions)) {
			const domain = niceAlignedDomain(measured, fractions.length - 1);
			return { domain, tickValues: normalizeTickCount(domain, fractions.length) };
		}
		return { domain: measured, tickValues: alignTickValues(fractions, measured) };
	})();

	return {
		domain: resolved.domain,
		kind: "linear",
		tickValues: resolved.tickValues,
		labels: options.show ? resolved.tickValues.map((value, index) => options.format(value, index)) : [],
	};
}

export type PlaceYAxesInput = {
	readonly plan: ChartPlan;
	readonly side: YAxisPlacement;
	readonly showPrimary: boolean;
	readonly primary: YAxisLabelSet;
	readonly secondary: YAxisLabelSet;
	readonly showSecondary: boolean;
};

/**
 * Which side each y axis draws on, and the labels each side reserves for.
 *
 * The y labels reserve their width on the side they draw on, and only there.
 * A secondary axis takes the side opposite the primary — and the right when
 * the primary mirrors onto both, which then keeps only its left column.
 */
export function placeYAxes(input: PlaceYAxesInput): {
	yAxes: YAxisReservations;
	primarySide: YAxisPlacement;
	secondarySide: YAxisSide;
} {
	const hasSecondary = input.plan.secondaryY !== undefined;
	const primarySide: YAxisPlacement = hasSecondary && input.side === "both" ? "left" : input.side;
	const secondarySide: YAxisSide = primarySide === "right" ? "left" : "right";
	const primaryYAxes = yAxesOnSides(input.showPrimary ? primarySide : null, input.primary);
	const yAxes =
		hasSecondary && input.showSecondary ? { ...primaryYAxes, [secondarySide]: input.secondary } : primaryYAxes;
	return { yAxes, primarySide, secondarySide };
}

/** The resolved frame: where the plot sits and what maps into it. */
export type ChartFrame = {
	readonly bounds: ChartBounds;
	readonly xScale: ScaleDescriptor;
	readonly yScale: ScaleDescriptor;
	readonly xTicks: readonly ChartTick[];
	readonly yTicks: readonly ChartTick[];
	/** The secondary value scale, over the same pixels as `yScale`; `null` without one. */
	readonly secondaryYScale: ScaleDescriptor | null;
	readonly secondaryYTicks: readonly ChartTick[];
};

export type ResolveChartFrameOptions = {
	readonly canvas: ChartSize;
	readonly padding?: SidedNumber;
	readonly plan: ChartPlan;
	/** Measured advance widths of the x labels, in the plan's order. */
	readonly xLabelWidths: readonly number[];
	/** Measured widths of the y labels; used only when `yAxes` is not given. */
	readonly yLabelWidths: readonly number[];
	/**
	 * The y axes, per side, each with its own measured labels. When given, it
	 * decides which side reserves y-label space — a right-hand axis reserves on
	 * the right, two axes on opposite sides reserve both. Without it the y
	 * labels reserve on the left, which is `yLabelWidths` and `showYAxis`.
	 */
	readonly yAxes?: YAxisReservations;
	readonly lineHeight: number;
	readonly showXAxis: boolean;
	readonly showYAxis: boolean;
	/**
	 * Which canvas axis holds the categories. The frame builds the scales, so
	 * it has to know: a horizontal chart's y range runs top to bottom for the
	 * categories, where a vertical chart's runs bottom to top for the values.
	 */
	readonly orientation?: ChartOrientation;
};

/**
 * Pass two: gutters from the measurements, then the plot rect and the scales.
 *
 * The domains come from the plan rather than being re-derived, so a `nice()`
 * applied in pass one is not applied twice, and the two passes cannot disagree
 * about what the axis covers.
 */
export function resolveChartFrame(options: ResolveChartFrameOptions): ChartFrame {
	const { canvas, padding, plan } = options;

	const gutters = resolveAxisGutters({
		xLabelWidths: options.xLabelWidths,
		yAxes: options.yAxes ?? (options.showYAxis ? { left: { labelWidths: options.yLabelWidths } } : {}),
		fontHeight: options.lineHeight,
		showXAxis: options.showXAxis,
	});

	const bounds = getChartBounds(canvas, padding, gutters);

	const orientation = options.orientation ?? "vertical";
	const byRole = axisRanges(bounds, orientation);
	const ranges = placeAxisRoles(byRole.category, byRole.value, orientation);
	const xScale = makeScale({ kind: plan.x.kind, domain: plan.x.domain, range: ranges.x });
	const yScale = makeScale({ kind: plan.y.kind, domain: plan.y.domain, range: ranges.y });

	const secondary = plan.secondaryY;
	const secondaryYScale =
		secondary === undefined ? null : makeScale({ kind: secondary.kind, domain: secondary.domain, range: ranges.y });

	return {
		bounds,
		xScale,
		yScale,
		xTicks: buildTicks(xScale, { values: plan.x.tickValues, count: plan.x.tickValues.length }),
		yTicks: buildTicks(yScale, { values: plan.y.tickValues, count: plan.y.tickValues.length }),
		secondaryYScale,
		secondaryYTicks:
			secondary === undefined || secondaryYScale === null
				? []
				: buildTicks(secondaryYScale, { values: secondary.tickValues, count: secondary.tickValues.length }),
	};
}
