import type { ReactElement } from "react";
import { useNumberPadPart } from "./number-pad.context";
import { NUMBER_PAD_ROWS, type NumberPadSlot } from "./number-pad.variants";
import { NumberPadBackspace } from "./number-pad-backspace";
import { NumberPadKey } from "./number-pad-key";
import { NumberPadRow } from "./number-pad-row";
import { NumberPadSpacer } from "./number-pad-spacer";

/** The pad's `layout` drawn out: twelve places, what a `NumberPad` with no children renders. */
export function NumberPadKeys(): ReactElement {
	const { layout } = useNumberPadPart("NumberPad.Keys");
	return (
		<>
			{NUMBER_PAD_ROWS[layout].map((row) => (
				<NumberPadRow key={row.map(slotKey).join("")}>
					{row.map((slot) => (
						<NumberPadPlace key={slotKey(slot)} slot={slot} />
					))}
				</NumberPadRow>
			))}
		</>
	);
}
NumberPadKeys.displayName = "DelacourUI.NumberPad.Keys";

function slotKey(slot: NumberPadSlot): string {
	return slot.kind === "key" ? slot.value : slot.kind;
}

function NumberPadPlace({ slot }: { slot: NumberPadSlot }): ReactElement {
	switch (slot.kind) {
		case "key":
			return <NumberPadKey alternate={slot.alternate} sublabel={slot.sublabel} value={slot.value} />;
		case "backspace":
			return <NumberPadBackspace />;
		case "spacer":
			return <NumberPadSpacer />;
	}
}
NumberPadPlace.displayName = "DelacourUI.NumberPad.Place";
