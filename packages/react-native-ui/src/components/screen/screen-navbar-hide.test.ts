import { describe, expect, test } from "bun:test";
import {
	NAVBAR_HIDE_DISTANCE,
	NAVBAR_HIDE_REST,
	NAVBAR_SHOW_DISTANCE,
	type NavbarHideInput,
	type NavbarHideState,
	stepNavbarHide,
} from "./screen-navbar-hide";

const PAGE: NavbarHideInput = {
	bodyId: "list",
	contentHeight: 3000,
	isEnabled: true,
	layoutHeight: 800,
	reach: 56,
	scrollY: 0,
};

/** Runs a list of offsets, or partial inputs, through the reducer from rest. */
function run(frames: ReadonlyArray<number | Partial<NavbarHideInput>>, base: Partial<NavbarHideInput> = {}) {
	let input: NavbarHideInput = { ...PAGE, ...base };
	let state: NavbarHideState = stepNavbarHide(NAVBAR_HIDE_REST, input);
	for (const frame of frames) {
		input = { ...input, ...(typeof frame === "number" ? { scrollY: frame } : frame) };
		state = stepNavbarHide(state, input);
	}
	return state;
}

/** Offsets from `from` to `to` in steps of ten points, as a finger would report them. */
function drag(from: number, to: number): number[] {
	const count = Math.abs(to - from) / 10;
	return Array.from({ length: count }, (_, index) => from + Math.sign(to - from) * 10 * (index + 1));
}

describe("stepNavbarHide", () => {
	test("rests shown", () => {
		expect(run([]).isHidden).toBe(false);
	});

	test("hides once the page has scrolled down past the bar", () => {
		expect(run(drag(0, 50)).isHidden).toBe(false);
		expect(run(drag(0, 100)).isHidden).toBe(true);
	});

	test("never leaves the bar's own gap at the top uncovered", () => {
		expect(run([...drag(0, 100), 56]).isHidden).toBe(false);
		expect(run(drag(0, 50), { reach: 56 }).isHidden).toBe(false);
	});

	test("comes back on a small scroll up, far from the top", () => {
		const down = drag(0, 1000);
		expect(run([...down, 1000 - NAVBAR_SHOW_DISTANCE + 1]).isHidden).toBe(true);
		expect(run([...down, 1000 - NAVBAR_SHOW_DISTANCE]).isHidden).toBe(false);
	});

	test("the scroll up may arrive in pieces", () => {
		expect(run([...drag(0, 1000), 997, 994, 991]).isHidden).toBe(false);
	});

	test("a wobble under the finger does neither", () => {
		const shown = [...drag(0, 1000), 980];
		expect(run([...shown, 990, 985, 992, 986]).isHidden).toBe(false);
		const hidden = drag(0, 1000);
		expect(run([...hidden, 998, 1002, 999, 1003]).isHidden).toBe(true);
	});

	test("hides again only after the full distance down", () => {
		const shown = [...drag(0, 1000), 980];
		expect(run([...shown, 980 + NAVBAR_HIDE_DISTANCE - 1]).isHidden).toBe(false);
		expect(run([...shown, 980 + NAVBAR_HIDE_DISTANCE]).isHidden).toBe(true);
	});

	test("a pull to refresh and its settle leave the bar shown", () => {
		expect(run([-20, -80, -120, -60, -60, -30, 0]).isHidden).toBe(false);
	});

	test("a bounce past the end does not bring it back", () => {
		const end = PAGE.contentHeight - PAGE.layoutHeight;
		expect(run([...drag(0, end), end + 60, end + 90, end + 40, end]).isHidden).toBe(true);
	});

	test("a page too short to scroll never hides it", () => {
		expect(run([20, 60, 120, 40, 0], { contentHeight: 700 }).isHidden).toBe(false);
	});

	test("content that shrinks to fit brings it back without a scroll event", () => {
		expect(run([...drag(0, 1000), { contentHeight: 600 }]).isHidden).toBe(false);
	});

	test("nothing is known before the body measures, so nothing hides", () => {
		expect(run([200, 400], { contentHeight: 0, layoutHeight: 0 }).isHidden).toBe(false);
	});

	test("rows measured above a recycling list's viewport are not a scroll", () => {
		// 40pt of rows above turned out taller, and the list moved its offset to match.
		const shown = [...drag(0, 1000), 980];
		expect(run([...shown, { contentHeight: 3040, scrollY: 1020 }]).isHidden).toBe(false);
		const hidden = drag(0, 1000);
		expect(run([...hidden, { contentHeight: 2960, scrollY: 960 }]).isHidden).toBe(true);
	});

	test("a scroll up still counts while the rows above it are being measured", () => {
		const frames = [
			{ contentHeight: 3040, scrollY: 1035 },
			{ contentHeight: 3080, scrollY: 1070 },
		];
		expect(run([...drag(0, 1000), ...frames]).isHidden).toBe(false);
	});

	test("rows measured below the viewport do not slow a scroll down", () => {
		const shown = [...drag(0, 1000), 990, 980, 985];
		const frames = [995, 1010, 1025, 1040].map((scrollY, index) => ({ contentHeight: 3020 + index * 20, scrollY }));
		expect(run([...shown, ...frames]).isHidden).toBe(true);
	});

	test("a correction that lands a frame after its rows were measured does not hide the bar", () => {
		// Recorded from a fling up a list whose rows were ten times their estimate.
		const fling = [
			{ contentHeight: 10000, scrollY: 4450 },
			{ scrollY: 4369 },
			{ scrollY: 4234 },
			{ contentHeight: 10557, scrollY: 4088 },
			{ contentHeight: 10558, scrollY: 4647 },
			{ scrollY: 4530 },
		];
		const base = { contentHeight: 10000 };
		expect(run([...drag(0, 100), ...fling.slice(0, 5)], base).isHidden).toBe(false);
		expect(run([...drag(0, 100), ...fling], base).isHidden).toBe(false);
	});

	test("a page appended at the end changes nothing", () => {
		expect(run([...drag(0, 1000), { contentHeight: 6000 }]).isHidden).toBe(true);
	});

	test("another body arriving shows the bar, however far down it is", () => {
		expect(run([...drag(0, 1000), { bodyId: "other", scrollY: 1400 }]).isHidden).toBe(false);
		expect(run([{ bodyId: "other", scrollY: 1400 }]).isHidden).toBe(false);
	});

	test("a page that opens part-way down has its bar, and a scroll from there hides it", () => {
		expect(run([1400]).isHidden).toBe(false);
		expect(run([1400, ...drag(1400, 1440)]).isHidden).toBe(true);
	});

	test("a bar or a body measured after the page has scrolled leaves the bar shown", () => {
		expect(run([{ reach: 56 }], { reach: 0, scrollY: 1000 }).isHidden).toBe(false);
		const unmeasured = { contentHeight: 0, layoutHeight: 0, scrollY: 1000 };
		expect(run([{ contentHeight: 3000, layoutHeight: 800 }], unmeasured).isHidden).toBe(false);
	});

	test("another body that then jumps to its own opening offset keeps the bar", () => {
		expect(run([...drag(0, 1000), { bodyId: "other", scrollY: 0 }, 1400]).isHidden).toBe(false);
	});

	test("turned off, by a screen reader or the prop, it is shown and stays shown", () => {
		expect(run([...drag(0, 1000), { isEnabled: false }]).isHidden).toBe(false);
		expect(run(drag(0, 1000), { isEnabled: false }).isHidden).toBe(false);
	});

	test("turned back on mid-page, it waits for a scroll down", () => {
		const off = run(drag(0, 1000), { isEnabled: false });
		expect(stepNavbarHide(off, { ...PAGE, scrollY: 1000 }).isHidden).toBe(false);
	});
});
