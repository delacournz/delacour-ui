import { type ReactElement, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { type TextInputInstance, View } from "react-native";
import { useAnnounce } from "../../hooks/use-announce";
import { useLabels } from "../../hooks/use-labels";
import { composeRefs } from "../../lib/compose-refs";
import type { TextareaLabels } from "../../lib/labels";
import { Input, type InputProps } from "../input";
import { useInputGroupContext } from "../input/input.context";
import { Text } from "../text";
import {
	resolveTextareaBand,
	resolveTextareaCount,
	resolveTextareaFieldClass,
	resolveTextareaHeightStyle,
	resolveTextareaNativeDefault,
	resolveTextareaThresholdAnnouncement,
	textareaVariants,
} from "./textarea.variants";

/**
 * Whether the field grows with its text.
 *
 * A union so `maxRows` is only accepted where it means something: on a field
 * that does not grow, a ceiling is a number nothing reads.
 */
type TextareaGrowProps =
	| {
			/** Stay `rows` tall and scroll past it. The default. */
			autoGrow?: false;
			maxRows?: never;
	  }
	| {
			/** Grow with the text, from `rows` up to `maxRows`, then scroll. */
			autoGrow: true;
			/** The tallest the field grows, in lines. Default 10. */
			maxRows?: number;
	  };

/**
 * Whether a character count sits under the field.
 *
 * A union so the count cannot be asked for without a limit: a count with
 * nothing to count towards says nothing, and a runtime check would only find
 * that out on a device.
 */
type TextareaCountProps =
	| {
			showCount?: false;
			/** The most characters the field accepts. */
			maxLength?: number;
	  }
	| {
			/** Show how much of `maxLength` is used, under the field's trailing edge. */
			showCount: true;
			maxLength: number;
	  };

export type TextareaProps = Omit<InputProps, "multiline" | "numberOfLines" | "maxLength"> &
	TextareaGrowProps &
	TextareaCountProps & {
		/** How many lines tall the field is — its height when fixed, its floor when growing. Default 4. */
		rows?: number;
		/** Class for the view holding the field and its count. `className` styles the field itself. */
		containerClassName?: string;
		/**
		 * Speak the count at its thresholds — close to the limit, and at it. Default true; only
		 * heard with `showCount`. The count itself stays readable on focus either way.
		 */
		announce?: boolean;
		/**
		 * The spoken strings, laid over `DelacourProvider`'s `labels`, which sit over English: the
		 * count's name and the two threshold announcements.
		 */
		labels?: Partial<TextareaLabels>;
	};

/**
 * What an uncontrolled field holds, and the ref that keeps it right through `clear()`.
 *
 * `clear()` empties the native field without a change event, so nothing else
 * would say so. React Native assigns the method to the instance again each time
 * it attaches the ref, which is why it is wrapped there and not once.
 *
 * A changed `defaultValue` replaces the text, as it does in a `TextInput`. What
 * was typed is dropped then, during the render, so going back to an earlier
 * `defaultValue` cannot bring it back.
 */
function useTextareaOwnText(defaultValue: string | undefined): {
	text: string | undefined;
	setText: (text: string) => void;
	ref: (instance: TextInputInstance | null) => void;
} {
	const [seed, setSeed] = useState(defaultValue);
	const [text, setText] = useState(defaultValue);
	if (seed !== defaultValue) {
		setSeed(defaultValue);
		setText(defaultValue);
	}
	const wrapped = useRef<TextInputInstance["clear"] | null>(null);
	const ref = useCallback((instance: TextInputInstance | null) => {
		if (!instance || instance.clear === wrapped.current) return;
		const clear = instance.clear;
		wrapped.current = () => {
			clear?.();
			setText("");
		};
		Object.assign(instance, { clear: wrapped.current });
	}, []);
	return { ref, setText, text };
}

/**
 * A multiline text field, sized in rows.
 *
 * The box is `Input`'s — its variants, sizes, focus ring, invalid border,
 * disabled fade and the `Field` cascade all come from there unchanged, so a
 * textarea and the single-line fields above it in a form are the same control
 * at a different height rather than two that happen to match.
 *
 * What this adds is the height. `rows` is a line count, and it becomes points
 * through the paragraph leading and the box's own padding and border — see
 * `resolveTextareaHeightStyle`. It is applied as a style, never a class,
 * because a runtime number cannot be a Tailwind class. `size` changes the type
 * and leading, so a small three-row field and a large one are both three rows.
 *
 * `autoGrow` floors the field at `rows` and caps it at `maxRows`; between the
 * two, React Native's multiline `TextInput` sizes itself to its content, and
 * past the cap it scrolls. With no `value` the field is handed its own text
 * back to size itself by — see `resolveTextareaNativeDefault`. `showCount` with `maxLength` puts a count under the
 * trailing edge that turns destructive at the limit.
 *
 * The count is not a live region — that would speak every keystroke on Android
 * and nothing on iOS. It is announced at thresholds only: once on entering the
 * last tenth of the limit (at most 20 left), and once, assertively, at the limit.
 * Deleting back out re-arms both. `announce={false}` silences it.
 *
 * `multiline` and `numberOfLines` are withheld: it is always multiline, and its
 * height comes from `rows`.
 *
 * Label, description and error come from `Field`, exactly as they do for
 * `Input` — there is no `label` prop.
 *
 * Inside an `Input.Group` it is the group's field: the group draws the box,
 * owns the axes, and can stack an `Input.Group.Block` above or below it — a
 * message composer with a toolbar and a Send button is one box.
 *
 * @example
 * <Field>
 *   <Field.Label>Notes</Field.Label>
 *   <Textarea placeholder="Anything we should know?" />
 * </Field>
 *
 * @example
 * <Textarea autoGrow maxRows={8} rows={2} placeholder="Message" />
 *
 * @example
 * <Textarea maxLength={280} onChangeText={setStatus} showCount value={status} />
 *
 * @example
 * <Input.Group>
 *   <Textarea autoGrow rows={2} placeholder="Message" />
 *   <Input.Group.Block position="end">
 *     <Input.Group.Button variant="secondary" onPress={send}>Send</Input.Group.Button>
 *   </Input.Group.Block>
 * </Input.Group>
 */
export function Textarea({
	rows,
	autoGrow,
	maxRows,
	showCount,
	maxLength,
	size,
	className,
	containerClassName,
	announce: shouldAnnounce = true,
	labels: labelsProp,
	style,
	value,
	defaultValue,
	onChangeText,
	ref,
	...props
}: TextareaProps): ReactElement {
	// Inside an `Input.Group` the group owns the box and its size, exactly as it
	// does for an `Input`: the field reads them from there, and its height counts
	// only its lines because the group draws the padding and border around it.
	const group = useInputGroupContext();
	const isGrouped = group !== null;
	const resolvedSize = group?.size ?? size ?? "md";
	const slots = textareaVariants({ isGrouped, size: resolvedSize });

	// Controlled, `value` is the truth; uncontrolled, the last text the field
	// reported is — seeded from `defaultValue`, so the count is right on the
	// first frame rather than after the first keystroke.
	const own = useTextareaOwnText(defaultValue);
	const isControlled = value !== undefined;
	const length = (isControlled ? value : own.text)?.length ?? 0;

	const { ref: ownRef, setText: setOwnText } = own;
	const fieldRef = useMemo(() => composeRefs(ownRef, ref), [ownRef, ref]);
	const handleChangeText = useCallback(
		(text: string) => {
			setOwnText(text);
			onChangeText?.(text);
		},
		[onChangeText, setOwnText]
	);

	const labels = useLabels("textarea", labelsProp);
	const speak = useAnnounce();
	const band = showCount && maxLength !== undefined ? resolveTextareaBand({ length, maxLength }) : "none";
	const previousBand = useRef(band);
	// biome-ignore lint/correctness/useExhaustiveDependencies: only a band change speaks
	useEffect(() => {
		const previous = previousBand.current;
		previousBand.current = band;
		if (maxLength === undefined) return;
		const spoken = resolveTextareaThresholdAnnouncement({ length, maxLength, previous }, labels);
		if (!spoken) return;
		speak(spoken.message, { enabled: shouldAnnounce && showCount === true, politeness: spoken.politeness });
	}, [band]);

	const count = showCount && maxLength !== undefined ? resolveTextareaCount({ length, maxLength }, labels) : null;

	return (
		<View className={slots.root({ className: containerClassName })}>
			<Input
				{...props}
				className={resolveTextareaFieldClass({ className, isGrouped, size: resolvedSize })}
				defaultValue={resolveTextareaNativeDefault({
					autoGrow,
					defaultValue,
					isControlled,
					ownText: own.text,
				})}
				maxLength={maxLength}
				multiline
				onChangeText={handleChangeText}
				ref={fieldRef}
				size={resolvedSize}
				style={[resolveTextareaHeightStyle({ autoGrow, isGrouped, maxRows, rows, size: resolvedSize }), style]}
				value={value}
			/>
			{count ? (
				<Text.Caption accessibilityLabel={count.accessibilityLabel} className={slots.count()} color={count.color}>
					{count.label}
				</Text.Caption>
			) : null}
		</View>
	);
}
Textarea.displayName = "DelacourUI.Textarea";
