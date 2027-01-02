import { describe, expect, test } from "bun:test";
import { resolveBottomEdge, resolveBottomObstruction } from "./bottom-inset";

/** The home indicator's band on a phone with no home button. */
const SAFE = 34;
/** A floating bar's occupied height: taller than the safe area, which it includes. */
const BAR = 96;
/** A software keyboard, and the shortcut strip a hardware keyboard leaves. */
const KEYBOARD = 336;
const STRIP = 55;

describe("resolveBottomEdge", () => {
	test("is the safe area with no bar, or with one shorter than it", () => {
		for (const bottomInset of [0, 10, SAFE])
			expect(resolveBottomEdge({ bottomInset, safeAreaBottom: SAFE })).toBe(SAFE);
	});

	test("is the bar's height, which already includes the safe area", () => {
		expect(resolveBottomEdge({ bottomInset: BAR, safeAreaBottom: SAFE })).toBe(BAR);
	});
});

describe("resolveBottomObstruction", () => {
	const at = (bottomEdge: number, keyboard: number, keyboardProgress: number) =>
		resolveBottomObstruction({ bottomEdge, keyboardHeight: -keyboard * keyboardProgress, keyboardProgress });

	test("is the bottom edge while the keyboard is closed", () => {
		expect(at(BAR, KEYBOARD, 0)).toBe(BAR);
		expect(at(SAFE, KEYBOARD, 0)).toBe(SAFE);
	});

	test("is the keyboard alone once it is open: the bar is behind it, not under it", () => {
		expect(at(BAR, KEYBOARD, 1)).toBe(KEYBOARD);
		expect(at(SAFE, KEYBOARD, 1)).toBe(KEYBOARD);
	});

	test("moves in a straight line between the two", () => {
		expect(at(BAR, KEYBOARD, 0.5)).toBe((BAR + KEYBOARD) / 2);
	});

	test("stays on the bar when the keyboard is shorter than it", () => {
		for (const progress of [0, 0.25, 0.5, 1]) expect(at(BAR, STRIP, progress)).toBe(BAR);
	});

	test("never returns a negative zero", () => {
		expect(Object.is(at(0, 0, 0), 0)).toBe(true);
	});
});
