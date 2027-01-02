import { createContext, type ReactElement, type ReactNode, use, useMemo } from "react";
import type { NumberPadLabels } from "../../lib/labels";
import type { HapticFeedback, PressFirePoint } from "../pressable";
import type {
	NumberPadLayout,
	NumberPadMaterial,
	NumberPadShape,
	NumberPadSize,
	NumberPadVariant,
} from "./number-pad.variants";

/** What a custom part reads from the enclosing number pad. */
export type NumberPadContextValue = {
	/** The digits typed so far. `""` is empty. */
	value: string;
	/** The value as it may be shown: marks in place of characters when masked. */
	displayValue: string;
	maxLength: number | undefined;
	layout: NumberPadLayout;
	size: NumberPadSize;
	variant: NumberPadVariant;
	material: NumberPadMaterial;
	shape: NumberPadShape;
	isDisabled: boolean;
	isMasked: boolean;
	/**
	 * Types a key, as pressing it would: the pad takes the hardware keyboard from
	 * another pad. `false` when the pad is disabled or full.
	 */
	pressKey: (key: string) => boolean;
	/** Deletes the last character, as pressing Backspace would. */
	deleteLast: () => void;
	/** Empties the value, as holding Backspace would. To reset a pad nobody is pressing, set its `value`. */
	clear: () => void;
};

/**
 * What the parts need and the value does not touch.
 *
 * Kept apart from the value so a key does not render on every digit: twelve
 * keys re-rendering per press is what makes a fast typist's pad fall behind.
 */
export type NumberPadConfig = Omit<NumberPadContextValue, "value" | "displayValue"> & {
	fireOn: PressFirePoint;
	haptic: false | HapticFeedback;
	labels: NumberPadLabels;
	/** Swaps the `key` just typed for `alternate`, for a hold on a pad that fires on press-in. */
	swapKey: (key: string, alternate: string) => boolean;
	/** Moves the hardware keyboard here, for a press that edits nothing. Never from a text field. */
	takeKeyboard: () => void;
	/** The value at the moment of the call, a digit typed since the last render included. */
	readValue: () => string;
	/** Tells the hardware keyboard which characters the pad has keys for. Returns the unregister. */
	registerKeys: (characters: readonly string[]) => () => void;
	/** The pad's own `testID`, which its keys derive theirs from. */
	testID: string | undefined;
};

type NumberPadValue = Pick<NumberPadContextValue, "value" | "displayValue">;

const NumberPadConfigContext = createContext<NumberPadConfig | null>(null);
const NumberPadValueContext = createContext<NumberPadValue>({ displayValue: "", value: "" });

/** Supplies one pad's settings and its value to its parts, in two contexts. */
export function NumberPadProvider({
	children,
	config,
	displayValue,
	value,
}: NumberPadValue & { config: NumberPadConfig; children: ReactNode }): ReactElement {
	const current = useMemo(() => ({ displayValue, value }), [displayValue, value]);
	return (
		<NumberPadConfigContext value={config}>
			<NumberPadValueContext value={current}>{children}</NumberPadValueContext>
		</NumberPadConfigContext>
	);
}
NumberPadProvider.displayName = "DelacourUI.NumberPad.Provider";

/** The enclosing number pad's state, or null outside a `<NumberPad>`. */
export function useNumberPadContext(): NumberPadContextValue | null {
	const config = use(NumberPadConfigContext);
	const current = use(NumberPadValueContext);
	return useMemo(() => {
		if (!config) return null;
		const { clear, deleteLast, isDisabled, isMasked, layout, material, maxLength, pressKey, shape, size, variant } =
			config;
		return {
			...current,
			clear,
			deleteLast,
			isDisabled,
			isMasked,
			layout,
			material,
			maxLength,
			pressKey,
			shape,
			size,
			variant,
		};
	}, [config, current]);
}

/**
 * Reads the enclosing number pad's value, and types into it.
 *
 * For a custom part: a row of PIN dots, a key that pastes. Throws outside a
 * pad; use {@link useNumberPadContext} where the pad is optional.
 */
export function useNumberPad(): NumberPadContextValue {
	const context = useNumberPadContext();
	if (!context) {
		throw new Error("useNumberPad must be called inside a <NumberPad>.");
	}
	return context;
}

/**
 * The enclosing pad's settings, for a part that cannot work without one.
 *
 * Internal: deliberately not re-exported from `index.ts`. A caller wants
 * {@link useNumberPad}, whose error names the hook rather than a part.
 */
export function useNumberPadPart(component: string): NumberPadConfig {
	const config = use(NumberPadConfigContext);
	if (!config) {
		throw new Error(`${component} must be rendered inside a <NumberPad>.`);
	}
	return config;
}

/** The enclosing pad's value. Internal, and subscribes the part to every digit. */
export function useNumberPadValue(): NumberPadValue {
	return use(NumberPadValueContext);
}
