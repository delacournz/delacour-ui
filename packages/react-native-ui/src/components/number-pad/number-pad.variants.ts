import type { VariantProps } from "tailwind-variants";
import { tv } from "../../lib/tv";
import type { PressableFeedback } from "../pressable/pressable.variants";

/** `phone` ends in `*` `0` `#` and carries the letters; `numeric` ends in a gap, `0` and a backspace. */
export const NUMBER_PAD_LAYOUTS = ["phone", "numeric"] as const;

/** 56, 64 and 76pt keys — `--spacing-number-pad-*` in `tokens.css`. */
export const NUMBER_PAD_SIZES = ["sm", "md", "lg"] as const;

/** The fills a whole pad takes. */
export const NUMBER_PAD_VARIANTS = ["secondary", "outline", "ghost"] as const;

/** The pad's own fills, and the two an action can stand out in. */
export const NUMBER_PAD_ACTION_VARIANTS = [...NUMBER_PAD_VARIANTS, "primary", "destructive"] as const;

/** `flat` is the default. `etched` lifts the fills a `Button`'s does; ghost and destructive stay flat. */
export const NUMBER_PAD_MATERIALS = ["flat", "etched"] as const;

/** `circle` keys keep their own width; `fill` keys share the row's. */
export const NUMBER_PAD_SHAPES = ["circle", "fill"] as const;

export type NumberPadLayout = (typeof NUMBER_PAD_LAYOUTS)[number];
export type NumberPadSize = (typeof NUMBER_PAD_SIZES)[number];
export type NumberPadVariant = (typeof NUMBER_PAD_VARIANTS)[number];
export type NumberPadActionVariant = (typeof NUMBER_PAD_ACTION_VARIANTS)[number];
export type NumberPadMaterial = (typeof NUMBER_PAD_MATERIALS)[number];
export type NumberPadShape = (typeof NUMBER_PAD_SHAPES)[number];

/** Whether a hardware keyboard types into the pad. */
export type NumberPadHardwareKeyboard = "auto" | "off";

/**
 * How far a finger may roll from where it landed and still press the key, in
 * points. A little over the largest key, so a fast thumb keeps its digit while a
 * finger dragged right away still backs out.
 */
export const NUMBER_PAD_RETENTION_DISTANCE = 80;

/**
 * The largest system text scale a key's own text follows. The digits start at
 * 24pt, and past this a digit over its letters would leave the smallest key.
 */
export const NUMBER_PAD_MAX_FONT_SCALE = 1.2;

/** Theme token whose value colours an icon on each fill. */
export const NUMBER_PAD_FOREGROUND_TOKEN: Record<NumberPadActionVariant, string> = {
	destructive: "destructive-foreground",
	ghost: "foreground",
	outline: "foreground",
	primary: "primary-foreground",
	secondary: "secondary-foreground",
};

/** One place in a layout's grid. */
export type NumberPadSlot =
	| { kind: "key"; value: string; sublabel?: string; alternate?: string }
	| { kind: "backspace" }
	| { kind: "spacer" };

const key = (value: string): NumberPadSlot => ({ kind: "key", value });
const lettered = (value: string, sublabel: string): NumberPadSlot => ({ kind: "key", sublabel, value });

/** Each layout's twelve places, top row first. `1` keeps an empty line so its digit sits level with its row. */
export const NUMBER_PAD_ROWS: Record<NumberPadLayout, readonly (readonly NumberPadSlot[])[]> = {
	numeric: [
		[key("1"), key("2"), key("3")],
		[key("4"), key("5"), key("6")],
		[key("7"), key("8"), key("9")],
		[{ kind: "spacer" }, key("0"), { kind: "backspace" }],
	],
	phone: [
		[lettered("1", ""), lettered("2", "ABC"), lettered("3", "DEF")],
		[lettered("4", "GHI"), lettered("5", "JKL"), lettered("6", "MNO")],
		[lettered("7", "PQRS"), lettered("8", "TUV"), lettered("9", "WXYZ")],
		[key("*"), { alternate: "+", kind: "key", sublabel: "+", value: "0" }, key("#")],
	],
};

/** A circle shrinks and fades; a key as wide as a third of the screen only fades, or its edges visibly jump. */
export function resolveKeyFeedback(shape: NumberPadShape): PressableFeedback {
	return shape === "circle" ? "scale-fade" : "fade";
}

/**
 * Styling for every part of a number pad.
 *
 * A size names tokens: `size-number-pad-md` for a circle, `h-number-pad-md` for a
 * key that fills its share of the row, `text-number-pad-md` for the digit. The
 * spacer takes a key's footprint, so a gap never moves the keys beside it.
 *
 * The key box holds no `text-*`: a `View` does not cascade colour to a `Text`,
 * so the digit and the letters carry their own, and an icon reads
 * {@link NUMBER_PAD_FOREGROUND_TOKEN}.
 *
 * Digits and letters are the regular weight on purpose: Android draws a medium
 * weight as regular unless the app ships that face.
 */
export const numberPadVariants = tv({
	slots: {
		root: "",
		row: "flex-row",
		key: "items-center justify-center overflow-hidden border border-transparent border-continuous",
		spacer: "",
		digit: "text-center font-sans",
		sublabel: "-mt-1 text-center font-sans text-kicker",
		/** Edge length an `Icon` composed into a key inherits. */
		icon: "",
		value: "text-center font-sans text-foreground",
		placeholder: "text-center font-sans text-muted-foreground",
	},
	variants: {
		variant: {
			secondary: {
				key: "bg-secondary",
				digit: "text-secondary-foreground",
				sublabel: "text-muted-foreground",
			},
			outline: { key: "border-border bg-transparent", digit: "text-foreground", sublabel: "text-muted-foreground" },
			ghost: { key: "bg-transparent", digit: "text-foreground", sublabel: "text-muted-foreground" },
			primary: { key: "bg-primary", digit: "text-primary-foreground", sublabel: "text-primary-foreground" },
			destructive: {
				key: "bg-destructive",
				digit: "text-destructive-foreground",
				sublabel: "text-destructive-foreground",
			},
		},
		size: {
			sm: {
				root: "gap-2.5",
				row: "gap-4",
				digit: "text-number-pad-sm",
				icon: "size-icon-xl",
				value: "text-2xl",
				placeholder: "text-2xl",
			},
			md: {
				root: "gap-3",
				row: "gap-5",
				digit: "text-number-pad-md",
				icon: "size-icon-xl",
				value: "text-3xl",
				placeholder: "text-3xl",
			},
			lg: {
				root: "gap-4",
				row: "gap-6",
				digit: "text-number-pad-lg",
				icon: "size-icon-2xl",
				value: "text-3xl",
				placeholder: "text-3xl",
			},
		},
		shape: {
			circle: { root: "items-center", row: "justify-center", key: "rounded-full" },
			fill: { root: "w-full gap-2", row: "gap-2", key: "flex-1 rounded-xl", spacer: "flex-1" },
		},
		material: { flat: {}, etched: {} },
		isDisabled: { true: { key: "opacity-50" }, false: {} },
	},
	compoundVariants: [
		{ shape: "circle", size: "sm", class: { key: "size-number-pad-sm", spacer: "size-number-pad-sm" } },
		{ shape: "circle", size: "md", class: { key: "size-number-pad-md", spacer: "size-number-pad-md" } },
		{ shape: "circle", size: "lg", class: { key: "size-number-pad-lg", spacer: "size-number-pad-lg" } },
		{ shape: "fill", size: "sm", class: { key: "h-number-pad-sm", spacer: "h-number-pad-sm" } },
		{ shape: "fill", size: "md", class: { key: "h-number-pad-md", spacer: "h-number-pad-md" } },
		{ shape: "fill", size: "lg", class: { key: "h-number-pad-lg", spacer: "h-number-pad-lg" } },
		{ material: "etched", variant: "primary", class: { key: "shadow-etched-primary" } },
		{
			material: "etched",
			variant: ["secondary", "outline"],
			class: { key: "shadow-etched dark:shadow-etched-dark" },
		},
	],
	defaultVariants: {
		isDisabled: false,
		material: "flat",
		shape: "circle",
		size: "md",
		variant: "secondary",
	},
});

export type NumberPadVariantProps = VariantProps<typeof numberPadVariants>;
