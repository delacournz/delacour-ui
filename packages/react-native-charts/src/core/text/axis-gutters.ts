import type { ChartGutters } from "../geometry/chart-bounds";

/** The side of the plot a y axis draws its labels on. */
export type YAxisSide = "left" | "right";

/** Where a y axis draws: one side, or mirrored onto both. */
export type YAxisPlacement = YAxisSide | "both";

/** One y axis' labels, as the gutter on its side sees them. */
export type YAxisLabelSet = {
	/** Measured widths of the axis' labels, in points. */
	readonly labelWidths: readonly number[];
	/** Space between a label and the plot rect. Falls back to the input's `tickPadding`. */
	readonly tickPadding?: number;
};

/**
 * The y axes a chart draws, keyed by the side each draws on.
 *
 * A side with no entry reserves nothing for y labels. A primary axis on the
 * left and a secondary on the right are two entries, each measured for its
 * own labels — which is why this is a map of label sets and not a side flag.
 */
export type YAxisReservations = {
	readonly left?: YAxisLabelSet;
	readonly right?: YAxisLabelSet;
};

/** Space reserved beside the plot for y labels, per side, in points. */
export type YAxisReservation = { readonly left: number; readonly right: number };

export type AxisGutterInput = {
	/**
	 * The y axes, per side. When given it replaces `yLabelWidths`,
	 * `showYAxis` and `yAxisSide`.
	 */
	readonly yAxes?: YAxisReservations;
	/**
	 * Measured widths of the y-axis labels, in points.
	 * @deprecated Pass `yAxes`, which says which side each axis draws on.
	 */
	readonly yLabelWidths?: readonly number[];
	/** Measured widths of the x-axis labels, in points. */
	readonly xLabelWidths: readonly number[];
	/** Line height of the axis font. */
	readonly fontHeight: number;
	/** Space between a label and the plot rect. */
	readonly tickPadding?: number;
	readonly showXAxis?: boolean;
	/** @deprecated Pass `yAxes`; an absent side is a hidden axis. */
	readonly showYAxis?: boolean;
	/** @deprecated Pass `yAxes`. */
	readonly yAxisSide?: YAxisSide;
	readonly xAxisSide?: "top" | "bottom";
};

const DEFAULT_TICK_PADDING = 6;

/**
 * How much room the axes need outside the plot rect.
 *
 * This is the second half of a two-pass layout, and the reason it is only two
 * passes. Label width sets the gutter, the gutter sets the plot rect, and the
 * plot rect sets how many ticks fit — a cycle. It is broken by computing the
 * tick *values* against the whole canvas first, measuring those, and then
 * moving only the scale's range. The values never change, so the layout is a
 * pure function of the measurements and never oscillates.
 *
 * The horizontal gutters also carry the first and last x label's overhang.
 * Without it a "Jan 2026" under the leftmost tick is clipped in half by the
 * canvas edge, which reads as a rendering bug rather than a layout one.
 *
 * The y labels reserve space only on the side their axis draws on. Reserving
 * on the left whatever the side left a right-hand axis's labels clipped by
 * the canvas and an empty strip where nothing was drawn.
 */
export function resolveAxisGutters(input: AxisGutterInput): ChartGutters {
	const padding = input.tickPadding ?? DEFAULT_TICK_PADDING;
	const showX = input.showXAxis ?? true;
	const labels = showX ? input.xLabelWidths : [];

	const y = resolveYAxisReservation(input.yAxes ?? legacyYAxes(input), padding);
	const xGutter = labels.length === 0 ? 0 : input.fontHeight + padding;

	const overhangLeft = (labels[0] ?? 0) / 2;
	const overhangRight = (labels[labels.length - 1] ?? 0) / 2;

	const xOnBottom = (input.xAxisSide ?? "bottom") === "bottom";

	// A y label is centred on its tick, and the outermost ticks sit exactly on
	// the plot rect's edges — so half a line escapes at the top and half at the
	// bottom. Without this the first and last labels are sliced by the canvas,
	// which is the vertical twin of the x labels' horizontal overhang.
	const yOverhang = y.left === 0 && y.right === 0 ? 0 : input.fontHeight / 2;

	return {
		left: Math.max(y.left, overhangLeft),
		right: Math.max(y.right, overhangRight),
		top: Math.max(xOnBottom ? 0 : xGutter, yOverhang),
		bottom: Math.max(xOnBottom ? xGutter : 0, yOverhang),
	};
}

/**
 * The room each side's y labels need: the widest label plus its padding, or
 * nothing for a side with no axis or an axis with no labels.
 */
export function resolveYAxisReservation(
	yAxes: YAxisReservations,
	defaultTickPadding: number = DEFAULT_TICK_PADDING
): YAxisReservation {
	return {
		left: sideReservation(yAxes.left, defaultTickPadding),
		right: sideReservation(yAxes.right, defaultTickPadding),
	};
}

/**
 * One label set placed on the side(s) an axis draws on; `null` is an axis
 * that is not drawn and reserves nothing.
 */
export function yAxesOnSides(placement: YAxisPlacement | null, labels: YAxisLabelSet): YAxisReservations {
	if (placement === null) return {};
	if (placement === "both") return { left: labels, right: labels };
	return placement === "left" ? { left: labels } : { right: labels };
}

function sideReservation(labels: YAxisLabelSet | undefined, defaultTickPadding: number): number {
	if (labels === undefined) return 0;
	const width = widest(labels.labelWidths);
	return width === 0 ? 0 : width + (labels.tickPadding ?? defaultTickPadding);
}

/** The single-axis fields, read as the per-side map they describe. */
function legacyYAxes(input: AxisGutterInput): YAxisReservations {
	if (input.showYAxis === false) return {};
	return yAxesOnSides(input.yAxisSide ?? "left", { labelWidths: input.yLabelWidths ?? [] });
}

function widest(widths: readonly number[]): number {
	let max = 0;
	for (const width of widths) {
		if (Number.isFinite(width) && width > max) max = width;
	}
	return max;
}
