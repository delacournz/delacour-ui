import type { ReactElement, ReactNode } from "react";
import { View, type ViewProps } from "react-native";
import { useNumberPadPart } from "./number-pad.context";
import { numberPadVariants } from "./number-pad.variants";

export type NumberPadRowProps = ViewProps & {
	className?: string;
	children?: ReactNode;
};

/** A pad reads 1, 2, 3 from the left in every language, a right-to-left one included. */
const LEFT_TO_RIGHT = { direction: "ltr" } as const;

/** One row of keys, at the pad's own gap. Always laid out left to right. */
export function NumberPadRow({ className, style, ...props }: NumberPadRowProps): ReactElement {
	const { shape, size } = useNumberPadPart("NumberPad.Row");
	return (
		<View className={numberPadVariants({ shape, size }).row({ className })} style={[LEFT_TO_RIGHT, style]} {...props} />
	);
}
NumberPadRow.displayName = "DelacourUI.NumberPad.Row";
