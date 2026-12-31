import type { ReactElement } from "react";
import { Text, type TextProps } from "../text";
import { useNumberPadPart, useNumberPadValue } from "./number-pad.context";
import { describeValue } from "./number-pad.editing";
import { NUMBER_PAD_MAX_FONT_SCALE, numberPadVariants } from "./number-pad.variants";

export type NumberPadValueProps = Omit<TextProps, "children"> & {
	/** Shown while the value is empty. The line keeps its height without one. */
	placeholder?: string;
	/**
	 * How the value is drawn: grouped as a phone number, or as an amount. Never
	 * called on a masked pad, so it cannot unmask one.
	 */
	format?: (value: string) => string;
	className?: string;
};

/** Holds the line open while there is nothing to draw, so the keys never move. */
const EMPTY_LINE = "\u00a0";

/**
 * What has been typed, on one line that shrinks to fit.
 *
 * A screen reader hears the characters one at a time, or a count when the pad is
 * masked, whatever `format` draws. It is not a live region: the pad announces
 * each change itself, whether or not this part is on screen.
 */
export function NumberPadValue({ className, format, placeholder, ...props }: NumberPadValueProps): ReactElement {
	const { isMasked, labels, maxLength, size } = useNumberPadPart("NumberPad.Value");
	const { displayValue, value } = useNumberPadValue();
	const isEmpty = value === "";
	const slots = numberPadVariants({ size });
	const filled = format === undefined || isMasked ? displayValue : format(value);

	return (
		<Text
			accessibilityLabel={`${labels.value}, ${describeValue({ isMasked, labels, maxLength, value })}`}
			accessible
			adjustsFontSizeToFit
			className={isEmpty ? slots.placeholder({ className }) : slots.value({ className })}
			maxFontSizeMultiplier={NUMBER_PAD_MAX_FONT_SCALE}
			minimumFontScale={0.5}
			numberOfLines={1}
			{...props}
		>
			{isEmpty ? placeholder || EMPTY_LINE : filled}
		</Text>
	);
}
NumberPadValue.displayName = "DelacourUI.NumberPad.Value";
