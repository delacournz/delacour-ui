import { describe, expect, test } from "bun:test";
import {
	appendKey,
	deleteLast,
	describeValue,
	maskValue,
	NUMBER_PAD_CLEAR_TICK,
	NUMBER_PAD_MASK,
	NUMBER_PAD_REPEAT_DELAY_MS,
	NUMBER_PAD_REPEAT_INTERVAL_MS,
	replaceLast,
	resolveBackspaceTick,
	resolveHardwareEdit,
	resolveHoldMs,
	resolveTickDelay,
	speakKey,
	spellOut,
} from "./number-pad.editing";

const NAMES: Record<string, string> = { "#": "hash", "*": "star", "+": "plus" };
const character = (char: string) => NAMES[char] ?? char;

describe("appendKey", () => {
	test("appends to the end", () => {
		expect(appendKey("55", "5")).toEqual({ applied: true, value: "555" });
		expect(appendKey("", "*")).toEqual({ applied: true, value: "*" });
	});

	test("refuses a key past maxLength and leaves the value alone", () => {
		expect(appendKey("1234", "5", 4)).toEqual({ applied: false, value: "1234" });
		expect(appendKey("123", "5", 4)).toEqual({ applied: true, value: "1235" });
	});

	test("a key of several characters goes in whole or not at all", () => {
		expect(appendKey("12", "00", 4)).toEqual({ applied: true, value: "1200" });
		expect(appendKey("123", "00", 4)).toEqual({ applied: false, value: "123" });
	});

	test("maxLength 0 takes nothing", () => {
		expect(appendKey("", "1", 0).applied).toBe(false);
	});
});

describe("replaceLast", () => {
	test("swaps a key just typed for its alternate", () => {
		expect(replaceLast("0", "0", "+")).toEqual({ applied: true, value: "+" });
		expect(replaceLast("550", "0", "+")).toEqual({ applied: true, value: "55+" });
	});

	test("leaves a value that no longer ends in that key", () => {
		expect(replaceLast("551", "0", "+")).toEqual({ applied: false, value: "551" });
		expect(replaceLast("", "0", "+")).toEqual({ applied: false, value: "" });
	});

	test("counts the swapped length against maxLength", () => {
		expect(replaceLast("1230", "0", "+", 4)).toEqual({ applied: true, value: "123+" });
		expect(replaceLast("1230", "0", "00", 4)).toEqual({ applied: false, value: "1230" });
	});
});

describe("deleteLast", () => {
	test("removes one character, and nothing from empty", () => {
		expect(deleteLast("123")).toBe("12");
		expect(deleteLast("1")).toBe("");
		expect(deleteLast("")).toBe("");
	});
});

describe("the backspace hold", () => {
	test("the press deletes, repeats delete, then the hold clears", () => {
		expect(resolveBackspaceTick(0)).toBe("delete");
		expect(resolveBackspaceTick(1)).toBe("delete");
		expect(resolveBackspaceTick(NUMBER_PAD_CLEAR_TICK - 1)).toBe("delete");
		expect(resolveBackspaceTick(NUMBER_PAD_CLEAR_TICK)).toBe("clear");
		expect(resolveBackspaceTick(NUMBER_PAD_CLEAR_TICK + 5)).toBe("clear");
	});

	test("waits before the first repeat, then keeps an even pace", () => {
		expect(resolveTickDelay(1)).toBe(NUMBER_PAD_REPEAT_DELAY_MS);
		expect(resolveTickDelay(2)).toBe(NUMBER_PAD_REPEAT_INTERVAL_MS);
		expect(resolveTickDelay(9)).toBe(NUMBER_PAD_REPEAT_INTERVAL_MS);
	});

	test("a slow tap is not a repeat, and a clear takes over a second", () => {
		expect(NUMBER_PAD_REPEAT_DELAY_MS).toBeGreaterThanOrEqual(300);
		expect(resolveHoldMs(NUMBER_PAD_CLEAR_TICK)).toBeGreaterThan(1000);
		expect(resolveHoldMs(NUMBER_PAD_CLEAR_TICK)).toBeLessThan(2000);
	});
});

describe("resolveHardwareEdit", () => {
	const accepts = (char: string) => "0123456789*#".includes(char);

	test("text added to the end is that many keys", () => {
		expect(resolveHardwareEdit({ accepts, next: "555", previous: "55" })).toEqual({ keys: ["5"], kind: "type" });
		expect(resolveHardwareEdit({ accepts, next: "12", previous: "" })).toEqual({ keys: ["1", "2"], kind: "type" });
	});

	test("a character with no key on the pad is dropped", () => {
		expect(resolveHardwareEdit({ accepts, next: "5a", previous: "5" })).toEqual({ kind: "none" });
		expect(resolveHardwareEdit({ accepts, next: "5a6", previous: "5" })).toEqual({ keys: ["6"], kind: "type" });
	});

	test("text taken off the end is a deletion of that many", () => {
		expect(resolveHardwareEdit({ accepts, next: "5", previous: "55" })).toEqual({ count: 1, kind: "delete" });
		expect(resolveHardwareEdit({ accepts, next: "", previous: "555" })).toEqual({ count: 3, kind: "delete" });
	});

	test("an edit anywhere else is ignored", () => {
		expect(resolveHardwareEdit({ accepts, next: "95", previous: "55" })).toEqual({ kind: "none" });
		expect(resolveHardwareEdit({ accepts, next: "55", previous: "55" })).toEqual({ kind: "none" });
	});
});

describe("speech", () => {
	test("spells characters apart, naming the symbols", () => {
		expect(spellOut("555*", character)).toBe("5 5 5 star");
		expect(spellOut("", character)).toBe("");
	});

	test("a key is its digit then its letters, spelled apart", () => {
		expect(speakKey({ character, sublabel: "ABC", value: "2" })).toBe("2, A B C");
		expect(speakKey({ character, value: "2" })).toBe("2");
		expect(speakKey({ character, sublabel: "", value: "1" })).toBe("1");
		expect(speakKey({ character, value: "#" })).toBe("hash");
	});

	test("a sub-label that is the alternate is named, not spelled", () => {
		expect(speakKey({ character, sublabel: "+", value: "0" })).toBe("0, plus");
	});

	test("a value of several digits is one number of digits, read apart", () => {
		expect(speakKey({ character, value: "00" })).toBe("0 0");
	});

	const labels = {
		character,
		empty: "Empty",
		entered: (count: number, max?: number) => (max === undefined ? `${count} entered` : `${count} of ${max} entered`),
	};

	test("a value is spelled out, and an empty one says so", () => {
		expect(describeValue({ isMasked: false, labels, value: "55#" })).toBe("5 5 hash");
		expect(describeValue({ isMasked: false, labels, value: "" })).toBe("Empty");
	});

	test("a masked value is only ever counted", () => {
		const spoken = describeValue({ isMasked: true, labels, maxLength: 4, value: "123" });
		expect(spoken).toBe("3 of 4 entered");
		expect(describeValue({ isMasked: true, labels, value: "987" })).toBe("3 entered");
		expect(describeValue({ isMasked: true, labels, maxLength: 4, value: "" })).toBe("0 of 4 entered");
	});

	test("the mask draws one mark per character", () => {
		expect(maskValue("1234")).toBe(NUMBER_PAD_MASK.repeat(4));
		expect(maskValue("")).toBe("");
	});
});
