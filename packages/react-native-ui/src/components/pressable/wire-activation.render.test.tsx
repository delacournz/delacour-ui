import { afterEach, describe, expect, jest, test } from "@jest/globals";
import { type AccessibilityActionEvent, Platform } from "react-native";
import { wireActivation } from "./wire-activation";

const originalOS = Platform.OS;
const setPlatform = (os: typeof Platform.OS): void => {
	Object.defineProperty(Platform, "OS", { configurable: true, get: () => os });
};
const event = (actionName: string) => ({ nativeEvent: { actionName } }) as AccessibilityActionEvent;
const STEPS = [{ name: "increment" }, { name: "decrement" }] as const;

describe("wireActivation", () => {
	afterEach(() => setPlatform(originalOS));

	test("iOS: answers the double-tap and lists nothing for it", () => {
		setPlatform("ios");
		const onActivate = jest.fn();
		const wired = wireActivation({ actions: STEPS, onActivate });
		expect(wired.accessibilityActions).toBe(STEPS);
		wired.onAccessibilityTap?.();
		expect(onActivate).toHaveBeenCalledTimes(1);
	});

	test("Android: lists `activate` last, as the same array on every call", () => {
		setPlatform("android");
		const onActivate = jest.fn();
		const wired = wireActivation({ actions: STEPS, onActivate });
		expect(wired.accessibilityActions).toEqual([...STEPS, { name: "activate" }]);
		expect(wireActivation({ actions: STEPS }).accessibilityActions).toBe(wired.accessibilityActions);
		expect(wired.onAccessibilityTap).toBeUndefined();
		wired.onAccessibilityAction?.(event("activate"));
		expect(onActivate).toHaveBeenCalledTimes(1);
	});

	test("Android: a label names what TalkBack says the double-tap does, and a new one replaces it", () => {
		setPlatform("android");
		const labelled = (activateLabel: string) => wireActivation({ actions: STEPS, activateLabel }).accessibilityActions;
		expect(labelled("draw")).toEqual([...STEPS, { label: "draw", name: "activate" }]);
		expect(labelled("draw")).toBe(labelled("draw"));
		expect(labelled("zeichnen")).toEqual([...STEPS, { label: "zeichnen", name: "activate" }]);
	});

	test("iOS: a label lists nothing", () => {
		setPlatform("ios");
		expect(wireActivation({ actions: STEPS, activateLabel: "draw" }).accessibilityActions).toBe(STEPS);
	});

	test.each(["ios", "android"] as const)("%s: `activate` never reaches onAction, and every other action does", (os) => {
		setPlatform(os);
		const onAction = jest.fn();
		const wired = wireActivation({ actions: STEPS, onAction });
		wired.onAccessibilityAction?.(event("activate"));
		wired.onAccessibilityTap?.();
		expect(onAction).not.toHaveBeenCalled();
		wired.onAccessibilityAction?.(event("decrement"));
		expect(onAction).toHaveBeenCalledTimes(1);
	});

	test.each(["ios", "android"] as const)("%s: unwired, it adds nothing", (os) => {
		setPlatform(os);
		const wired = wireActivation({ actions: STEPS, isWired: false, onActivate: jest.fn() });
		expect(wired.accessibilityActions).toBe(STEPS);
		expect(wired.onAccessibilityTap).toBeUndefined();
	});

	test("a caller that lists `activate` itself owns it", () => {
		setPlatform("android");
		const onAction = jest.fn();
		const onActivate = jest.fn();
		const actions = [{ label: "Open", name: "activate" }];
		const wired = wireActivation({ actions, onAction, onActivate });
		expect(wired.accessibilityActions).toBe(actions);
		wired.onAccessibilityAction?.(event("activate"));
		expect(onAction).toHaveBeenCalledTimes(1);
		expect(onActivate).not.toHaveBeenCalled();
	});
});
