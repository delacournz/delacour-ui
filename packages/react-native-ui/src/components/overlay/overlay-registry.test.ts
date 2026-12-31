import { describe, expect, test } from "bun:test";
import {
	hasModalOverlay,
	hidesAppContent,
	INITIAL_OVERLAY_REGISTRY,
	isBelowTopModal,
	isModalOnTop,
	isTopOverlay,
	liveTopBand,
	modalHostNames,
	OVERLAY_LAYER_BASE,
	type OverlayRegistryState,
	reduceOverlayRegistry,
	topModalOverlay,
	topOverlay,
	zIndexOfOverlay,
} from "./overlay-registry";

function apply(...actions: Parameters<typeof reduceOverlayRegistry>[1][]): OverlayRegistryState {
	return actions.reduce(reduceOverlayRegistry, INITIAL_OVERLAY_REGISTRY);
}

describe("OVERLAY_LAYER_BASE", () => {
	test("orders modal under anchored under toast, all above the sheet engine's 1-up stamps", () => {
		expect(OVERLAY_LAYER_BASE.modal).toBeGreaterThanOrEqual(1000);
		expect(OVERLAY_LAYER_BASE.anchored).toBeGreaterThan(OVERLAY_LAYER_BASE.modal);
		expect(OVERLAY_LAYER_BASE.toast).toBeGreaterThan(OVERLAY_LAYER_BASE.anchored);
	});
});

describe("reduceOverlayRegistry", () => {
	test("an open overlay draws above its layer's base", () => {
		const state = apply({ type: "open", id: "a", layer: "modal" });
		expect(zIndexOfOverlay(state, "a")).toBe(OVERLAY_LAYER_BASE.modal + 1);
	});

	test("a later open in the same layer draws above the earlier one", () => {
		const state = apply({ type: "open", id: "a", layer: "modal" }, { type: "open", id: "b", layer: "modal" });
		expect(zIndexOfOverlay(state, "b")).toBeGreaterThan(zIndexOfOverlay(state, "a"));
	});

	test("the layer wins over open order", () => {
		const state = apply({ type: "open", id: "toast", layer: "toast" }, { type: "open", id: "dialog", layer: "modal" });
		expect(zIndexOfOverlay(state, "toast")).toBeGreaterThan(zIndexOfOverlay(state, "dialog"));
	});

	test("re-opening brings an overlay forward instead of duplicating it", () => {
		const state = apply(
			{ type: "open", id: "a", layer: "modal" },
			{ type: "open", id: "b", layer: "modal" },
			{ type: "open", id: "a", layer: "modal" }
		);
		expect(state.open.filter((entry) => entry.id === "a")).toHaveLength(1);
		expect(zIndexOfOverlay(state, "a")).toBeGreaterThan(zIndexOfOverlay(state, "b"));
	});

	test("a z never leaves its layer's band, however many opens came before", () => {
		let state = INITIAL_OVERLAY_REGISTRY;
		for (let i = 0; i < 5000; i++) {
			state = reduceOverlayRegistry(state, { type: "open", id: `m${i}`, layer: "modal" });
			state = reduceOverlayRegistry(state, { type: "close", id: `m${i}` });
		}
		state = reduceOverlayRegistry(state, { type: "open", id: "last", layer: "modal" });
		expect(zIndexOfOverlay(state, "last")).toBeLessThan(OVERLAY_LAYER_BASE.anchored);
	});

	test("closing an overlay that is not open returns the same state", () => {
		const state = apply({ type: "open", id: "a", layer: "modal" });
		expect(reduceOverlayRegistry(state, { type: "close", id: "nope" })).toBe(state);
	});

	test("an exiting overlay keeps its place in the z-order", () => {
		const open = apply({ type: "open", id: "a", layer: "modal" }, { type: "open", id: "b", layer: "modal" });
		const state = reduceOverlayRegistry(open, { type: "exiting", id: "a", isExiting: true });
		expect(zIndexOfOverlay(state, "a")).toBe(zIndexOfOverlay(open, "a"));
		expect(state.nextSeq).toBe(open.nextSeq);
	});

	test("re-stamping an exiting overlay keeps it exiting", () => {
		const state = apply(
			{ type: "open", id: "a", layer: "modal" },
			{ type: "exiting", id: "a", isExiting: true },
			{ type: "open", id: "a", layer: "anchored" }
		);
		expect(state.open).toEqual([expect.objectContaining({ id: "a", layer: "anchored", isExiting: true })]);
	});

	test("an exiting that changes nothing returns the same state", () => {
		const state = apply({ type: "open", id: "a", layer: "modal" });
		expect(reduceOverlayRegistry(state, { type: "exiting", id: "a", isExiting: false })).toBe(state);
		expect(reduceOverlayRegistry(state, { type: "exiting", id: "nope", isExiting: true })).toBe(state);
	});

	test("a closed overlay has no z", () => {
		const state = apply({ type: "open", id: "a", layer: "modal" }, { type: "close", id: "a" });
		expect(zIndexOfOverlay(state, "a")).toBe(0);
	});
});

describe("topOverlay / isTopOverlay", () => {
	test("is null with nothing open", () => {
		expect(topOverlay(INITIAL_OVERLAY_REGISTRY)).toBeNull();
	});

	test("an anchored overlay over a dialog is the top", () => {
		const state = apply({ type: "open", id: "dialog", layer: "modal" }, { type: "open", id: "pop", layer: "anchored" });
		expect(topOverlay(state)).toBe("pop");
		expect(isTopOverlay(state, "dialog")).toBe(false);
	});

	test("a toast never captures the back button", () => {
		const state = apply({ type: "open", id: "dialog", layer: "modal" }, { type: "open", id: "toast", layer: "toast" });
		expect(topOverlay(state)).toBe("dialog");
		expect(isTopOverlay(state, "toast")).toBe(false);
	});

	test("closing the top hands it to the one beneath", () => {
		const state = apply(
			{ type: "open", id: "a", layer: "modal" },
			{ type: "open", id: "b", layer: "modal" },
			{ type: "close", id: "b" }
		);
		expect(isTopOverlay(state, "a")).toBe(true);
	});
});

describe("hasModalOverlay", () => {
	test("is false when nothing is presented", () => {
		expect(hasModalOverlay(INITIAL_OVERLAY_REGISTRY)).toBe(false);
	});

	test("is true while a modal overlay is presented", () => {
		const state = reduceOverlayRegistry(INITIAL_OVERLAY_REGISTRY, { type: "open", id: "dialog", layer: "modal" });
		expect(hasModalOverlay(state)).toBe(true);
	});

	test("ignores anchored overlays and toasts", () => {
		let state = reduceOverlayRegistry(INITIAL_OVERLAY_REGISTRY, { type: "open", id: "popover", layer: "anchored" });
		state = reduceOverlayRegistry(state, { type: "open", id: "toast", layer: "toast" });
		expect(hasModalOverlay(state)).toBe(false);
	});

	test("is false while the only modal overlay is exiting, so focus can return to its trigger", () => {
		const state = apply(
			{ type: "open", id: "dialog", layer: "modal" },
			{ type: "exiting", id: "dialog", isExiting: true }
		);
		expect(hasModalOverlay(state)).toBe(false);
	});

	test("is true again when an exiting modal reopens", () => {
		const state = apply(
			{ type: "open", id: "dialog", layer: "modal" },
			{ type: "exiting", id: "dialog", isExiting: true },
			{ type: "exiting", id: "dialog", isExiting: false }
		);
		expect(hasModalOverlay(state)).toBe(true);
	});

	test("stays true while another modal overlay is still open", () => {
		const state = apply(
			{ type: "open", id: "lower", layer: "modal" },
			{ type: "open", id: "upper", layer: "modal" },
			{ type: "exiting", id: "upper", isExiting: true }
		);
		expect(hasModalOverlay(state)).toBe(true);
	});

	test("is false again once the last modal overlay closes", () => {
		let state = reduceOverlayRegistry(INITIAL_OVERLAY_REGISTRY, { type: "open", id: "dialog", layer: "modal" });
		state = reduceOverlayRegistry(state, { type: "close", id: "dialog" });
		expect(hasModalOverlay(state)).toBe(false);
	});
});

describe("hidesAppContent", () => {
	test("is true while a teleported modal is open", () => {
		const state = apply({ type: "open", id: "dialog", layer: "modal", isInApp: false });
		expect(hidesAppContent(state)).toBe(true);
	});

	test("is false while the only open modal draws inside the app content", () => {
		const state = apply({ type: "open", id: "dialog", layer: "modal", isInApp: true });
		expect(hidesAppContent(state)).toBe(false);
	});

	test("is true when a teleported modal is open beside one drawn in the app", () => {
		const state = apply(
			{ type: "open", id: "inline", layer: "modal", isInApp: true },
			{ type: "open", id: "teleported", layer: "modal", isInApp: false }
		);
		expect(hidesAppContent(state)).toBe(true);
	});

	test("is false while the only teleported modal is exiting", () => {
		const state = apply(
			{ type: "open", id: "dialog", layer: "modal", isInApp: false },
			{ type: "exiting", id: "dialog", isExiting: true }
		);
		expect(hidesAppContent(state)).toBe(false);
	});

	test("ignores anchored overlays and toasts", () => {
		const state = apply(
			{ type: "open", id: "pop", layer: "anchored", isInApp: false },
			{ type: "open", id: "toast", layer: "toast", isInApp: false }
		);
		expect(hidesAppContent(state)).toBe(false);
	});

	test("a modal drawn in the app still stacks as the top modal", () => {
		const state = apply(
			{ type: "open", id: "lower", layer: "modal", isInApp: false },
			{ type: "open", id: "upper", layer: "modal", isInApp: true }
		);
		expect(topModalOverlay(state)).toBe("upper");
		expect(isBelowTopModal(state, "lower")).toBe(true);
	});
});

describe("topModalOverlay / isBelowTopModal", () => {
	test("is null with no modal open", () => {
		const state = apply({ type: "open", id: "pop", layer: "anchored" });
		expect(topModalOverlay(state)).toBeNull();
		expect(isBelowTopModal(state, "pop")).toBe(false);
	});

	test("hides a dialog under another dialog, never the top one", () => {
		const state = apply({ type: "open", id: "lower", layer: "modal" }, { type: "open", id: "upper", layer: "modal" });
		expect(topModalOverlay(state)).toBe("upper");
		expect(isBelowTopModal(state, "lower")).toBe(true);
		expect(isBelowTopModal(state, "upper")).toBe(false);
	});

	test("leaves a popover or toast above the top dialog reachable", () => {
		const state = apply(
			{ type: "open", id: "dialog", layer: "modal" },
			{ type: "open", id: "pop", layer: "anchored" },
			{ type: "open", id: "toast", layer: "toast" }
		);
		expect(isBelowTopModal(state, "pop")).toBe(false);
		expect(isBelowTopModal(state, "toast")).toBe(false);
	});

	test("an exiting top dialog hands screen readers to the one under it", () => {
		const state = apply(
			{ type: "open", id: "lower", layer: "modal" },
			{ type: "open", id: "upper", layer: "modal" },
			{ type: "exiting", id: "upper", isExiting: true }
		);
		expect(topModalOverlay(state)).toBe("lower");
		expect(isBelowTopModal(state, "lower")).toBe(false);
		expect(isBelowTopModal(state, "upper")).toBe(false);
	});

	test("an overlay that is not open is not below anything", () => {
		const state = apply({ type: "open", id: "dialog", layer: "modal" });
		expect(isBelowTopModal(state, "nope")).toBe(false);
	});
});

describe("isModalOnTop", () => {
	test("is true with no registry or no id: the container is its own top", () => {
		expect(isModalOnTop(null, "a")).toBe(true);
		expect(isModalOnTop(INITIAL_OVERLAY_REGISTRY, undefined)).toBe(true);
	});

	test("is true for an id the registry has not heard of yet", () => {
		expect(isModalOnTop(INITIAL_OVERLAY_REGISTRY, "a")).toBe(true);
	});

	test("is true for the top modal and false for one under it", () => {
		const state = apply({ type: "open", id: "a", layer: "modal" }, { type: "open", id: "b", layer: "modal" });
		expect(isModalOnTop(state, "b")).toBe(true);
		expect(isModalOnTop(state, "a")).toBe(false);
	});

	test("an anchored overlay over a dialog is the top, and the dialog is not", () => {
		const state = apply(
			{ type: "open", id: "dialog", layer: "modal" },
			{ type: "open", id: "menu", layer: "anchored" }
		);
		expect(isModalOnTop(state, "menu")).toBe(true);
		expect(isModalOnTop(state, "dialog")).toBe(false);
	});

	test("a passive overlay over a dialog does not take the top from it", () => {
		const state = apply(
			{ type: "open", id: "dialog", layer: "modal" },
			{ type: "open", id: "tooltip", layer: "anchored", isPassive: true }
		);
		expect(isModalOnTop(state, "dialog")).toBe(true);
		expect(isModalOnTop(state, "tooltip")).toBe(false);
	});

	test("an exiting overlay is not on top, and the one under it is again", () => {
		const state = apply(
			{ type: "open", id: "a", layer: "modal" },
			{ type: "open", id: "b", layer: "modal" },
			{ type: "exiting", id: "b", isExiting: true }
		);
		expect(isModalOnTop(state, "b")).toBe(false);
		expect(isModalOnTop(state, "a")).toBe(true);
	});

	test("a toast above a dialog does not take the top from it", () => {
		const state = apply({ type: "open", id: "dialog", layer: "modal" }, { type: "open", id: "toast", layer: "toast" });
		expect(isModalOnTop(state, "dialog")).toBe(true);
		expect(isModalOnTop(state, "toast")).toBe(false);
	});
});

describe("liveTopBand", () => {
	test("is null with nothing open, so a sheet keeps its own band", () => {
		expect(liveTopBand(INITIAL_OVERLAY_REGISTRY)).toBeNull();
		expect(liveTopBand(apply({ type: "open", id: "toast", layer: "toast" }))).toBeNull();
	});

	test("is the band the overlay on top draws in", () => {
		const dialog = apply({ type: "open", id: "dialog", layer: "modal" });
		expect(liveTopBand(dialog)).toBe("modal");
		expect(liveTopBand(reduceOverlayRegistry(dialog, { type: "open", id: "menu", layer: "anchored" }))).toBe(
			"anchored"
		);
	});

	test("is the band of a raised dialog, not the kind of overlay it is", () => {
		expect(liveTopBand(raisedDialog())).toBe("anchored");
	});

	test("ignores an overlay that is leaving and one that is read past", () => {
		const dialog = apply({ type: "open", id: "dialog", layer: "modal" });
		expect(liveTopBand(reduceOverlayRegistry(dialog, { type: "exiting", id: "dialog", isExiting: true }))).toBeNull();
		expect(liveTopBand(apply({ type: "open", id: "tip", layer: "anchored", isPassive: true }))).toBeNull();
	});
});

/** What `presentAbove` does: a sheet joins the band of the overlay on top, or stays out with none up. */
function openSheet(state: OverlayRegistryState, id: string): OverlayRegistryState {
	const band = liveTopBand(state);
	return band === null ? state : reduceOverlayRegistry(state, { type: "open", id, layer: "modal", band });
}

/** A popover, a sheet over it, a dialog over that, and the sheet closed: the dialog keeps the popover band. */
function raisedDialog(): OverlayRegistryState {
	const sheet = openSheet(apply({ type: "open", id: "popover", layer: "anchored" }), "sheet");
	const dialog = reduceOverlayRegistry(sheet, { type: "open", id: "dialog", layer: "modal" });
	return reduceOverlayRegistry(dialog, { type: "close", id: "sheet" });
}

describe("a sheet over an overlay", () => {
	test("over a dialog draws above it, below a later dialog, and takes the back button", () => {
		const both = openSheet(apply({ type: "open", id: "dialog", layer: "modal" }), "sheet");
		expect(zIndexOfOverlay(both, "sheet")).toBeGreaterThan(zIndexOfOverlay(both, "dialog"));
		expect(topOverlay(both)).toBe("sheet");
		const later = reduceOverlayRegistry(both, { type: "open", id: "confirm", layer: "modal" });
		expect(zIndexOfOverlay(later, "confirm")).toBeGreaterThan(zIndexOfOverlay(later, "sheet"));
	});

	test("over a dialog raised to the popover band draws above it and holds back and the screen reader", () => {
		const state = openSheet(raisedDialog(), "second");
		expect(zIndexOfOverlay(state, "second")).toBeGreaterThan(zIndexOfOverlay(state, "dialog"));
		expect(topOverlay(state)).toBe("second");
		expect(topModalOverlay(state)).toBe("second");
		expect(isBelowTopModal(state, "dialog")).toBe(true);
		expect(isBelowTopModal(state, "popover")).toBe(true);
		expect(isModalOnTop(state, "dialog")).toBe(false);
	});

	test("the same order without the popover stays in the modal band", () => {
		const dialog = apply({ type: "open", id: "dialog", layer: "modal" });
		const state = openSheet(dialog, "second");
		expect(zIndexOfOverlay(state, "second")).toBeGreaterThan(zIndexOfOverlay(state, "dialog"));
		expect(zIndexOfOverlay(state, "second")).toBeLessThan(OVERLAY_LAYER_BASE.anchored);
	});

	test("a toast and a tooltip on top are read past", () => {
		const covered = [
			{ type: "open", id: "toast", layer: "toast" } as const,
			{ type: "open", id: "tip", layer: "anchored", isPassive: true } as const,
		].reduce(reduceOverlayRegistry, raisedDialog());
		const state = openSheet(covered, "second");
		expect(zIndexOfOverlay(state, "second")).toBeGreaterThan(zIndexOfOverlay(state, "dialog"));
		expect(zIndexOfOverlay(state, "second")).toBeLessThan(zIndexOfOverlay(state, "toast"));
	});

	test("opened while the raised dialog exits, it is over the popover left up and over the dialog", () => {
		const exiting = reduceOverlayRegistry(raisedDialog(), { type: "exiting", id: "dialog", isExiting: true });
		const state = openSheet(exiting, "second");
		expect(zIndexOfOverlay(state, "second")).toBeGreaterThan(zIndexOfOverlay(state, "dialog"));
		expect(zIndexOfOverlay(state, "second")).toBeGreaterThan(zIndexOfOverlay(state, "popover"));
	});

	test("a second dialog opened from the second sheet is over all of it", () => {
		const state = reduceOverlayRegistry(openSheet(raisedDialog(), "second"), {
			type: "open",
			id: "confirm",
			layer: "modal",
		});
		expect(zIndexOfOverlay(state, "confirm")).toBeGreaterThan(zIndexOfOverlay(state, "second"));
		expect(topOverlay(state)).toBe("confirm");
		expect(isBelowTopModal(state, "second")).toBe(true);
	});

	test("over a popover is still a modal: the popover and the app are out of a screen reader's reach", () => {
		const state = openSheet(apply({ type: "open", id: "popover", layer: "anchored", hostName: "screen" }), "sheet");
		expect(topModalOverlay(state)).toBe("sheet");
		expect(isBelowTopModal(state, "popover")).toBe(true);
		expect(hidesAppContent(state)).toBe(true);
		expect(modalHostNames(state)).toEqual(["root"]);
	});
});

describe("a dialog raised to the popover band", () => {
	test("is still a modal: it holds back, focus, the app and its host", () => {
		const state = raisedDialog();
		expect(topOverlay(state)).toBe("dialog");
		expect(isModalOnTop(state, "dialog")).toBe(true);
		expect(hasModalOverlay(state)).toBe(true);
		expect(hidesAppContent(state)).toBe(true);
		expect(topModalOverlay(state)).toBe("dialog");
		expect(isBelowTopModal(state, "popover")).toBe(true);
		expect(modalHostNames(state)).toEqual(["root"]);
	});

	test("a dialog opened from it draws over it, with no sheet left", () => {
		const state = reduceOverlayRegistry(raisedDialog(), { type: "open", id: "confirm", layer: "modal" });
		expect(zIndexOfOverlay(state, "confirm")).toBeGreaterThan(zIndexOfOverlay(state, "dialog"));
		expect(isBelowTopModal(state, "dialog")).toBe(true);
	});

	test("keeps its band when it is opened again", () => {
		const state = reduceOverlayRegistry(raisedDialog(), { type: "open", id: "dialog", layer: "modal" });
		expect(zIndexOfOverlay(state, "dialog")).toBeGreaterThan(zIndexOfOverlay(state, "popover"));
	});
});

describe("modalHostNames", () => {
	test("names the host each open modal draws in", () => {
		const state = apply(
			{ type: "open", id: "dialog", layer: "modal", hostName: "screen" },
			{ type: "open", id: "toast", layer: "toast", hostName: "window" }
		);
		expect(modalHostNames(state)).toEqual(["screen"]);
	});

	test("lets go once the modal starts to exit", () => {
		const state = apply(
			{ type: "open", id: "dialog", layer: "modal", hostName: "screen" },
			{ type: "exiting", id: "dialog", isExiting: true }
		);
		expect(modalHostNames(state)).toEqual([]);
	});
});
