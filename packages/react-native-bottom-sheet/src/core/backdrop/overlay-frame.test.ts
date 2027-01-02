import { describe, expect, test } from "bun:test";
import { overlayFrame } from "./overlay-frame";

describe("overlayFrame", () => {
	test("keeps what places the overlay", () => {
		const style = { bottom: 0, marginHorizontal: 8, top: 100, transform: [{ translateY: 4 }], width: 200 };
		expect(overlayFrame(style)).toEqual(style);
	});

	test("drops what it paints, opacity included", () => {
		const style = { backgroundColor: "red", borderWidth: 1, opacity: 0, shadowOpacity: 1, top: 100 };
		expect(overlayFrame(style)).toEqual({ top: 100 });
	});

	test("an overlay with no style has nothing to place", () => {
		expect(overlayFrame(undefined)).toEqual({});
	});
});
