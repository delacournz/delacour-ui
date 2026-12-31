import { describe, expect, test } from "bun:test";
import { TOKENS_CSS } from "../../styles/theme-tokens.test";
import {
	NUMBER_PAD_ACTION_VARIANTS,
	NUMBER_PAD_FOREGROUND_TOKEN,
	NUMBER_PAD_LAYOUTS,
	NUMBER_PAD_MATERIALS,
	NUMBER_PAD_MAX_FONT_SCALE,
	NUMBER_PAD_RETENTION_DISTANCE,
	NUMBER_PAD_ROWS,
	NUMBER_PAD_SHAPES,
	NUMBER_PAD_SIZES,
	NUMBER_PAD_VARIANTS,
	type NumberPadSlot,
	numberPadVariants,
	resolveKeyFeedback,
} from "./number-pad.variants";

const describeSlot = (slot: NumberPadSlot): string => {
	switch (slot.kind) {
		case "key":
			return slot.value;
		case "backspace":
			return "delete";
		default:
			return "";
	}
};

/** What `tokens.css` gives one token, in points. */
function px(name: string): number {
	const value = TOKENS_CSS.match(new RegExp(`--${name}:\\s*([\\d.]+)px;`))?.[1];
	if (value === undefined) throw new Error(`tokens.css defines no --${name} in px`);
	return Number(value);
}

describe("the layouts", () => {
	test("each is three columns by four rows", () => {
		for (const layout of NUMBER_PAD_LAYOUTS) {
			expect(NUMBER_PAD_ROWS[layout]).toHaveLength(4);
			for (const row of NUMBER_PAD_ROWS[layout]) expect(row).toHaveLength(3);
		}
	});

	test("phone ends in star, zero, hash; numeric in a gap, zero, backspace", () => {
		expect(NUMBER_PAD_ROWS.phone[3].map(describeSlot)).toEqual(["*", "0", "#"]);
		expect(NUMBER_PAD_ROWS.numeric[3].map(describeSlot)).toEqual(["", "0", "delete"]);
	});

	test("one is top left in both", () => {
		for (const layout of NUMBER_PAD_LAYOUTS) {
			expect(NUMBER_PAD_ROWS[layout].slice(0, 3).flat().map(describeSlot).join("")).toBe("123456789");
		}
	});

	test("only the phone layout carries letters, and its zero holds to plus", () => {
		const phone = NUMBER_PAD_ROWS.phone.flat();
		expect(phone.find((slot) => describeSlot(slot) === "7")).toEqual({ kind: "key", sublabel: "PQRS", value: "7" });
		expect(phone.find((slot) => describeSlot(slot) === "0")).toMatchObject({ alternate: "+", sublabel: "+" });
		for (const slot of NUMBER_PAD_ROWS.numeric.flat()) expect(slot).not.toHaveProperty("sublabel");
	});
});

describe("sizes", () => {
	test("a circle takes the token on both edges, a filled key only its height", () => {
		expect(numberPadVariants({ shape: "circle", size: "md" }).key()).toContain("size-number-pad-md");
		const fill = numberPadVariants({ shape: "fill", size: "md" }).key();
		expect(fill).toContain("h-number-pad-md");
		expect(fill).toContain("flex-1");
		expect(fill).not.toContain("size-number-pad-md");
	});

	test("the gap takes the same footprint as a key", () => {
		for (const size of NUMBER_PAD_SIZES) {
			expect(numberPadVariants({ shape: "circle", size }).spacer()).toContain(`size-number-pad-${size}`);
			expect(numberPadVariants({ shape: "fill", size }).spacer()).toContain("flex-1");
		}
	});
});

describe("the size tokens", () => {
	test("a digit over its letters fits the key at the largest text it follows", () => {
		// The tallest line of the faces a theme can pick.
		const lineHeight = 1.32;
		for (const size of NUMBER_PAD_SIZES) {
			const text = px(`text-number-pad-${size}`) + px("text-kicker");
			expect(text * lineHeight * NUMBER_PAD_MAX_FONT_SCALE).toBeLessThanOrEqual(px(`spacing-number-pad-${size}`));
		}
	});

	test("a press is kept a little further than the largest key is wide", () => {
		expect(NUMBER_PAD_RETENTION_DISTANCE).toBeGreaterThan(px("spacing-number-pad-lg"));
	});
});

describe("materials", () => {
	test("etched lifts the fills Button's does, and nothing else", () => {
		expect(NUMBER_PAD_MATERIALS).toEqual(["flat", "etched"]);
		for (const variant of NUMBER_PAD_ACTION_VARIANTS) {
			const etched = numberPadVariants({ material: "etched", variant }).key();
			expect([variant, etched.includes("shadow-etched")]).toEqual([
				variant,
				variant === "primary" || variant === "secondary" || variant === "outline",
			]);
			expect(numberPadVariants({ material: "flat", variant }).key()).not.toContain("shadow-etched");
		}
	});
});

describe("colour", () => {
	test("an icon's token is the digit's text colour", () => {
		for (const variant of NUMBER_PAD_ACTION_VARIANTS) {
			expect(numberPadVariants({ variant }).digit()).toContain(`text-${NUMBER_PAD_FOREGROUND_TOKEN[variant]}`);
		}
	});

	test("the key box holds no text colour, which a View would drop", () => {
		for (const variant of NUMBER_PAD_ACTION_VARIANTS) {
			expect(numberPadVariants({ variant }).key()).not.toMatch(/\btext-/);
		}
	});

	test("letters and digits take the regular weight, which every Android face has", () => {
		const slots = numberPadVariants({});
		for (const classes of [slots.digit(), slots.sublabel(), slots.value()]) {
			expect(classes).not.toMatch(/font-(medium|semibold|bold)/);
		}
	});

	test("the pad's own variants are the quiet half of an action's", () => {
		for (const variant of NUMBER_PAD_VARIANTS) expect(NUMBER_PAD_ACTION_VARIANTS).toContain(variant);
		expect(NUMBER_PAD_VARIANTS).not.toContain("primary" as never);
	});
});

test("a caller's className wins over the size", () => {
	expect(numberPadVariants({ size: "lg" }).key({ className: "size-12" })).not.toContain("size-number-pad-lg");
});

test("a circle shrinks under the finger, a wide key only fades", () => {
	expect(NUMBER_PAD_SHAPES).toEqual(["circle", "fill"]);
	expect(resolveKeyFeedback("circle")).toBe("scale-fade");
	expect(resolveKeyFeedback("fill")).toBe("fade");
});
