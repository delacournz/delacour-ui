import type { ReactElement, Ref } from "react";
import { StyleSheet, TextInput, type TextInputInstance, View } from "react-native";
import { useNumberPadValue } from "./number-pad.context";

const styles = StyleSheet.create({
	field: { height: 1, padding: 0, width: 1 },
	host: { height: 1, left: 0, opacity: 0, position: "absolute", top: 0, width: 1 },
});

/**
 * Where a hardware keyboard's digits arrive.
 *
 * React Native gives a view no key events, only a focused `TextInput`, so the
 * pad keeps one: a point across, transparent, out of reach of touch and of a
 * screen reader, and told never to raise the on-screen keyboard. It mirrors the
 * value with its caret pinned to the end, so what it reports is always an edit
 * to the end of the value. The opacity is the host's: a transparent text colour
 * is drawn black by some Android builds.
 *
 * It stays editable while the pad is disabled, and the pad drops what arrives.
 * Android runs a focus command before the update that would make the field
 * editable again, so a pad enabled again could not take the keyboard back.
 *
 * Internal: a pad renders it once itself.
 */
export function NumberPadHardwareField({
	onChangeText,
	ref,
	testID,
}: {
	onChangeText: (text: string) => void;
	ref: Ref<TextInputInstance>;
	testID?: string;
}): ReactElement {
	const { value } = useNumberPadValue();
	return (
		<View
			accessibilityElementsHidden
			importantForAccessibility="no-hide-descendants"
			pointerEvents="none"
			style={styles.host}
		>
			<TextInput
				accessible={false}
				allowFontScaling={false}
				autoComplete="off"
				autoCorrect={false}
				caretHidden
				contextMenuHidden
				importantForAutofill="no"
				keyboardType="phone-pad"
				onChangeText={onChangeText}
				ref={ref}
				selection={{ end: value.length, start: value.length }}
				showSoftInputOnFocus={false}
				spellCheck={false}
				style={styles.field}
				submitBehavior="submit"
				testID={testID}
				textContentType="none"
				value={value}
			/>
		</View>
	);
}
NumberPadHardwareField.displayName = "DelacourUI.NumberPad.HardwareField";
