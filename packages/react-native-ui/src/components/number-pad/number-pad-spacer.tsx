import type { ReactElement } from "react";
import { View, type ViewProps } from "react-native";
import { useNumberPadPart } from "./number-pad.context";
import { numberPadVariants } from "./number-pad.variants";

export type NumberPadSpacerProps = ViewProps & { className?: string };

/** An empty place in a row, the size of a key, so the keys beside it stay in their columns. */
export function NumberPadSpacer({ className, ...props }: NumberPadSpacerProps): ReactElement {
	const { shape, size } = useNumberPadPart("NumberPad.Spacer");
	return <View className={numberPadVariants({ shape, size }).spacer({ className })} pointerEvents="none" {...props} />;
}
NumberPadSpacer.displayName = "DelacourUI.NumberPad.Spacer";
