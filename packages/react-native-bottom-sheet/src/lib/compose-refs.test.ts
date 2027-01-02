import { describe, expect, test } from "bun:test";
import { createElement, type Ref } from "react";
import { composeRefs } from "./compose-refs";
import { Slot } from "./slot";

describe("composeRefs", () => {
	test("assigns to every ref and skips the missing ones", () => {
		const object: { current: string | null } = { current: null };
		const seen: (string | null)[] = [];
		composeRefs<string>(null, undefined, object, (node) => {
			seen.push(node);
		})("node");
		expect(object.current).toBe("node");
		expect(seen).toEqual(["node"]);
	});

	test("returns no cleanup when no ref returned one", () => {
		expect(composeRefs<string>({ current: null }, () => {})("node")).toBeUndefined();
	});

	test("runs each cleanup once and clears object refs", () => {
		const object: { current: string | null } = { current: null };
		const order: string[] = [];
		const cleanup = composeRefs<string>(
			() => () => {
				order.push("a");
			},
			object,
			() => () => {
				order.push("b");
			}
		)("node");
		cleanup?.();
		expect(order).toEqual(["a", "b"]);
		expect(object.current).toBeNull();
	});

	test("sends null to a callback with no cleanup when a sibling returned one", () => {
		const seen: (string | null)[] = [];
		const cleanup = composeRefs<string>(
			(node) => {
				seen.push(node);
			},
			() => () => {}
		)("node");
		cleanup?.();
		expect(seen).toEqual(["node", null]);
	});

	test("does not also send null to a callback that returned its own cleanup", () => {
		const seen: (string | null)[] = [];
		const cleanup = composeRefs<string>((node) => {
			seen.push(node);
			return () => {};
		})("node");
		cleanup?.();
		expect(seen).toEqual(["node"]);
	});

	test("through Slot, a plain callback ref is detached beside a child ref that returns a cleanup", () => {
		const seen: unknown[] = [];
		const element = Slot({
			children: createElement("view", { ref: () => () => {} }),
			ref: (node: unknown) => {
				seen.push(node);
			},
		});
		const { ref } = element.props as { ref: Ref<string> };
		if (typeof ref !== "function") throw new Error("Slot did not compose the refs");
		const cleanup = ref("node");
		if (typeof cleanup === "function") cleanup();
		expect(seen).toEqual(["node", null]);
	});
});
