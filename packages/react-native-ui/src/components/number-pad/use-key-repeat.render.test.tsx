import { afterEach, beforeEach, describe, expect, jest, test } from "@jest/globals";
import { act, renderHook } from "@testing-library/react-native";
import { NUMBER_PAD_REPEAT_DELAY_MS, NUMBER_PAD_REPEAT_INTERVAL_MS } from "./number-pad.editing";
import { useKeyRepeat } from "./use-key-repeat";

const advance = (ms: number) => act(async () => jest.advanceTimersByTime(ms));

beforeEach(() => {
	jest.useFakeTimers();
});

afterEach(() => {
	jest.useRealTimers();
});

describe("useKeyRepeat", () => {
	test("ticks at once, after the delay, then at an even pace until stopped", async () => {
		const onTick = jest.fn<(tick: number) => "continue" | "stop">(() => "continue");
		const { result } = await renderHook(() => useKeyRepeat(onTick));
		result.current.start();
		expect(onTick.mock.calls).toEqual([[0]]);
		await advance(NUMBER_PAD_REPEAT_DELAY_MS - 1);
		expect(onTick).toHaveBeenCalledTimes(1);
		await advance(1);
		expect(onTick).toHaveBeenCalledTimes(2);
		await advance(NUMBER_PAD_REPEAT_INTERVAL_MS * 3);
		expect(onTick.mock.calls).toEqual([[0], [1], [2], [3], [4]]);
		result.current.stop();
		await advance(5000);
		expect(onTick).toHaveBeenCalledTimes(5);
	});

	test("a tick that answers stop ends it", async () => {
		const onTick = jest.fn<(tick: number) => "continue" | "stop">((tick) => (tick === 2 ? "stop" : "continue"));
		const { result } = await renderHook(() => useKeyRepeat(onTick));
		result.current.start();
		await advance(5000);
		expect(onTick).toHaveBeenCalledTimes(3);
	});

	test("unmounting mid-hold ends it", async () => {
		const onTick = jest.fn<(tick: number) => "continue" | "stop">(() => "continue");
		const { result, unmount } = await renderHook(() => useKeyRepeat(onTick));
		result.current.start();
		await unmount();
		await advance(5000);
		expect(onTick).toHaveBeenCalledTimes(1);
	});
});
