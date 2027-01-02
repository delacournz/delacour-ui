import { type ReactElement, type ReactNode, useCallback, useEffect, useMemo, useRef } from "react";
import type { AccessibilityActionEvent } from "react-native";
import { IconDefaultsProvider } from "../icon";
import { Pressable } from "../pressable";
import { Text } from "../text";
import { useNumberPadPart } from "./number-pad.context";
import { speakKey } from "./number-pad.editing";
import {
	NUMBER_PAD_FOREGROUND_TOKEN,
	NUMBER_PAD_MAX_FONT_SCALE,
	NUMBER_PAD_RETENTION_DISTANCE,
	type NumberPadVariant,
	numberPadVariants,
	resolveKeyFeedback,
} from "./number-pad.variants";

export type NumberPadKeyProps = {
	/** What the key types: `5`, `*`, `.`, or several characters such as `00`. */
	value: string;
	/** The small line under the digit: `ABC`. An empty string keeps the line, so the digit sits level with its row. */
	sublabel?: string;
	/** What holding the key types instead: `+` on `0`. */
	alternate?: string;
	/** The key's own fill. Defaults to the pad's. */
	variant?: NumberPadVariant;
	isDisabled?: boolean;
	/** Read by a screen reader. Defaults to the digit and its letters, spelled apart: "2, A B C". */
	accessibilityLabel?: string;
	className?: string;
	/** Replaces the drawn digit and letters. An `Icon` inherits the key's size and colour. */
	children?: ReactNode;
	testID?: string;
};

/** Android pads a line above and below its glyphs, which would push a digit off the key's centre. */
const TIGHT_LINE = { includeFontPadding: false } as const;

/** Holds the sub-label's line open when it has no letters. */
const EMPTY_LINE = "\u00a0";

/**
 * One key.
 *
 * The press is kept when the finger rolls off, up to
 * `NUMBER_PAD_RETENTION_DISTANCE`: fast typing lands on the edge of a key more
 * often than its middle.
 *
 * An alternate is typed by holding. On a pad that fires on press-in the key's own
 * character is already in the value by then, so the hold swaps it; on release
 * nothing has been typed yet and it is simply added. A screen reader reaches it
 * through a named action, "Type plus", since a hold means nothing to one.
 */
export function NumberPadKey({
	value,
	sublabel,
	alternate,
	variant: variantProp,
	isDisabled: isDisabledProp = false,
	accessibilityLabel,
	className,
	children,
	testID: testIDProp,
}: NumberPadKeyProps): ReactElement {
	const pad = useNumberPadPart("NumberPad.Key");
	const { fireOn, haptic, labels, pressKey, readValue, registerKeys, shape, size, swapKey } = pad;
	const isDisabled = pad.isDisabled || isDisabledProp;
	const variant = variantProp ?? pad.variant;
	const testID = testIDProp ?? (pad.testID ? `${pad.testID}-${value}` : undefined);

	useEffect(() => {
		if (isDisabled) return;
		return registerKeys(alternate === undefined ? [value] : [value, alternate]);
	}, [alternate, isDisabled, registerKeys, value]);

	// The value this touch typed onto, or null when `maxLength` refused it. A value
	// still equal to it at the hold means a controlled parent refused the key, and
	// the character at the end is an older one the hold must not swap.
	const typedOnto = useRef<string | null>(null);
	const handlePress = useCallback(() => {
		const before = readValue();
		typedOnto.current = pressKey(value) ? before : null;
	}, [pressKey, readValue, value]);

	const handleLongPress = useCallback(() => {
		if (alternate === undefined) return;
		if (fireOn === "release") pressKey(alternate);
		else if (typedOnto.current !== null && typedOnto.current !== readValue()) swapKey(value, alternate);
		typedOnto.current = null;
	}, [alternate, fireOn, pressKey, readValue, swapKey, value]);

	const handleAccessibilityAction = useCallback(
		(event: AccessibilityActionEvent) => {
			if (event.nativeEvent.actionName !== "longpress" || alternate === undefined || isDisabled) return;
			pressKey(alternate);
		},
		[alternate, isDisabled, pressKey]
	);

	const actions = useMemo(
		() =>
			alternate === undefined
				? undefined
				: [
						{
							label: labels.typeAlternate(speakKey({ character: labels.character, value: alternate })),
							name: "longpress",
						},
					],
		[alternate, labels]
	);

	const slots = numberPadVariants({ isDisabled, material: pad.material, shape, size, variant });
	const iconClass = slots.icon();
	const iconDefaults = useMemo(
		() => ({ className: iconClass, color: NUMBER_PAD_FOREGROUND_TOKEN[variant] }),
		[iconClass, variant]
	);

	return (
		<Pressable
			accessibilityActions={actions}
			accessibilityLabel={accessibilityLabel ?? speakKey({ character: labels.character, sublabel, value })}
			className={slots.key({ className })}
			disabled={isDisabled}
			feedback={resolveKeyFeedback(shape)}
			fireOn={fireOn}
			haptic={haptic}
			onAccessibilityAction={handleAccessibilityAction}
			onLongPress={alternate === undefined ? undefined : handleLongPress}
			onPress={handlePress}
			pressRetention="retain"
			pressRetentionDistance={NUMBER_PAD_RETENTION_DISTANCE}
			testID={testID}
		>
			<IconDefaultsProvider value={iconDefaults}>
				{children ?? (
					<>
						<Text
							className={slots.digit()}
							maxFontSizeMultiplier={NUMBER_PAD_MAX_FONT_SCALE}
							numberOfLines={1}
							style={TIGHT_LINE}
						>
							{value}
						</Text>
						{sublabel === undefined ? null : (
							<Text
								className={slots.sublabel()}
								maxFontSizeMultiplier={NUMBER_PAD_MAX_FONT_SCALE}
								numberOfLines={1}
								style={TIGHT_LINE}
							>
								{sublabel === "" ? EMPTY_LINE : sublabel}
							</Text>
						)}
					</>
				)}
			</IconDefaultsProvider>
		</Pressable>
	);
}
NumberPadKey.displayName = "DelacourUI.NumberPad.Key";
