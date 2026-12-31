/** What a key did to the value: `applied` is false when `maxLength` refused it. */
export type NumberPadEdit = { value: string; applied: boolean };

/** What the hardware keyboard's field did, read off the text before and after. */
export type HardwareEdit = { kind: "type"; keys: string[] } | { kind: "delete"; count: number } | { kind: "none" };

/** What one tick of a held backspace does. */
export type BackspaceTick = "delete" | "clear";

/** How long a backspace is held before it starts repeating, in ms. */
export const NUMBER_PAD_REPEAT_DELAY_MS = 400;

/** The gap between a held backspace's repeats, in ms. */
export const NUMBER_PAD_REPEAT_INTERVAL_MS = 90;

/** The tick at which a held backspace stops deleting one at a time and clears: about 1.3 seconds in. */
export const NUMBER_PAD_CLEAR_TICK = 11;

/** What a masked value draws in place of each character. */
export const NUMBER_PAD_MASK = "•";

function fits(value: string, maxLength: number | undefined): boolean {
	return maxLength === undefined || value.length <= maxLength;
}

/** Types a key at the end. One that would pass `maxLength` is refused whole, never cut. */
export function appendKey(value: string, key: string, maxLength?: number): NumberPadEdit {
	const next = value + key;
	return fits(next, maxLength) ? { applied: true, value: next } : { applied: false, value };
}

/**
 * Swaps the key just typed for its alternate, for a pad that fires on press-in:
 * the `0` is already in the value when the hold that asks for `+` lands.
 */
export function replaceLast(value: string, key: string, alternate: string, maxLength?: number): NumberPadEdit {
	if (key === "" || !value.endsWith(key)) return { applied: false, value };
	const next = value.slice(0, value.length - key.length) + alternate;
	return fits(next, maxLength) ? { applied: true, value: next } : { applied: false, value };
}

export function deleteLast(value: string): string {
	return value.slice(0, -1);
}

/** Tick 0 is the press itself. */
export function resolveBackspaceTick(tick: number): BackspaceTick {
	return tick >= NUMBER_PAD_CLEAR_TICK ? "clear" : "delete";
}

/** The wait before `tick`, in ms. */
export function resolveTickDelay(tick: number): number {
	return tick <= 1 ? NUMBER_PAD_REPEAT_DELAY_MS : NUMBER_PAD_REPEAT_INTERVAL_MS;
}

/** How long a finger has been down when `tick` lands, in ms. */
export function resolveHoldMs(tick: number): number {
	let total = 0;
	for (let current = 1; current <= tick; current += 1) total += resolveTickDelay(current);
	return total;
}

/**
 * Reads the hidden field's change as keys.
 *
 * The field mirrors the value with its caret pinned to the end, so an edit is
 * either text added there or text taken off it. Anything else — a selection
 * replaced, a paste over the middle — is ignored, and the field goes back to
 * the value on the next render.
 */
export function resolveHardwareEdit({
	accepts,
	next,
	previous,
}: {
	/** Whether the pad has a key that types this character. */
	accepts: (char: string) => boolean;
	next: string;
	previous: string;
}): HardwareEdit {
	if (next.length < previous.length && previous.startsWith(next)) {
		return { count: previous.length - next.length, kind: "delete" };
	}
	if (next.length <= previous.length || !next.startsWith(previous)) return { kind: "none" };
	const keys = Array.from(next.slice(previous.length)).filter(accepts);
	return keys.length > 0 ? { keys, kind: "type" } : { kind: "none" };
}

/** Characters read one at a time: "5 5 5 star", never "five hundred and fifty-five". */
export function spellOut(text: string, character: (char: string) => string): string {
	return Array.from(text, character).join(" ");
}

/** A key's accessible name: its digit, then the letters under it. */
export function speakKey({
	character,
	sublabel,
	value,
}: {
	character: (char: string) => string;
	sublabel?: string;
	value: string;
}): string {
	const name = spellOut(value, character);
	const letters = sublabel?.trim();
	return letters ? `${name}, ${spellOut(letters, character)}` : name;
}

/** The value as it is announced. A masked one is counted and never read out. */
export function describeValue({
	isMasked,
	labels,
	maxLength,
	value,
}: {
	isMasked: boolean;
	labels: {
		character: (char: string) => string;
		empty: string;
		entered: (count: number, maxLength?: number) => string;
	};
	maxLength?: number;
	value: string;
}): string {
	if (isMasked) return labels.entered(value.length, maxLength);
	return value === "" ? labels.empty : spellOut(value, labels.character);
}

export function maskValue(value: string): string {
	return NUMBER_PAD_MASK.repeat(value.length);
}
