import { describe, expect, test } from "bun:test";
import type { ScaleDescriptor } from "../scale/scale.types";
import { resolveYAxisBinding, valueScaleOf } from "./value-axis";

const xScale: ScaleDescriptor = { kind: "linear", domain: [0, 2], range: [0, 200] };
const yScale: ScaleDescriptor = { kind: "linear", domain: [0, 100], range: [100, 0] };
const secondaryYScale: ScaleDescriptor = { kind: "linear", domain: [0, 5], range: [100, 0] };

describe("resolveYAxisBinding", () => {
	test("binds every key to the primary axis by default", () => {
		expect(resolveYAxisBinding({ yKeys: ["a", "b"] })).toEqual({ a: "primary", b: "primary" });
	});

	test("binds the named keys to the secondary axis", () => {
		expect(resolveYAxisBinding({ yKeys: ["a", "b"], secondaryKeys: ["b"] })).toEqual({ a: "primary", b: "secondary" });
	});

	test("ignores a secondary key the chart does not plot", () => {
		expect(resolveYAxisBinding({ yKeys: ["a"], secondaryKeys: ["z"] })).toEqual({ a: "primary" });
	});

	test("throws for a stacked key on the secondary axis, by name", () => {
		// A stack's running totals are one domain; half of it on another scale
		// would draw segments that do not meet.
		expect(() => resolveYAxisBinding({ yKeys: ["a", "b"], secondaryKeys: ["b"], stackKeys: ["a", "b"] })).toThrow(
			/"b"/
		);
	});

	test("throws for a secondary axis on a horizontal chart", () => {
		expect(() => resolveYAxisBinding({ yKeys: ["a"], secondaryKeys: ["a"], orientation: "horizontal" })).toThrow(
			/horizontal/
		);
	});
});

describe("valueScaleOf", () => {
	const chart = {
		xScale,
		yScale,
		secondaryYScale,
		yAxisOf: { a: "primary", b: "secondary" } as const,
		orientation: "vertical" as const,
	};

	test("is the primary value scale for a primary key, or no key", () => {
		expect(valueScaleOf(chart, "a")).toBe(yScale);
		expect(valueScaleOf(chart, undefined)).toBe(yScale);
	});

	test("is the secondary scale for a key bound to it", () => {
		expect(valueScaleOf(chart, "b")).toBe(secondaryYScale);
	});

	test("asks by role on a horizontal chart", () => {
		expect(valueScaleOf({ ...chart, orientation: "horizontal", yAxisOf: {} }, "a")).toBe(xScale);
	});

	test("falls back to the primary when there is no secondary scale", () => {
		expect(valueScaleOf({ ...chart, secondaryYScale: null }, "b")).toBe(yScale);
	});
});
