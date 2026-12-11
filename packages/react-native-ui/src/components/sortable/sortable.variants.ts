import type { VariantProps } from "tailwind-variants";
import { DELACOUR_DEFAULT_LABELS, type SortableLabels } from "../../lib/labels";
import { tv } from "../../lib/tv";
import type { HapticFeedback } from "../pressable/pressable";

/**
 * What lifts a row. `handle` puts the drag on `Sortable.Handle` alone, so the rest of the row
 * stays free for taps and scrolls; `long-press` lets the whole row lift after a hold.
 */
export const SORTABLE_ACTIVATIONS = ["handle", "long-press"] as const;

export type SortableActivation = (typeof SORTABLE_ACTIVATIONS)[number];

export const SORTABLE_DEFAULT_ACTIVATION: SortableActivation = "handle";

/** How long a row must be held before it lifts in `long-press` mode, in milliseconds. */
export const SORTABLE_DEFAULT_LONG_PRESS_DELAY = 220;

/** How close to the scroller's edge the finger has to be before it scrolls, in points. */
export const SORTABLE_DEFAULT_AUTOSCROLL_THRESHOLD = 72;

/** Points per frame the scroller moves with the finger right at its edge. */
export const SORTABLE_DEFAULT_AUTOSCROLL_SPEED = 8;

/** How far the lifted row grows. Enough to read as raised, not enough to cover its neighbours. */
export const SORTABLE_LIFT_SCALE = 1.02;

/** How long the lift and the drop of the scale take, in milliseconds. */
export const SORTABLE_LIFT_DURATION = 150;

/**
 * The spring the resting rows shift on, and the dropped row lands on.
 *
 * Critically damped — `damping = 2√(stiffness·mass)` — so a row arrives at its slot without
 * overshooting into the one beyond, which on a tight list would briefly overlap a neighbour.
 * A test holds the relation, so retuning one number cannot quietly make it bounce.
 */
export const SORTABLE_SHIFT_SPRING = { stiffness: 400, damping: 40, mass: 1 } as const;

/** The haptic pair a `Sortable` plays when the caller names none. */
export const SORTABLE_DEFAULT_HAPTIC = { lift: "medium", pass: "selection" } as const satisfies SortableHaptic;

/** The theme token the handle's grip is drawn in. */
export const SORTABLE_HANDLE_ICON_TOKEN = "muted-foreground";

/** A lift haptic and a pass haptic: one when the row comes up, one each time it changes slot. */
export type SortableHaptic = { lift: HapticFeedback; pass: HapticFeedback };

/** What a worklet reads: each haptic, or `false` for none. */
export type ResolvedSortableHaptics = { lift: HapticFeedback | false; pass: HapticFeedback | false };

/** Which way a screen-reader action moves a row. */
export type SortableMoveDirection = "up" | "down";

/** What a Move up / Move down action would do. */
export type SortableMoveAction = { kind: "move"; from: number; to: number } | { kind: "blocked" };

/**
 * Settles the `haptic` prop into the two values the gesture worklet reads.
 *
 * Destructured to primitives on the way out because Reanimated's plugin captures what a worklet
 * closes over — an object rebuilt each render would rebuild the gesture with it.
 */
export function resolveSortableHaptics(haptic: false | SortableHaptic | undefined): ResolvedSortableHaptics {
	if (haptic === false) return { lift: false, pass: false };
	const resolved = haptic ?? SORTABLE_DEFAULT_HAPTIC;
	return { lift: resolved.lift, pass: resolved.pass };
}

/**
 * Moves the entry at `from` to `to`, returning a new array.
 *
 * With `pinned`, a pinned entry keeps its index: the move happens among the free entries only,
 * which are then written back into the free indices in order. Moving a pinned entry, or onto a
 * pinned index, is a copy — that is a move the gesture and the actions never ask for, and a copy
 * is the answer that leaves the caller's list intact.
 *
 * An index out of range is also a copy rather than a splice that would leave a hole.
 */
export function reorderItems<T>(order: readonly T[], from: number, to: number, pinned?: readonly boolean[]): T[] {
	"worklet";
	const result = order.slice();
	const length = order.length;
	if (from < 0 || from >= length || to < 0 || to >= length || from === to) return result;
	if (pinned !== undefined && (pinned[from] === true || pinned[to] === true)) return result;

	const free: number[] = [];
	for (let index = 0; index < length; index++) {
		if (pinned === undefined || pinned[index] !== true) free.push(index);
	}
	const values: T[] = [];
	for (const index of free) values.push(order[index] as T);

	const fromFree = free.indexOf(from);
	const toFree = free.indexOf(to);
	const [moved] = values.splice(fromFree, 1);
	values.splice(toFree, 0, moved as T);

	for (let slot = 0; slot < free.length; slot++) {
		result[free[slot] as number] = values[slot] as T;
	}
	return result;
}

/**
 * The resting top of every row, in `order`, with `gap` between rows and none before the first.
 *
 * A row that has not reported a height yet counts as zero, so the rows after it keep their place
 * in the sum rather than all collapsing to `NaN`.
 */
export function computeOffsets(
	order: readonly string[],
	heights: Readonly<Record<string, number>>,
	gap: number
): number[] {
	"worklet";
	const offsets: number[] = [];
	let top = 0;
	for (let index = 0; index < order.length; index++) {
		offsets.push(top);
		top += (heights[order[index] as string] ?? 0) + gap;
	}
	return offsets;
}

/** The furthest slot below `activeIndex` whose midpoint `bottom` has passed, or `activeIndex`. */
function crossedBelow(
	activeIndex: number,
	bottom: number,
	offsets: readonly number[],
	heights: readonly number[]
): number {
	"worklet";
	let target = activeIndex;
	for (let index = activeIndex + 1; index < offsets.length; index++) {
		if (bottom <= (offsets[index] ?? 0) + (heights[index] ?? 0) / 2) break;
		target = index;
	}
	return target;
}

/** The furthest slot above `activeIndex` whose midpoint `top` has passed, or `activeIndex`. */
function crossedAbove(
	activeIndex: number,
	top: number,
	offsets: readonly number[],
	heights: readonly number[]
): number {
	"worklet";
	let target = activeIndex;
	for (let index = activeIndex - 1; index >= 0; index--) {
		if (top >= (offsets[index] ?? 0) + (heights[index] ?? 0) / 2) break;
		target = index;
	}
	return target;
}

/**
 * The slot the dragged row would drop into, from where it is now.
 *
 * **Midpoint crossing, not the nearest slot.** Moving down, the row takes the furthest slot whose
 * midpoint its bottom edge has passed; moving up, the furthest whose midpoint its top edge has
 * passed. The nearest-slot rule swaps a short row past a tall one only once it has travelled half
 * the tall one's height, which feels stuck; the crossing rule swaps as soon as the edge reaches the
 * neighbour's middle, at any pair of heights. Exactly on a midpoint has not crossed it.
 *
 * Every comparison is against the *resting* geometry, never the shifted one, so the answer for a
 * given finger position does not depend on how the rows around it happen to be animating.
 *
 * **Never a pinned slot.** A row whose crossing lands on a pinned slot stops short of it, and skips
 * over it once the next free midpoint is crossed.
 */
export function resolveTargetIndex({
	activeIndex,
	activeTop,
	activeHeight,
	offsets,
	heights,
	pinned,
}: {
	activeIndex: number;
	activeTop: number;
	activeHeight: number;
	offsets: readonly number[];
	heights: readonly number[];
	pinned: readonly boolean[];
}): number {
	"worklet";
	const below = crossedBelow(activeIndex, activeTop + activeHeight, offsets, heights);
	let target = below === activeIndex ? crossedAbove(activeIndex, activeTop, offsets, heights) : below;

	const step = target > activeIndex ? -1 : 1;
	while (target !== activeIndex && pinned[target] === true) target += step;
	return target;
}

/**
 * How far each row's top moves between `order` and `projected`, keyed by id.
 *
 * One rule for every case: lay both orders out from the same heights and subtract. A resting row
 * between the slots moves by the dragged row's height plus the gap; the dragged row moves by the
 * height of everything it passed; a pinned row inside the span keeps its index but moves by the
 * difference in what now sits above it. A simple `± (height + gap)` is right only for the first of
 * those three.
 */
export function resolveShifts(
	order: readonly string[],
	projected: readonly string[],
	heights: Readonly<Record<string, number>>,
	gap: number
): Record<string, number> {
	"worklet";
	const before: Record<string, number> = {};
	let top = 0;
	for (const id of order) {
		before[id] = top;
		top += (heights[id] ?? 0) + gap;
	}
	const shifts: Record<string, number> = {};
	top = 0;
	for (const id of projected) {
		shifts[id] = top - (before[id] ?? 0);
		top += (heights[id] ?? 0) + gap;
	}
	return shifts;
}

/**
 * A drop the root has handed to `onReorder` and is waiting to see rendered: the order it handed
 * over, and how far the landing moved every row.
 */
export type SortableLanding = {
	/** The order the drop started from — what the list was rendering when the row landed. */
	base: readonly string[];
	/** The order handed to `onReorder`. */
	order: readonly string[];
	shifts: Readonly<Record<string, number>>;
};

/** Whether two orders hold the same ids in the same slots. Arrays are compared by content. */
export function isSameOrder(a: readonly string[], b: readonly string[]): boolean {
	if (a.length !== b.length) return false;
	for (let index = 0; index < a.length; index++) {
		if (a[index] !== b[index]) return false;
	}
	return true;
}

/**
 * What a render of `value` does with a pending landing.
 *
 * - `keep` — `value` is the order the landing handed over: the move was stored, so its shifts
 *   become rest offsets.
 * - `wait` — `value` is still the order the drop started from: the caller has not rendered the
 *   move yet, or this render is the list's own.
 * - `drop` — any other order: the caller stored a move of its own, so the landing's shifts
 *   describe nothing on screen and go at once rather than after the timeout.
 */
export function resolveLandingOutcome(landing: SortableLanding, value: readonly string[]): "keep" | "wait" | "drop" {
	if (isSameOrder(landing.order, value)) return "keep";
	if (isSameOrder(landing.base, value)) return "wait";
	return "drop";
}

/**
 * Each row's rest offset once a landing is kept: the offset it carried, plus how far the landing
 * moved it — for the rows in `ids` only.
 *
 * A row is drawn at its laid-out top, plus React's `top` (minus its rest offset), plus the UI
 * thread's `translateY` (its rest offset plus any shift). At rest the two cancel. Folding a shift
 * into the rest offset leaves the sum the UI thread draws unchanged, which is why the fold can land
 * a frame early or late without moving anything.
 *
 * A row that has left the list has no `top` left to cancel, so its offset goes with it, and so does
 * an offset of zero, which reads the same as none. The record never holds more than the list does,
 * however long the list lives and however its rows come and go.
 */
export function foldRestOffsets(
	rest: Readonly<Record<string, number>>,
	shifts: Readonly<Record<string, number>>,
	ids: readonly string[]
): Record<string, number> {
	const folded: Record<string, number> = {};
	for (const id of ids) {
		const offset = (rest[id] ?? 0) + (shifts[id] ?? 0);
		if (offset !== 0) folded[id] = offset;
	}
	return folded;
}

/**
 * The rest offsets a render of `value` lays out.
 *
 * The render that lays out a landed order must move each row's `top` by exactly what the new layout
 * moved it, in the same commit, or the row is drawn a second shift away for a frame. So when
 * `value` is the order `landing` handed over, the landing is folded in; any other order — a caller
 * that changed or refused the move — folds nothing.
 */
export function resolveRestOffsets(
	rest: Readonly<Record<string, number>>,
	landing: SortableLanding | null,
	value: readonly string[]
): Readonly<Record<string, number>> {
	if (landing === null || resolveLandingOutcome(landing, value) !== "keep") return rest;
	return foldRestOffsets(rest, landing.shifts, value);
}

/**
 * How many points the scroller should move this frame, signed: negative scrolls up.
 *
 * Zero until the finger is inside `threshold` of the viewport's top or bottom edge, then tapered
 * linearly from nothing at the threshold to `speed` at the edge — and `speed` beyond it, since a
 * finger past the edge wants the fastest scroll there is. A viewport shorter than two bands reads
 * the nearer edge, and is still exactly between them.
 */
export function resolveAutoscrollStep(
	fingerY: number,
	viewportTop: number,
	viewportHeight: number,
	threshold: number,
	speed: number
): number {
	"worklet";
	if (threshold <= 0 || speed <= 0 || viewportHeight <= 0) return 0;
	const fromTop = Math.max(0, fingerY - viewportTop);
	const fromBottom = Math.max(0, viewportTop + viewportHeight - fingerY);
	if (fromTop < threshold && fromTop < fromBottom) return -speed * (1 - fromTop / threshold);
	if (fromBottom < threshold && fromBottom < fromTop) return speed * (1 - fromBottom / threshold);
	return 0;
}

/**
 * Trims an autoscroll step so it never scrolls past the list itself.
 *
 * Scrolling up stops once the list's top is in view; scrolling down once its bottom is. That is
 * also what keeps a `scrollTo` inside the scroller's content without knowing the content height:
 * the list sits inside the content, so a list edge brought into view is never past the content's.
 * Every argument is in the same (window) coordinates.
 */
export function clampAutoscrollStep(
	step: number,
	listTop: number,
	listBottom: number,
	viewportTop: number,
	viewportBottom: number
): number {
	"worklet";
	if (step < 0) {
		const remaining = viewportTop - listTop;
		return remaining <= 0 ? 0 : Math.max(step, -remaining);
	}
	if (step > 0) {
		const remaining = listBottom - viewportBottom;
		return remaining <= 0 ? 0 : Math.min(step, remaining);
	}
	return 0;
}

/**
 * What a screen reader's Move up or Move down does to the row `id`.
 *
 * One step, skipping pinned rows, since a pinned row's slot is never one another row lands in.
 * Blocked at either end, for an id that is not in the order, and for a pinned row itself — so the
 * row publishes only the actions it can perform.
 */
export function resolveMoveAction(
	order: readonly string[],
	id: string,
	direction: SortableMoveDirection,
	pinned?: readonly boolean[]
): SortableMoveAction {
	const from = order.indexOf(id);
	if (from === -1 || pinned?.[from] === true) return { kind: "blocked" };
	const step = direction === "up" ? -1 : 1;
	for (let to = from + step; to >= 0 && to < order.length; to += step) {
		if (pinned?.[to] !== true) return { kind: "move", from, to };
	}
	return { kind: "blocked" };
}

/** What a screen reader calls a handle that was given no `accessibilityLabel`. */
export const SORTABLE_DEFAULT_HANDLE_LABEL = DELACOUR_DEFAULT_LABELS.sortable.handle;

/** The action names a row publishes. A caller's own action must not reuse them. */
export const SORTABLE_MOVE_UP_NAME = "moveUp";
export const SORTABLE_MOVE_DOWN_NAME = "moveDown";

/** "Reorder Milk" for a labelled row, the generic "Drag to reorder" for an unlabelled one. */
export function resolveSortableHandleLabel(
	label: string | undefined,
	labels: SortableLabels = DELACOUR_DEFAULT_LABELS.sortable
): string {
	return label ? labels.handleFor(label) : labels.handle;
}

/** A named accessibility action, structurally what React Native's `AccessibilityActionInfo` is. */
export type SortableMoveActionInfo = { name: string; label: string };

/**
 * The Move up / Move down actions a row publishes: only those it can perform, and named for the
 * row when it has a `label` ("Move Milk up"), since a list of identical "Move up" rotor entries
 * says nothing about which row each belongs to.
 */
export function resolveSortableMoveActions({
	order,
	id,
	pinned,
	label,
	labels = DELACOUR_DEFAULT_LABELS.sortable,
}: {
	order: readonly string[];
	id: string;
	pinned?: readonly boolean[];
	label?: string;
	labels?: SortableLabels;
}): SortableMoveActionInfo[] {
	const actions: SortableMoveActionInfo[] = [];
	if (resolveMoveAction(order, id, "up", pinned).kind === "move") {
		actions.push({ label: label ? labels.moveUpFor(label) : labels.moveUp, name: SORTABLE_MOVE_UP_NAME });
	}
	if (resolveMoveAction(order, id, "down", pinned).kind === "move") {
		actions.push({ label: label ? labels.moveDownFor(label) : labels.moveDown, name: SORTABLE_MOVE_DOWN_NAME });
	}
	return actions;
}

/** The row's place in the list, as a screen reader hears it. One-based. */
export function resolveSortablePosition(
	index: number,
	count: number,
	labels: SortableLabels = DELACOUR_DEFAULT_LABELS.sortable
): string {
	return labels.position(index + 1, count);
}

/**
 * Styling for every part of a sortable list.
 *
 * - `item` is the wrapper every row sits in — the box that is measured and moved.
 * - `itemActive` is added while the row is lifted: raised above the rows it passes, and an opaque
 *   `bg-card` with a shadow, so the row underneath never shows through a transparent one. This is
 *   the one place the package casts a shadow: a dragged row floats over its siblings, and a fill
 *   step alone cannot say that when the sibling beneath is the same fill.
 * - `handle` is a 44pt square — the touch target — around a glyph at the icon scale.
 *
 * The handle is not a `Pressable`: it is a pan surface, the way `Slider.Track` is, so it owns its
 * own opacity and the disabled fade sits on it directly.
 *
 * Free of React Native imports so it stays unit-testable. See AGENTS.md.
 */
export const sortableVariants = tv({
	slots: {
		root: "flex-col",
		item: "relative",
		itemActive: "z-10 rounded-lg bg-card shadow-md",
		handle: "size-11 items-center justify-center",
		handleIcon: "size-icon-md",
	},
	variants: {
		isDisabled: {
			true: { handle: "opacity-50" },
		},
	},
});

export type SortableVariantProps = VariantProps<typeof sortableVariants>;
