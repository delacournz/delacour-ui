import { describe, expect, test } from "bun:test";
import { resolveAxisGutters, resolveYAxisReservation, yAxesOnSides } from "./axis-gutters";

const base = { yLabelWidths: [10, 24, 18], xLabelWidths: [30, 30, 30], fontHeight: 12 };

describe("resolveAxisGutters", () => {
	test("reserves the widest y label plus the tick padding", () => {
		expect(resolveAxisGutters({ ...base, tickPadding: 6 }).left).toBe(30);
	});

	test("reserves one line height under the plot for the x labels", () => {
		expect(resolveAxisGutters({ ...base, tickPadding: 6 }).bottom).toBe(18);
	});

	test("moves the gutter to the other side when the axis does", () => {
		const right = resolveAxisGutters({ ...base, yAxisSide: "right" });
		expect(right.left).toBeLessThan(right.right);
		const top = resolveAxisGutters({ ...base, xAxisSide: "top" });
		// The bottom keeps the y labels' half-line overhang, but loses the x
		// gutter entirely — 6 rather than 18.
		expect(top.bottom).toBe(6);
		expect(top.top).toBeGreaterThan(base.fontHeight);
	});

	test("carries the first and last x label's overhang", () => {
		// Without it the leftmost label is clipped in half by the canvas edge,
		// which reads as a rendering bug rather than a layout one.
		const gutters = resolveAxisGutters({ ...base, yLabelWidths: [], xLabelWidths: [80, 30, 80] });
		expect(gutters.left).toBe(40);
		expect(gutters.right).toBe(40);
	});

	test("takes the wider of the y gutter and the label overhang, not their sum", () => {
		const gutters = resolveAxisGutters({ ...base, yLabelWidths: [100], xLabelWidths: [20, 20], tickPadding: 6 });
		expect(gutters.left).toBe(106);
	});

	test("reserves half a line above and below for the outermost y labels", () => {
		// A y label is centred on its tick and the outermost ticks sit on the
		// plot rect's edges, so half a line escapes at each end. Without this the
		// top label is sliced by the canvas — the vertical twin of the x labels'
		// horizontal overhang.
		const gutters = resolveAxisGutters({ ...base, xLabelWidths: [], fontHeight: 12 });
		expect(gutters.top).toBe(6);
		expect(gutters.bottom).toBe(6);
	});

	test("takes the wider of the x gutter and the y overhang, not their sum", () => {
		const gutters = resolveAxisGutters({ ...base, tickPadding: 6 });
		expect(gutters.bottom).toBe(18);
	});

	test("reserves no vertical overhang when the y axis draws no labels", () => {
		expect(resolveAxisGutters({ ...base, yLabelWidths: [], xLabelWidths: [] }).top).toBe(0);
	});

	test("reserves nothing for an axis that is not drawn", () => {
		const gutters = resolveAxisGutters({ ...base, showXAxis: false, showYAxis: false });
		expect(gutters).toEqual({ left: 0, right: 0, top: 0, bottom: 0 });
	});

	test("reserves nothing when there are no labels to draw", () => {
		expect(resolveAxisGutters({ yLabelWidths: [], xLabelWidths: [], fontHeight: 12 })).toEqual({
			left: 0,
			right: 0,
			top: 0,
			bottom: 0,
		});
	});

	test("reserves the y labels on the right, and only the x overhang on the left, when the axis draws right", () => {
		const gutters = resolveAxisGutters({ ...base, yAxes: { right: { labelWidths: [10, 24, 18] } } });
		expect(gutters.right).toBe(30);
		// Nothing for the y labels on the left — only half the first x label.
		expect(gutters.left).toBe(15);
	});

	test("reserves nothing on the empty side when there are no x labels either", () => {
		const gutters = resolveAxisGutters({ ...base, xLabelWidths: [], yAxes: { right: { labelWidths: [40] } } });
		expect(gutters.left).toBe(0);
		expect(gutters.right).toBe(46);
	});

	test("reserves each side for its own labels when two axes draw on opposite sides", () => {
		const gutters = resolveAxisGutters({
			...base,
			xLabelWidths: [],
			yAxes: { left: { labelWidths: [12, 20] }, right: { labelWidths: [64, 50] } },
		});
		expect(gutters.left).toBe(26);
		expect(gutters.right).toBe(70);
	});

	test("reads each side's own tick padding, falling back to the shared one", () => {
		const gutters = resolveAxisGutters({
			...base,
			xLabelWidths: [],
			tickPadding: 4,
			yAxes: { left: { labelWidths: [20] }, right: { labelWidths: [20], tickPadding: 10 } },
		});
		expect(gutters.left).toBe(24);
		expect(gutters.right).toBe(30);
	});

	test("reserves no y space when no side has an axis", () => {
		const gutters = resolveAxisGutters({ ...base, xLabelWidths: [], yAxes: {} });
		expect(gutters).toEqual({ left: 0, right: 0, top: 0, bottom: 0 });
	});

	test("lets the per-side map win over the single-axis fields", () => {
		const gutters = resolveAxisGutters({ ...base, xLabelWidths: [], yAxes: { right: { labelWidths: [24] } } });
		// `yLabelWidths` from `base` would put 30 on the left; the map says right.
		expect(gutters.left).toBe(0);
		expect(gutters.right).toBe(30);
	});
});

describe("resolveYAxisReservation", () => {
	test("is the widest label plus the padding on each side that has an axis", () => {
		expect(resolveYAxisReservation({ left: { labelWidths: [8, 30] }, right: { labelWidths: [12] } }, 6)).toEqual({
			left: 36,
			right: 18,
		});
	});

	test("is zero for a side with no axis, and for an axis with no labels", () => {
		expect(resolveYAxisReservation({ left: { labelWidths: [] } }, 6)).toEqual({ left: 0, right: 0 });
	});
});

describe("yAxesOnSides", () => {
	const labels = { labelWidths: [20] };

	test("puts one label set on the side it names", () => {
		expect(yAxesOnSides("left", labels)).toEqual({ left: labels });
		expect(yAxesOnSides("right", labels)).toEqual({ right: labels });
	});

	test("mirrors the set onto both sides", () => {
		expect(yAxesOnSides("both", labels)).toEqual({ left: labels, right: labels });
	});

	test("puts it nowhere when the axis is not drawn", () => {
		expect(yAxesOnSides(null, labels)).toEqual({});
	});
});
