export type { NumberPadLabels } from "../../lib/labels";
export { NumberPad, type NumberPadProps } from "./number-pad";
export { type NumberPadContextValue, useNumberPad, useNumberPadContext } from "./number-pad.context";
export {
	appendKey,
	type BackspaceTick,
	deleteLast,
	type HardwareEdit,
	maskValue,
	NUMBER_PAD_CLEAR_TICK,
	NUMBER_PAD_MASK,
	NUMBER_PAD_REPEAT_DELAY_MS,
	NUMBER_PAD_REPEAT_INTERVAL_MS,
	type NumberPadEdit,
	replaceLast,
	resolveBackspaceTick,
	resolveHardwareEdit,
	resolveTickDelay,
} from "./number-pad.editing";
export {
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
	type NumberPadActionVariant,
	type NumberPadHardwareKeyboard,
	type NumberPadLayout,
	type NumberPadMaterial,
	type NumberPadShape,
	type NumberPadSize,
	type NumberPadSlot,
	type NumberPadVariant,
	type NumberPadVariantProps,
	numberPadVariants,
} from "./number-pad.variants";
export type { NumberPadActionProps } from "./number-pad-action";
export type { NumberPadBackspaceProps } from "./number-pad-backspace";
export type { NumberPadKeyProps } from "./number-pad-key";
export type { NumberPadRowProps } from "./number-pad-row";
export type { NumberPadSpacerProps } from "./number-pad-spacer";
export type { NumberPadValueProps } from "./number-pad-value";
