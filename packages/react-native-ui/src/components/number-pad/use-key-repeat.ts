import { useCallback, useEffect, useRef } from "react";
import { resolveTickDelay } from "./number-pad.editing";

export type KeyRepeat = {
	/** Fires tick 0 at once, then repeats until stopped. */
	start: () => void;
	/** Cancels any pending tick. Safe to call when nothing is running. */
	stop: () => void;
};

/**
 * Hold-to-repeat timing for the backspace.
 *
 * `start` runs tick 0 synchronously, since the press itself deletes, then follows
 * `resolveTickDelay`'s schedule until `stop`, until a tick answers `"stop"`, or
 * until unmount. The schedule is pure and lives in `number-pad.editing.ts`.
 *
 * `onTick` is read through a ref, so a tick never sees a stale render.
 */
export function useKeyRepeat(onTick: (tick: number) => "continue" | "stop"): KeyRepeat {
	const onTickRef = useRef(onTick);
	useEffect(() => {
		onTickRef.current = onTick;
	});
	const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

	const stop = useCallback(() => {
		if (timer.current !== null) clearTimeout(timer.current);
		timer.current = null;
	}, []);

	const start = useCallback(() => {
		stop();
		if (onTickRef.current(0) === "stop") return;

		const schedule = (tick: number) => {
			timer.current = setTimeout(() => {
				timer.current = null;
				if (onTickRef.current(tick) === "continue") schedule(tick + 1);
			}, resolveTickDelay(tick));
		};
		schedule(1);
	}, [stop]);

	useEffect(() => stop, [stop]);

	return { start, stop };
}
