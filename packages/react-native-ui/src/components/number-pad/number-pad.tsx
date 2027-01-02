import {
	type ReactElement,
	type ReactNode,
	useCallback,
	useEffect,
	useLayoutEffect,
	useMemo,
	useReducer,
	useRef,
} from "react";
import { TextInput, type TextInputInstance, View, type ViewProps } from "react-native";
import { useAnnounce } from "../../hooks/use-announce";
import { useControllableState } from "../../hooks/use-controllable-state";
import { useLabels } from "../../hooks/use-labels";
import type { NumberPadLabels } from "../../lib/labels";
import type { HapticFeedback, PressFirePoint } from "../pressable";
import { type NumberPadConfig, NumberPadProvider } from "./number-pad.context";
import {
	appendKey,
	deleteLast as deleteLastCharacter,
	describeValue,
	maskValue,
	type NumberPadEdit,
	replaceLast,
	resolveHardwareEdit,
} from "./number-pad.editing";
import {
	type NumberPadHardwareKeyboard,
	type NumberPadLayout,
	type NumberPadMaterial,
	type NumberPadShape,
	type NumberPadSize,
	type NumberPadVariant,
	numberPadVariants,
} from "./number-pad.variants";
import { NumberPadAction } from "./number-pad-action";
import { NumberPadBackspace } from "./number-pad-backspace";
import { NumberPadHardwareField } from "./number-pad-hardware-field";
import { NumberPadKey } from "./number-pad-key";
import { NumberPadKeys } from "./number-pad-keys";
import { NumberPadRow } from "./number-pad-row";
import { NumberPadSpacer } from "./number-pad-spacer";
import { NumberPadValue } from "./number-pad-value";

export type NumberPadProps = Omit<ViewProps, "children"> & {
	/** Controlled value: the characters typed so far. `""` is empty. */
	value?: string;
	/** Starting value while uncontrolled. Default `""`. */
	defaultValue?: string;
	/** Fires when the value changes, by a key, a deletion or a hardware keyboard. */
	onValueChange?: (value: string) => void;
	/** The most characters the value takes. A key past it is refused. */
	maxLength?: number;
	/**
	 * Fires for every key that types, with the character, even when the value is
	 * full: what an in-call tone needs. A held `0` reports its alternate, `+`; on a
	 * pad that fires on press-in it has already reported `0`.
	 */
	onKeyPress?: (key: string) => void;
	/** `numeric`, the default, ends in a gap, `0` and a backspace; `phone` in `*`, `0`, `#`, with letters. */
	layout?: NumberPadLayout;
	size?: NumberPadSize;
	/** Every key's fill. A key, the backspace and an action can each name their own. */
	variant?: NumberPadVariant;
	/** `etched` lifts the fills the way an etched `Button`'s are. */
	material?: NumberPadMaterial;
	/** `circle`, the default, or `fill`: keys that share the width of the pad. */
	shape?: NumberPadShape;
	/**
	 * Which end of the touch a key types on: `release`, the default, or `pressIn`,
	 * the moment the finger lands. A dialler feels late on release; keep `pressIn`
	 * out of a scrollable, where it types at the start of a scroll.
	 */
	fireOn?: PressFirePoint;
	/** The tick a key gives as it goes down. `false` turns it off. */
	haptic?: false | HapticFeedback;
	isDisabled?: boolean;
	/** For a PIN: the value is drawn as marks and announced as a count, never read out. */
	isMasked?: boolean;
	/** Speak the value to a screen reader as it changes. Default `true`. */
	announce?: boolean;
	/**
	 * `auto`, the default, lets a connected keyboard type into the pad: it takes
	 * keyboard focus when it mounts and when it is pressed, from another pad too,
	 * unless a text field has it.
	 */
	hardwareKeyboard?: NumberPadHardwareKeyboard;
	/** The strings the pad speaks, over the provider's and the English defaults. */
	labels?: Partial<NumberPadLabels>;
	className?: string;
	/** Keys derive theirs from it: `pin` gives `pin-5` and `pin-backspace`. */
	testID?: string;
	/** The anatomy, for any other arrangement. Defaults to `NumberPad.Keys`. */
	children?: ReactNode;
};

/**
 * Every pad's keyboard field, so a pad can tell another pad, which it
 * takes the keyboard from, from a field someone is typing in, which it never does.
 */
const HARDWARE_FIELDS = new WeakSet<object>();

/** One element, so the default keys keep their identity and skip a render per digit. */
const DEFAULT_KEYS = <NumberPadKeys />;

function NumberPadRoot({
	value: valueProp,
	defaultValue = "",
	onValueChange,
	maxLength,
	onKeyPress,
	layout = "numeric",
	size = "md",
	variant = "secondary",
	material = "flat",
	shape = "circle",
	fireOn = "release",
	haptic = "selection",
	isDisabled = false,
	isMasked = false,
	announce: shouldAnnounce = true,
	hardwareKeyboard = "auto",
	labels: labelsProp,
	className,
	children,
	testID,
	...props
}: NumberPadProps): ReactElement {
	const labels = useLabels("numberPad", labelsProp);
	const [value, setValue] = useControllableState<string>({ defaultValue, onChange: onValueChange, value: valueProp });

	// The value a key is added to. Two thumbs outrun a render, so the next key
	// reads what the last one wrote. Each edit is numbered and renders once: the
	// render that carries the newest number puts `latest` back to what was
	// rendered, so a controlled parent that refuses an edit wins, while an older
	// render finishing late cannot drop a digit typed since.
	const latest = useRef(value);
	const edits = useRef(0);
	const [renderedEdit, countEdit] = useReducer((_: number, edit: number) => edit, 0);
	useLayoutEffect(() => {
		if (renderedEdit === edits.current) latest.current = value;
	}, [renderedEdit, value]);

	// Spoken from what was rendered, not what was asked for, and only after an edit
	// made here: a value the app sets is the app's to announce.
	const speak = useAnnounce();
	const spokenEdit = useRef(0);
	const spokenValue = useRef(value);
	useEffect(() => {
		const isEdit = renderedEdit !== spokenEdit.current;
		const isChanged = value !== spokenValue.current;
		spokenEdit.current = renderedEdit;
		spokenValue.current = value;
		if (isEdit && isChanged) speak(describeValue({ isMasked, labels, maxLength, value }), { enabled: shouldAnnounce });
	}, [isMasked, labels, maxLength, renderedEdit, shouldAnnounce, speak, value]);

	const field = useRef<TextInputInstance | null>(null);
	const takesKeyboard = hardwareKeyboard === "auto" && !isDisabled;
	const takeFocus = useCallback(() => {
		const focused = TextInput.State.currentlyFocusedInput();
		if (takesKeyboard && (focused == null || HARDWARE_FIELDS.has(focused))) field.current?.focus();
	}, [takesKeyboard]);
	// A pad takes the keyboard from another pad once, the first time it is able to
	// type: when it mounts, or when it is enabled if it mounted disabled. Enabled
	// again it may be behind the pad in use, so then it takes only a free keyboard.
	const hasTakenKeyboard = useRef(false);
	useEffect(() => {
		if (field.current) HARDWARE_FIELDS.add(field.current);
		if (!hasTakenKeyboard.current || TextInput.State.currentlyFocusedInput() == null) takeFocus();
		if (takesKeyboard) hasTakenKeyboard.current = true;
	}, [takeFocus, takesKeyboard]);

	// Read through a ref so the callbacks below hold still, and a key does not
	// render again because its parent passed a new arrow.
	const current = useRef({ isDisabled, maxLength, onKeyPress, setValue, takeFocus });
	useLayoutEffect(() => {
		current.current = { isDisabled, maxLength, onKeyPress, setValue, takeFocus };
	});

	const commit = useCallback((next: string) => {
		if (next === latest.current) return;
		latest.current = next;
		edits.current += 1;
		countEdit(edits.current);
		current.current.setValue(next);
	}, []);

	const type = useCallback(
		(key: string, edit: (value: string, maxLength: number | undefined) => NumberPadEdit): boolean => {
			if (current.current.isDisabled) return false;
			const { applied, value: next } = edit(latest.current, current.current.maxLength);
			current.current.onKeyPress?.(key);
			if (applied) commit(next);
			current.current.takeFocus();
			return applied;
		},
		[commit]
	);

	const pressKey = useCallback((key: string) => type(key, (text, max) => appendKey(text, key, max)), [type]);
	const swapKey = useCallback(
		(key: string, alternate: string) => type(alternate, (text, max) => replaceLast(text, key, alternate, max)),
		[type]
	);
	const takeKeyboard = useCallback(() => current.current.takeFocus(), []);
	const erase = useCallback(
		(next: string) => {
			if (current.current.isDisabled) return;
			commit(next);
			takeKeyboard();
		},
		[commit, takeKeyboard]
	);
	const deleteLast = useCallback(() => erase(deleteLastCharacter(latest.current)), [erase]);
	const clear = useCallback(() => erase(""), [erase]);
	const readValue = useCallback(() => latest.current, []);

	// Counted, not a set: a pad may hold two keys for one character, and
	// unmounting one must not deafen the keyboard to the other.
	const characters = useRef(new Map<string, number>());
	const registerKeys = useCallback((keys: readonly string[]) => {
		const counts = characters.current;
		for (const key of keys) counts.set(key, (counts.get(key) ?? 0) + 1);
		return () => {
			for (const key of keys) counts.set(key, (counts.get(key) ?? 0) - 1);
		};
	}, []);

	const handleHardwareText = useCallback(
		(text: string) => {
			const accepts = (char: string) => (characters.current.get(char) ?? 0) > 0;
			const edit = resolveHardwareEdit({ accepts, next: text, previous: latest.current });
			if (edit.kind === "type") for (const key of edit.keys) pressKey(key);
			if (edit.kind === "delete") for (let index = 0; index < edit.count; index += 1) deleteLast();
		},
		[deleteLast, pressKey]
	);

	const config = useMemo<NumberPadConfig>(
		() => ({
			clear,
			deleteLast,
			fireOn,
			haptic,
			isDisabled,
			isMasked,
			labels,
			layout,
			material,
			maxLength,
			pressKey,
			readValue,
			registerKeys,
			shape,
			size,
			swapKey,
			takeKeyboard,
			testID,
			variant,
		}),
		[
			clear,
			deleteLast,
			fireOn,
			haptic,
			isDisabled,
			isMasked,
			labels,
			layout,
			material,
			maxLength,
			pressKey,
			readValue,
			registerKeys,
			shape,
			size,
			swapKey,
			takeKeyboard,
			testID,
			variant,
		]
	);

	return (
		<NumberPadProvider config={config} displayValue={isMasked ? maskValue(value) : value} value={value}>
			<View className={numberPadVariants({ shape, size }).root({ className })} testID={testID} {...props}>
				{hardwareKeyboard === "auto" ? (
					<NumberPadHardwareField
						onChangeText={handleHardwareText}
						ref={field}
						testID={testID ? `${testID}-hardware` : undefined}
					/>
				) : null}
				{children ?? DEFAULT_KEYS}
			</View>
		</NumberPadProvider>
	);
}

/**
 * A pad of digits on the screen: a dialler, a PIN entry, an amount.
 *
 * Two layouts. `numeric` ends in a gap, `0` and a backspace; `phone` ends in `*`,
 * `0` and `#`, carries the letters, and types `+` when `0` is held. Pass children
 * for any other arrangement, one `NumberPad.Row` at a time. Parts find the pad
 * through context, so a key wrapped in a component of your own still works.
 *
 * A key keeps its press when the finger rolls off it, and types on release unless
 * `fireOn` is `pressIn`. The backspace deletes on press, repeats while held, then
 * clears.
 *
 * The value is a string, never a number: `007` and `+64` are both things people
 * type. `NumberPad.Value` draws it; so does any `Text` given your own state.
 *
 * @example
 * <NumberPad maxLength={4} onValueChange={setPin} value={pin} />
 *
 * @example
 * <NumberPad fireOn="pressIn" layout="phone" onKeyPress={playTone}>
 *   <NumberPad.Value placeholder="Enter a number" />
 *   <NumberPad.Keys />
 *   <NumberPad.Row>
 *     <NumberPad.Spacer />
 *     <NumberPad.Action accessibilityLabel="Call" onPress={call} variant="primary">
 *       <Icon icon={IconCall} />
 *     </NumberPad.Action>
 *     <NumberPad.Backspace />
 *   </NumberPad.Row>
 * </NumberPad>
 */
export const NumberPad = Object.assign(NumberPadRoot, {
	/** The keys of the pad's `layout`. What a pad with no children draws. */
	Keys: NumberPadKeys,
	/** One row, always left to right. */
	Row: NumberPadRow,
	/** One key: a digit or symbol, an optional line of letters, an optional alternate on hold. */
	Key: NumberPadKey,
	/** Deletes on press, repeats while held, then clears. */
	Backspace: NumberPadBackspace,
	/** A free place for a key that does something other than type. */
	Action: NumberPadAction,
	/** An empty place the size of a key. */
	Spacer: NumberPadSpacer,
	/** What has been typed, masked when the pad is. */
	Value: NumberPadValue,
	displayName: "DelacourUI.NumberPad",
});
