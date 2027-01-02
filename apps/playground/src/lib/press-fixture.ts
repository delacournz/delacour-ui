/**
 * What the press fixture (`src/app/e2e/press.tsx`) and its spec (`e2e/components/press.e2e.ts`) both name: the
 * keys, how each is configured, and the ids they draw. It imports nothing, so the spec can read it on the host;
 * the route spreads `props` onto a `Pressable`, which is what checks them.
 */
export type PressKey = {
	id: string;
	title: string;
	props: { fireOn?: "pressIn"; pressRetention?: "retain"; pressRetentionDistance?: number };
	hasLongPress: boolean;
};

/** The retained key's bound, and how far a spec has to drag to stay inside it or leave it. */
export const PRESS_FIXTURE_DISTANCE = 60;

export const PRESS_KEYS = {
	cancel: { hasLongPress: false, id: "press-cancel", props: {}, title: "Cancel" },
	retain: { hasLongPress: false, id: "press-retain", props: { pressRetention: "retain" }, title: "Retain" },
	bounded: {
		hasLongPress: false,
		id: "press-bounded",
		props: { pressRetention: "retain", pressRetentionDistance: PRESS_FIXTURE_DISTANCE },
		title: "Bounded",
	},
	hold: { hasLongPress: true, id: "press-hold", props: { pressRetention: "retain" }, title: "Hold" },
	cancelHold: { hasLongPress: true, id: "press-cancel-hold", props: {}, title: "Cancel hold" },
	pressIn: { hasLongPress: false, id: "press-in", props: { fireOn: "pressIn" }, title: "Press in" },
} as const satisfies Record<string, PressKey>;

export const PRESS_FIXTURE = {
	/** `<id> press` or `<id> long`, in the order they fired, joined by commas. */
	log: "press-log",
	clear: "press-clear",
} as const;

export const PRESS_LOG_EMPTY = "nothing";
