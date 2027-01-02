import { describe, expect, test } from "bun:test";
import { isInsideNativeModal, type NativeAncestor } from "./native-modal";

/** A chain of host nodes, outermost first; returns the innermost. */
function chain(...tagNames: string[]): NativeAncestor | null {
	return tagNames.reduce<NativeAncestor | null>((parentElement, tagName) => ({ parentElement, tagName }), null);
}

describe("isInsideNativeModal", () => {
	test("a screen presented as a view controller of its own is a native modal", () => {
		expect(isInsideNativeModal(chain("RN:View", "RN:RNSModalScreen", "RN:View", "RN:View"))).toBe(true);
	});

	test("React Native's Modal is a native modal on both platforms", () => {
		expect(isInsideNativeModal(chain("RN:View", "RN:ModalHostView", "RN:View"))).toBe(true);
		expect(isInsideNativeModal(chain("RN:View", "RN:RCTModalHostView", "RN:View"))).toBe(true);
	});

	test("a pushed screen is not", () => {
		expect(isInsideNativeModal(chain("RN:View", "RN:RNSScreenStack", "RN:RNSScreen", "RN:View"))).toBe(false);
	});

	test("an unmounted node, and one with no host tree to walk, is not", () => {
		expect(isInsideNativeModal(null)).toBe(false);
		expect(isInsideNativeModal({})).toBe(false);
	});
});
