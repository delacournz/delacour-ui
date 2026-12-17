import { describe, expect, test } from "bun:test";
import { alignTickValues, isEvenlySpanned, niceAlignedDomain, tickFractions } from "./align-ticks";

describe("tickFractions", () => {
	test("places each tick along its axis, zero to one", () => {
		expect(tickFractions({ kind: "linear", domain: [0, 100] }, [0, 25, 50, 100])).toEqual([0, 0.25, 0.5, 1]);
	});

	test("measures a log axis in its own space, where the gridlines are", () => {
		const fractions = tickFractions({ kind: "log", domain: [1, 1000] }, [1, 10, 100, 1000]);
		expect(fractions.map((value) => Number(value.toFixed(6)))).toEqual([0, 0.333333, 0.666667, 1]);
	});

	test("puts every tick of a zero-width axis in the middle rather than at NaN", () => {
		expect(tickFractions({ kind: "linear", domain: [5, 5] }, [5])).toEqual([0.5]);
	});
});

describe("isEvenlySpanned", () => {
	test("holds for ticks that start and end the axis at equal steps", () => {
		expect(isEvenlySpanned([0, 0.25, 0.5, 0.75, 1])).toBe(true);
	});

	test("fails for ticks that stop short of either end", () => {
		// What an un-niced primary produces: 20/40/60 inside [13, 67].
		expect(isEvenlySpanned([0.13, 0.5, 0.87])).toBe(false);
	});

	test("fails for uneven steps and for fewer than two ticks", () => {
		expect(isEvenlySpanned([0, 0.1, 1])).toBe(false);
		expect(isEvenlySpanned([0])).toBe(false);
		expect(isEvenlySpanned([])).toBe(false);
	});
});

describe("alignTickValues", () => {
	test("puts a secondary tick at every primary tick's height", () => {
		expect(alignTickValues([0, 0.5, 1], [10, 30])).toEqual([10, 20, 30]);
	});

	test("follows a primary whose ticks stop short of its ends", () => {
		expect(alignTickValues([0.2, 0.6], [0, 50])).toEqual([10, 30]);
	});

	test("rounds away floating-point noise", () => {
		expect(alignTickValues([0.1], [0, 3])).toEqual([0.3]);
	});
});

describe("niceAlignedDomain", () => {
	test("covers the extent in exactly the given number of round steps", () => {
		expect(niceAlignedDomain([0, 3.4], 5)).toEqual([0, 5]);
		expect(niceAlignedDomain([0, 1840], 4)).toEqual([0, 2000]);
	});

	test("takes the smallest round step that still covers", () => {
		// 0.2 × 5 = 1 reaches 4.2 from 3.2, so it is not widened to 0.25 or 0.5.
		expect(niceAlignedDomain([3.2, 3.9], 5)).toEqual([3.2, 4.2]);
	});

	test("starts on a multiple of the step, below the extent", () => {
		const [lo, hi] = niceAlignedDomain([-7, 13], 4);
		expect(lo).toBeLessThanOrEqual(-7);
		expect(hi).toBeGreaterThanOrEqual(13);
		const step = (hi - lo) / 4;
		expect(Number.isInteger(lo / step)).toBe(true);
	});

	test("gives a constant series a spread rather than a zero-width axis", () => {
		const [lo, hi] = niceAlignedDomain([5, 5], 4);
		expect(lo).toBeLessThanOrEqual(5);
		expect(hi).toBeGreaterThan(lo);
	});

	test("degenerates to the extent for no intervals or a non-finite input", () => {
		expect(niceAlignedDomain([0, 3], 0)).toEqual([0, 3]);
		expect(niceAlignedDomain([Number.NaN, 3], 4)).toEqual([Number.NaN, 3]);
	});

	test("its normalised ticks are round numbers", () => {
		const [lo, hi] = niceAlignedDomain([12, 87], 5);
		const step = (hi - lo) / 5;
		expect([1, 2, 2.5, 5].some((m) => Math.abs(step / 10 ** Math.floor(Math.log10(step)) - m) < 1e-9)).toBe(true);
	});
});
