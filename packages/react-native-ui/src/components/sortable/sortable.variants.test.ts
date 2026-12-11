import { describe, expect, test } from "bun:test";
import type { SortableLabels } from "../../lib/labels";
import { THEME_CSS } from "../../styles/theme-tokens.test";
import {
	clampAutoscrollStep,
	computeOffsets,
	foldRestOffsets,
	isSameOrder,
	reorderItems,
	resolveAutoscrollStep,
	resolveLandingOutcome,
	resolveMoveAction,
	resolveRestOffsets,
	resolveShifts,
	resolveSortableHandleLabel,
	resolveSortableHaptics,
	resolveSortableMoveActions,
	resolveSortablePosition,
	resolveTargetIndex,
	SORTABLE_ACTIVATIONS,
	SORTABLE_DEFAULT_ACTIVATION,
	SORTABLE_DEFAULT_AUTOSCROLL_SPEED,
	SORTABLE_DEFAULT_AUTOSCROLL_THRESHOLD,
	SORTABLE_DEFAULT_HAPTIC,
	SORTABLE_DEFAULT_LONG_PRESS_DELAY,
	SORTABLE_HANDLE_ICON_TOKEN,
	SORTABLE_LIFT_DURATION,
	SORTABLE_LIFT_SCALE,
	SORTABLE_SHIFT_SPRING,
	sortableVariants,
} from "./sortable.variants";

/** The resting geometry of a column of rows, the way the root derives it on the UI thread. */
function column(heights: number[], gap = 0) {
	const order = heights.map((_, index) => `r${index}`);
	const byId = Object.fromEntries(order.map((id, index) => [id, heights[index] ?? 0]));
	return { order, byId, offsets: computeOffsets(order, byId, gap), heights };
}

describe("defaults", () => {
	test("activation is the handle, spelled the house way", () => {
		expect(SORTABLE_ACTIVATIONS).toEqual(["handle", "long-press"]);
		expect(SORTABLE_DEFAULT_ACTIVATION).toBe("handle");
	});

	test("the numbers the spec names", () => {
		expect(SORTABLE_DEFAULT_LONG_PRESS_DELAY).toBe(220);
		expect(SORTABLE_DEFAULT_AUTOSCROLL_THRESHOLD).toBe(72);
		expect(SORTABLE_DEFAULT_AUTOSCROLL_SPEED).toBe(8);
		expect(SORTABLE_LIFT_SCALE).toBe(1.02);
		expect(SORTABLE_LIFT_DURATION).toBe(150);
		expect(SORTABLE_DEFAULT_HAPTIC).toEqual({ lift: "medium", pass: "selection" });
	});

	test("the shift spring is critically damped — rows land without bouncing past their slot", () => {
		const { stiffness, damping, mass } = SORTABLE_SHIFT_SPRING;
		expect(damping).toBeCloseTo(2 * Math.sqrt(stiffness * mass), 5);
	});
});

describe("reorderItems", () => {
	const order = ["a", "b", "c", "d", "e"];

	test.each([
		[0, 2, ["b", "c", "a", "d", "e"]],
		[4, 0, ["e", "a", "b", "c", "d"]],
		[1, 3, ["a", "c", "d", "b", "e"]],
		[3, 1, ["a", "d", "b", "c", "e"]],
		[0, 4, ["b", "c", "d", "e", "a"]],
	])("moves %i to %i", (from, to, expected) => {
		expect(reorderItems(order, from, to)).toEqual(expected);
	});

	test("returns a new array and leaves the input alone", () => {
		const next = reorderItems(order, 0, 1);
		expect(next).not.toBe(order);
		expect(order).toEqual(["a", "b", "c", "d", "e"]);
	});

	test("a move to the same index is a copy", () => {
		const next = reorderItems(order, 2, 2);
		expect(next).toEqual(order);
		expect(next).not.toBe(order);
	});

	test("an index out of range is a copy, not a hole", () => {
		expect(reorderItems(order, -1, 2)).toEqual(order);
		expect(reorderItems(order, 1, 9)).toEqual(order);
		expect(reorderItems([], 0, 0)).toEqual([]);
	});

	test("a pinned row keeps its index while the others flow around it", () => {
		const pinned = [false, false, true, false, false];
		expect(reorderItems(order, 0, 3, pinned)).toEqual(["b", "d", "c", "a", "e"]);
		expect(reorderItems(order, 4, 0, pinned)).toEqual(["e", "a", "c", "b", "d"]);
		expect(reorderItems(order, 1, 4, pinned)).toEqual(["a", "d", "c", "e", "b"]);
	});

	test("two pinned rows both hold", () => {
		const pinned = [true, false, true, false, false];
		expect(reorderItems(order, 4, 1, pinned)).toEqual(["a", "e", "c", "b", "d"]);
	});

	test("moving a pinned row, or onto one, is a copy", () => {
		const pinned = [false, false, true, false, false];
		expect(reorderItems(order, 2, 0, pinned)).toEqual(order);
		expect(reorderItems(order, 0, 2, pinned)).toEqual(order);
	});
});

describe("computeOffsets", () => {
	test("cumulative tops, with the gap between rows and none before the first", () => {
		expect(column([40, 60, 50], 8).offsets).toEqual([0, 48, 116]);
	});

	test("no gap", () => {
		expect(column([44, 44, 44]).offsets).toEqual([0, 44, 88]);
	});

	test("an unmeasured row counts as zero, so the rows after it are not lost", () => {
		expect(computeOffsets(["a", "b", "c"], { a: 40, c: 30 }, 4)).toEqual([0, 44, 48]);
	});

	test("follows the order, not the map", () => {
		expect(computeOffsets(["b", "a"], { a: 10, b: 30 }, 0)).toEqual([0, 30]);
	});

	test("empty", () => {
		expect(computeOffsets([], {}, 8)).toEqual([]);
	});
});

describe("resolveTargetIndex", () => {
	const even = column([50, 50, 50, 50, 50]);
	const noPins = [false, false, false, false, false];

	function target(activeIndex: number, translation: number, geometry = even, pinned = noPins) {
		return resolveTargetIndex({
			activeIndex,
			activeTop: (geometry.offsets[activeIndex] ?? 0) + translation,
			activeHeight: geometry.heights[activeIndex] ?? 0,
			offsets: geometry.offsets,
			heights: geometry.heights,
			pinned,
		});
	}

	test.each([
		[0, 0, 0],
		[0, 24, 0],
		[0, 26, 1],
		[0, 74, 1],
		[0, 76, 2],
		[0, 1000, 4],
		[2, -24, 2],
		[2, -26, 1],
		[2, -76, 0],
		[2, -1000, 0],
		[4, 30, 4],
	])("row %i dragged %ipt lands at %i (the first midpoint it crosses)", (from, translation, expected) => {
		expect(target(from, translation)).toBe(expected);
	});

	test("exactly on a midpoint has not crossed it", () => {
		expect(target(0, 25)).toBe(0);
		expect(target(2, -25)).toBe(2);
	});

	describe("variable heights", () => {
		const mixed = column([40, 120, 40, 80], 8);

		test("a short row must clear the tall row's midpoint, not its top", () => {
			// Tall row r1 spans 48–168, midpoint 108. r0's bottom is 40 + translation.
			expect(target(0, 67, mixed)).toBe(0);
			expect(target(0, 69, mixed)).toBe(1);
		});

		test("a tall row moving up crosses a short row's midpoint quickly", () => {
			// r0 spans 0–40, midpoint 20. r1's top is 48 + translation.
			expect(target(1, -27, mixed)).toBe(1);
			expect(target(1, -29, mixed)).toBe(0);
		});

		test("a tall row moving down crosses with its bottom edge", () => {
			// r2 spans 176–216, midpoint 196. r1's bottom is 168 + translation.
			expect(target(1, 27, mixed)).toBe(1);
			expect(target(1, 29, mixed)).toBe(2);
		});
	});

	describe("pinned", () => {
		const pinned = [false, false, true, false, false];

		test("never lands on a pinned slot — it stays short of it", () => {
			expect(target(0, 76, even, pinned)).toBe(1);
			expect(target(0, 100, even, pinned)).toBe(1);
		});

		test("skips over a pinned slot once the next free midpoint is crossed", () => {
			expect(target(0, 126, even, pinned)).toBe(3);
		});

		test("the same going up", () => {
			expect(target(4, -76, even, pinned)).toBe(3);
			expect(target(4, -126, even, pinned)).toBe(1);
		});

		test("a run of pinned slots at the end holds the row where it is", () => {
			expect(target(0, 1000, even, [false, true, true, true, true])).toBe(0);
		});
	});

	test("a single row has nowhere to go", () => {
		const one = column([50]);
		expect(target(0, 500, one, [false])).toBe(0);
	});
});

describe("resolveShifts", () => {
	test("rows between the slots step by the active row's height plus the gap", () => {
		const geometry = column([50, 50, 50, 50], 8);
		const projected = reorderItems(geometry.order, 0, 2);
		expect(resolveShifts(geometry.order, projected, geometry.byId, 8)).toEqual({
			r0: 116,
			r1: -58,
			r2: -58,
			r3: 0,
		});
	});

	test("moving up shifts the passed rows down", () => {
		const geometry = column([50, 50, 50, 50], 0);
		const projected = reorderItems(geometry.order, 3, 1);
		expect(resolveShifts(geometry.order, projected, geometry.byId, 0)).toEqual({
			r0: 0,
			r1: 50,
			r2: 50,
			r3: -100,
		});
	});

	test("variable heights: the passed row moves by the active row's height, the active row by theirs", () => {
		const geometry = column([100, 40, 60], 4);
		const projected = reorderItems(geometry.order, 0, 1);
		expect(resolveShifts(geometry.order, projected, geometry.byId, 4)).toEqual({ r0: 44, r1: -104, r2: 0 });
	});

	test("a pinned row in a crossed span moves by the height difference, keeping its index", () => {
		const geometry = column([80, 40, 40, 40], 0);
		const projected = reorderItems(geometry.order, 0, 3, [false, false, true, false]);
		expect(projected).toEqual(["r1", "r3", "r2", "r0"]);
		expect(resolveShifts(geometry.order, projected, geometry.byId, 0)).toEqual({
			r0: 120,
			r1: -80,
			r2: -40,
			r3: -120,
		});
	});

	test("an unchanged order shifts nothing", () => {
		const geometry = column([30, 30]);
		expect(resolveShifts(geometry.order, geometry.order, geometry.byId, 0)).toEqual({ r0: 0, r1: 0 });
	});
});

describe("isSameOrder", () => {
	test("the same ids in the same slots, whatever the array", () => {
		expect(isSameOrder(["a", "b", "c"], ["a", "b", "c"])).toBe(true);
		expect(isSameOrder([], [])).toBe(true);
	});

	test("a different length, or any two slots swapped, is a different order", () => {
		expect(isSameOrder(["a", "b"], ["a", "b", "c"])).toBe(false);
		expect(isSameOrder(["a", "b", "c"], ["a", "c", "b"])).toBe(false);
	});
});

describe("foldRestOffsets", () => {
	test("adds each row's landing shift to the offset it already carried", () => {
		expect(foldRestOffsets({ a: 10, b: -4 }, { a: 50, b: -50 }, ["a", "b"])).toEqual({ a: 60, b: -54 });
	});

	test("a row the landing did not name keeps its offset", () => {
		expect(foldRestOffsets({ a: 7 }, {}, ["a"])).toEqual({ a: 7 });
	});

	test("a row that has left the list takes its offset with it", () => {
		expect(foldRestOffsets({ a: 7, gone: 12 }, { a: 1, gone: 3 }, ["a"])).toEqual({ a: 8 });
	});

	test("an offset that folds to zero is dropped, since a missing entry reads as zero", () => {
		expect(foldRestOffsets({ a: 50, b: 4 }, { a: -50 }, ["a", "b"])).toEqual({ b: 4 });
	});

	test("rows come and go across many landings and the record never outgrows the list", () => {
		let rest: Record<string, number> = {};
		for (let round = 0; round < 50; round++) {
			const ids = [`row-${round}`, `row-${round + 1}`];
			rest = foldRestOffsets(rest, { [ids[0] ?? ""]: 10, [ids[1] ?? ""]: -10 }, ids);
			expect(Object.keys(rest).length).toBeLessThanOrEqual(ids.length);
		}
	});

	test("returns a new record and leaves both inputs alone", () => {
		const rest = { a: 1 };
		const shifts = { a: 2 };
		expect(foldRestOffsets(rest, shifts, ["a"])).not.toBe(rest);
		expect(rest).toEqual({ a: 1 });
		expect(shifts).toEqual({ a: 2 });
	});
});

describe("resolveLandingOutcome", () => {
	const landing = { base: ["a", "b", "c"], order: ["b", "a", "c"], shifts: { a: 50, b: -50 } };

	test("a render of the order the landing handed over keeps it", () => {
		expect(resolveLandingOutcome(landing, ["b", "a", "c"])).toBe("keep");
	});

	test("a render of the order the drop started from waits — the caller has not rendered the move yet", () => {
		expect(resolveLandingOutcome(landing, ["a", "b", "c"])).toBe("wait");
	});

	test("a render of any other order drops it — the caller stored a move of its own", () => {
		expect(resolveLandingOutcome(landing, ["c", "b", "a"])).toBe("drop");
		expect(resolveLandingOutcome(landing, ["b", "a"])).toBe("drop");
	});

	test("orders are compared by content, so a fresh array of the same ids counts", () => {
		expect(resolveLandingOutcome(landing, ["b", "a", "c"].slice())).toBe("keep");
		expect(resolveLandingOutcome(landing, [...landing.base])).toBe("wait");
	});
});

describe("resolveRestOffsets", () => {
	const rest = { a: 0, b: 0 };
	const landing = { base: ["a", "b"], order: ["b", "a"], shifts: { a: 50, b: -50 } };

	test("with no landing pending, the offsets stand as they are", () => {
		expect(resolveRestOffsets(rest, null, ["a", "b"])).toBe(rest);
	});

	test("a render of the landed order folds the landing in", () => {
		expect(resolveRestOffsets(rest, landing, ["b", "a"])).toEqual({ a: 50, b: -50 });
	});

	test("a render of any other order — a caller that changed or refused the move — folds nothing", () => {
		expect(resolveRestOffsets(rest, landing, ["a", "b"])).toBe(rest);
		expect(resolveRestOffsets(rest, landing, ["b", "a", "c"])).toBe(rest);
	});
});

/**
 * Where each row is drawn: its laid-out top in `order`, moved by React's `top` (minus the row's rest
 * offset) and then by the UI thread's `translateY`.
 */
function drawnTops(
	order: readonly string[],
	heights: Record<string, number>,
	gap: number,
	rest: Readonly<Record<string, number>>,
	translate: Readonly<Record<string, number>>
): Record<string, number> {
	const offsets = computeOffsets(order, heights, gap);
	return Object.fromEntries(
		order.map((id, index) => [id, (offsets[index] ?? 0) - (rest[id] ?? 0) + (translate[id] ?? 0)])
	);
}

describe("a landed drag, rendered", () => {
	const gap = 8;
	const geometry = column([80, 40, 60, 40], gap);
	const { byId, order } = geometry;
	// A row already carries an offset from an earlier landing, as every row does after the first drag.
	const rest: Record<string, number> = { r0: 0, r1: 12, r2: -12, r3: 0 };
	const next = reorderItems(order, 3, 0);
	const shifts = resolveShifts(order, next, byId, gap);
	const landing = { base: order, order: next, shifts };
	// A row's translateY at landing: its rest offset plus its shift, the two its style adds.
	const translate = Object.fromEntries(order.map((id) => [id, (rest[id] ?? 0) + (shifts[id] ?? 0)]));
	const where = drawnTops(next, byId, gap, {}, {});

	test("folding the shift into the rest offset leaves every row's translateY where it was", () => {
		const folded = foldRestOffsets(rest, shifts, next);
		expect(Object.fromEntries(next.map((id) => [id, folded[id] ?? 0]))).toEqual(translate);
	});

	test("before React renders the new order, every row is drawn in its new slot", () => {
		expect(drawnTops(order, byId, gap, rest, translate)).toEqual(where);
	});

	test("the commit that lays the new order out moves no row", () => {
		expect(drawnTops(next, byId, gap, resolveRestOffsets(rest, landing, next), translate)).toEqual(where);
	});

	test("nor does the render after it, once the fold is the stored offset", () => {
		const landed = foldRestOffsets(rest, shifts, next);
		expect(drawnTops(next, byId, gap, resolveRestOffsets(landed, null, next), translate)).toEqual(where);
	});

	test("zeroing the transforms instead — the old reset — draws every moved row a second shift away", () => {
		const stale = drawnTops(next, byId, gap, {}, shifts);
		expect(stale.r3).toBe((where.r3 ?? 0) + (shifts.r3 ?? 0));
		expect(stale.r0).toBe((where.r0 ?? 0) + (shifts.r0 ?? 0));
		expect(stale).not.toEqual(where);
	});
});

describe("resolveAutoscrollStep", () => {
	const top = 100;
	const height = 600;
	const threshold = 72;
	const speed = 8;
	const step = (finger: number) => resolveAutoscrollStep(finger, top, height, threshold, speed);

	test.each([
		[400, 0],
		[top + threshold, 0],
		[top + height - threshold, 0],
		[top + threshold / 2, -4],
		[top, -8],
		[top - 50, -8],
		[top + height - threshold / 2, 4],
		[top + height, 8],
		[top + height + 50, 8],
	])("a finger at %ipt steps %i", (finger, expected) => {
		expect(step(finger)).toBeCloseTo(expected, 5);
	});

	test("tapers linearly inside the band", () => {
		expect(step(top + threshold * 0.25)).toBeCloseTo(-6, 5);
		expect(step(top + height - threshold * 0.75)).toBeCloseTo(2, 5);
	});

	test("no threshold, no speed or no viewport means no scroll", () => {
		expect(resolveAutoscrollStep(top, top, height, 0, speed)).toBe(0);
		expect(resolveAutoscrollStep(top, top, height, threshold, 0)).toBe(0);
		expect(resolveAutoscrollStep(top, top, 0, threshold, speed)).toBe(0);
	});

	test("a viewport shorter than two bands reads the nearer edge", () => {
		expect(resolveAutoscrollStep(110, 100, 100, 72, 8)).toBeLessThan(0);
		expect(resolveAutoscrollStep(190, 100, 100, 72, 8)).toBeGreaterThan(0);
		expect(resolveAutoscrollStep(150, 100, 100, 72, 8)).toBe(0);
	});
});

describe("clampAutoscrollStep", () => {
	test("never scrolls the list's top further down than the viewport's top", () => {
		expect(clampAutoscrollStep(-8, 95, 2000, 100, 700)).toBe(-5);
		expect(clampAutoscrollStep(-8, 100, 2000, 100, 700)).toBe(0);
		expect(clampAutoscrollStep(-8, 0, 2000, 100, 700)).toBe(-8);
	});

	test("never scrolls the list's bottom further up than the viewport's bottom", () => {
		expect(clampAutoscrollStep(8, 0, 703, 100, 700)).toBe(3);
		expect(clampAutoscrollStep(8, 0, 700, 100, 700)).toBe(0);
		expect(clampAutoscrollStep(8, 0, 2000, 100, 700)).toBe(8);
	});

	test("zero stays zero", () => {
		expect(clampAutoscrollStep(0, 0, 2000, 100, 700)).toBe(0);
	});
});

describe("resolveMoveAction", () => {
	const order = ["a", "b", "c", "d"];

	test("one step either way", () => {
		expect(resolveMoveAction(order, "b", "up")).toEqual({ kind: "move", from: 1, to: 0 });
		expect(resolveMoveAction(order, "b", "down")).toEqual({ kind: "move", from: 1, to: 2 });
	});

	test("blocked at the ends", () => {
		expect(resolveMoveAction(order, "a", "up")).toEqual({ kind: "blocked" });
		expect(resolveMoveAction(order, "d", "down")).toEqual({ kind: "blocked" });
	});

	test("an unknown id is blocked", () => {
		expect(resolveMoveAction(order, "z", "up")).toEqual({ kind: "blocked" });
	});

	test("skips a pinned neighbour", () => {
		const pinned = [false, true, false, false];
		expect(resolveMoveAction(order, "c", "up", pinned)).toEqual({ kind: "move", from: 2, to: 0 });
		expect(resolveMoveAction(order, "a", "down", pinned)).toEqual({ kind: "move", from: 0, to: 2 });
	});

	test("blocked when only pinned rows lie that way", () => {
		expect(resolveMoveAction(order, "b", "up", [true, false, false, false])).toEqual({ kind: "blocked" });
	});

	test("a pinned row cannot move", () => {
		expect(resolveMoveAction(order, "b", "down", [false, true, false, false])).toEqual({ kind: "blocked" });
	});
});

describe("resolveSortablePosition", () => {
	test("one-based, out of the count", () => {
		expect(resolveSortablePosition(1, 5)).toBe("Position 2 of 5");
		expect(resolveSortablePosition(0, 1)).toBe("Position 1 of 1");
	});
});

describe("resolveSortableHaptics", () => {
	test("undefined takes the defaults", () => {
		expect(resolveSortableHaptics(undefined)).toEqual({ lift: "medium", pass: "selection" });
	});

	test("false silences both", () => {
		expect(resolveSortableHaptics(false)).toEqual({ lift: false, pass: false });
	});

	test("an object is taken as given", () => {
		expect(resolveSortableHaptics({ lift: "heavy", pass: "light" })).toEqual({ lift: "heavy", pass: "light" });
	});
});

describe("sortableVariants", () => {
	test("has the five slots", () => {
		const slots = sortableVariants();
		for (const slot of ["root", "item", "itemActive", "handle", "handleIcon"] as const) {
			expect(typeof slots[slot]()).toBe("string");
		}
	});

	test("the lifted row is opaque, so the rows it passes never show through", () => {
		expect(sortableVariants().itemActive()).toContain("bg-card");
	});

	test("the handle's touch target is at least 44pt", () => {
		const handle = sortableVariants().handle();
		const edge = Number(handle.match(/(?:^|\s)size-(\d+)(?:\s|$)/)?.[1]) * 4;
		expect(edge).toBeGreaterThanOrEqual(44);
	});

	test("disabled fades the handle", () => {
		expect(sortableVariants({ isDisabled: true }).handle()).toContain("opacity-50");
		expect(sortableVariants().handle()).not.toContain("opacity-50");
	});

	test("caller classNames merge last", () => {
		expect(sortableVariants().item({ className: "px-4" })).toContain("px-4");
	});

	test("the handle glyph's colour token is one theme.css declares", () => {
		expect(THEME_CSS).toContain(`--${SORTABLE_HANDLE_ICON_TOKEN}:`);
	});
});

describe("resolveSortableHandleLabel", () => {
	test("no label keeps the generic name", () => {
		expect(resolveSortableHandleLabel(undefined)).toBe("Drag to reorder");
		expect(resolveSortableHandleLabel("")).toBe("Drag to reorder");
	});

	test("a label names the row", () => {
		expect(resolveSortableHandleLabel("Milk")).toBe("Reorder Milk");
	});
});

describe("resolveSortableMoveActions", () => {
	const order = ["a", "b", "c"];

	test("without a label the strings are unchanged", () => {
		expect(resolveSortableMoveActions({ order, id: "b" })).toEqual([
			{ label: "Move up", name: "moveUp" },
			{ label: "Move down", name: "moveDown" },
		]);
	});

	test("a label names the row in each action", () => {
		expect(resolveSortableMoveActions({ order, id: "b", label: "Milk" })).toEqual([
			{ label: "Move Milk up", name: "moveUp" },
			{ label: "Move Milk down", name: "moveDown" },
		]);
	});

	test("only the moves the row can make", () => {
		expect(resolveSortableMoveActions({ order, id: "a" }).map((a) => a.name)).toEqual(["moveDown"]);
		expect(resolveSortableMoveActions({ order, id: "c" }).map((a) => a.name)).toEqual(["moveUp"]);
		expect(resolveSortableMoveActions({ order, id: "b", pinned: [false, true, false] })).toEqual([]);
	});
});

describe("sortable labels", () => {
	const de: SortableLabels = {
		handle: "Zum Sortieren ziehen",
		handleFor: (label) => `${label} sortieren`,
		moveDown: "Nach unten",
		moveDownFor: (label) => `${label} nach unten`,
		moveUp: "Nach oben",
		moveUpFor: (label) => `${label} nach oben`,
		position: (current, count) => `Platz ${current} von ${count}`,
	};

	test("the handle label reads the labels", () => {
		expect(resolveSortableHandleLabel(undefined, de)).toBe("Zum Sortieren ziehen");
		expect(resolveSortableHandleLabel("Milch", de)).toBe("Milch sortieren");
	});

	test("the move actions read the labels", () => {
		expect(resolveSortableMoveActions({ id: "b", labels: de, order: ["a", "b", "c"] })).toEqual([
			{ label: "Nach oben", name: "moveUp" },
			{ label: "Nach unten", name: "moveDown" },
		]);
		expect(resolveSortableMoveActions({ id: "b", label: "Milch", labels: de, order: ["a", "b", "c"] })).toEqual([
			{ label: "Milch nach oben", name: "moveUp" },
			{ label: "Milch nach unten", name: "moveDown" },
		]);
	});

	test("the position reads the labels, one-based", () => {
		expect(resolveSortablePosition(1, 5, de)).toBe("Platz 2 von 5");
	});
});
