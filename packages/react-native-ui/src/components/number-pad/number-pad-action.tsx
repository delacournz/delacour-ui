import { type ReactElement, type ReactNode, useCallback, useMemo } from "react";
import { IconDefaultsProvider } from "../icon";
import { Pressable, type PressableProps } from "../pressable";
import { Text } from "../text";
import { TextClassProvider } from "../text/text.context";
import { useNumberPadPart } from "./number-pad.context";
import {
	NUMBER_PAD_FOREGROUND_TOKEN,
	NUMBER_PAD_MAX_FONT_SCALE,
	type NumberPadActionVariant,
	numberPadVariants,
	resolveKeyFeedback,
} from "./number-pad.variants";

export type NumberPadActionProps = Omit<
	PressableProps,
	"accessibilityLabel" | "asChild" | "children" | "disabled" | "fireOn" | "pressRetention" | "pressRetentionDistance"
> & {
	/** What the key does. Required: an action is usually an icon, with no text to read. */
	accessibilityLabel: string;
	/** Defaults to the pad's own fill. `primary` and `destructive` stand out from the keys. */
	variant?: NumberPadActionVariant;
	isDisabled?: boolean;
	/** An `Icon` inherits the key's size and colour; a string is drawn like a digit. */
	children?: ReactNode;
};

/**
 * A free place in the grid: call, confirm, scan a face.
 *
 * It types nothing, so unlike a key it always fires on release and drops the
 * press when the finger leaves: placing a call has to be something a person can
 * back out of, whatever the digits beside it do. Like a key it takes the hardware
 * keyboard from another pad, before `onPress`, which may focus something else.
 */
export function NumberPadAction({
	variant: variantProp,
	isDisabled: isDisabledProp = false,
	haptic: hapticProp,
	className,
	children,
	onPress,
	...props
}: NumberPadActionProps): ReactElement {
	const pad = useNumberPadPart("NumberPad.Action");
	const { takeKeyboard } = pad;
	const isDisabled = pad.isDisabled || isDisabledProp;
	const variant = variantProp ?? pad.variant;
	const slots = numberPadVariants({ isDisabled, material: pad.material, shape: pad.shape, size: pad.size, variant });
	const iconClass = slots.icon();
	const iconDefaults = useMemo(
		() => ({ className: iconClass, color: NUMBER_PAD_FOREGROUND_TOKEN[variant] }),
		[iconClass, variant]
	);
	const handlePress = useCallback(() => {
		takeKeyboard();
		onPress?.();
	}, [onPress, takeKeyboard]);

	return (
		<Pressable
			className={slots.key({ className })}
			disabled={isDisabled}
			feedback={resolveKeyFeedback(pad.shape)}
			haptic={hapticProp ?? pad.haptic}
			onPress={handlePress}
			{...props}
		>
			<IconDefaultsProvider value={iconDefaults}>
				<TextClassProvider value={slots.digit()}>
					{typeof children === "string" || typeof children === "number" ? (
						<Text maxFontSizeMultiplier={NUMBER_PAD_MAX_FONT_SCALE} numberOfLines={1}>
							{children}
						</Text>
					) : (
						children
					)}
				</TextClassProvider>
			</IconDefaultsProvider>
		</Pressable>
	);
}
NumberPadAction.displayName = "DelacourUI.NumberPad.Action";
