import { describe, expect, test } from "bun:test";
import {
	type OverlayHostQuery,
	ROOT_OVERLAY_HOST,
	resolveFloatingHost,
	resolveOverlayHost,
	WINDOW_OVERLAY_HOST,
} from "./overlay-host";

const PUSHED: OverlayHostQuery = {
	hostName: undefined,
	nearest: null,
	floating: ROOT_OVERLAY_HOST,
	isInNativeModal: false,
	hasWindow: true,
	isToast: false,
};

describe("resolveOverlayHost", () => {
	test("an overlay in an ordinary screen draws in the root host", () => {
		expect(resolveOverlayHost(PUSHED)).toBe(ROOT_OVERLAY_HOST);
	});

	test("an overlay in a native modal draws in the host its screen mounted", () => {
		expect(resolveOverlayHost({ ...PUSHED, isInNativeModal: true, nearest: "screen" })).toBe("screen");
	});

	test("an overlay in a native modal with no host draws in the window layer", () => {
		expect(resolveOverlayHost({ ...PUSHED, isInNativeModal: true })).toBe(WINDOW_OVERLAY_HOST);
	});

	test("with no window layer it falls back to the topmost host", () => {
		expect(resolveOverlayHost({ ...PUSHED, isInNativeModal: true, hasWindow: false })).toBe(ROOT_OVERLAY_HOST);
	});

	test("an overlay written outside a modal follows the topmost modal's host", () => {
		expect(resolveOverlayHost({ ...PUSHED, floating: "screen" })).toBe("screen");
	});

	test("a toast draws in the window layer wherever it was called", () => {
		expect(resolveOverlayHost({ ...PUSHED, isToast: true })).toBe(WINDOW_OVERLAY_HOST);
		expect(resolveOverlayHost({ ...PUSHED, isToast: true, nearest: "screen" })).toBe(WINDOW_OVERLAY_HOST);
	});

	test("a toast with no window layer follows the topmost host", () => {
		expect(resolveOverlayHost({ ...PUSHED, isToast: true, hasWindow: false, floating: "viewer" })).toBe("viewer");
	});

	test("an explicit hostName wins over everything", () => {
		expect(
			resolveOverlayHost({ ...PUSHED, hostName: "mine", isInNativeModal: true, isToast: true, nearest: "screen" })
		).toBe("mine");
	});
});

describe("resolveFloatingHost", () => {
	test("is the host registered last, else the root", () => {
		expect(resolveFloatingHost(null, [])).toBe(ROOT_OVERLAY_HOST);
		expect(resolveFloatingHost(null, ["first", "second"])).toBe("second");
	});

	test("an open overlay stays where it opened when a modal is presented over it", () => {
		expect(resolveFloatingHost(ROOT_OVERLAY_HOST, ["screen"])).toBe(ROOT_OVERLAY_HOST);
		expect(resolveFloatingHost("first", ["first", "second"])).toBe("first");
	});

	test("an open overlay whose host went away moves to the topmost one left", () => {
		expect(resolveFloatingHost("second", ["first"])).toBe("first");
		expect(resolveFloatingHost("first", [])).toBe(ROOT_OVERLAY_HOST);
	});
});
