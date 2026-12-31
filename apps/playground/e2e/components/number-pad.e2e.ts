import { type App, describe, expect, type Screen, test } from "@delacour/warden-e2e";
import { NUMBER_PAD_FIXTURE, NUMBER_PAD_KEY_POINTS, NUMBER_PAD_LONG_VALUE } from "../../src/lib/number-pad-fixture";

/**
 * How a `NumberPad` follows a finger, on the fixture route `src/app/e2e/number-pad.tsx`.
 *
 * Only a device shows this: Gesture Handler's Jest utilities drive a gesture's states, never its coordinates or how
 * long a finger stays down.
 */
test.use({ launch: "none", systemAlerts: "dismiss" });

const URL = "dlc-ui-playground://e2e/number-pad";
const { clear, fill, pad, value } = NUMBER_PAD_FIXTURE;

/** Opens the fixture, sending the link again if the first one was lost at launch, as `press.e2e.ts` does. */
async function open(app: Pick<App, "open">, screen: Screen, mode: "release" | "pressIn"): Promise<void> {
	const until = screen.getByTestId(clear);
	try {
		await app.open({ url: URL, wait: { timeout: 10_000, until } });
	} catch {
		await app.open({ url: URL, wait: { timeout: 20_000, until } });
	}
	await screen.getByTestId(NUMBER_PAD_FIXTURE[mode]).tap();
	await expect(screen.getByTestId(NUMBER_PAD_FIXTURE.mode)).toHaveText(mode);
	await screen.getByTestId(clear).tap();
	await expectValue(screen, "");
}

async function expectValue(screen: Screen, text: string): Promise<void> {
	await expect(screen.getByTestId(value)).toHaveText(`[${text}]`);
}

/** Lands on the middle of a key, travels `points` down, and lifts there. Points on iOS, pixels on Android. */
async function roll(screen: Screen, key: string, points: number, durationMs: number): Promise<void> {
	const box = await screen.getByTestId(`${pad}-${key}`).boundingBox();
	const from = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
	const to = { x: from.x, y: from.y + points * (box.height / NUMBER_PAD_KEY_POINTS) };
	await screen.gesture.path({ durationMs, paths: [[from, to]] });
}

/** Half a key is 32 points: past the edge, and onto the key below. */
const OFF_THE_KEY = 55;
/** Past the 80 points a pad keeps a press for. */
const DRAGGED_AWAY = 140;
/** A thumb's roll. */
const ROLL_MS = 160;

describe("release", () => {
	test("every key types itself", async ({ app, screen }) => {
		await open(app, screen, "release");
		for (const key of ["1", "2", "3", "4", "5", "6", "7", "8", "9", "*", "0", "#"]) {
			await screen.getByTestId(`${pad}-${key}`).tap();
		}
		await expectValue(screen, "123456789*0#");
	});

	test("a finger that rolls onto the key below still types the one it landed on", async ({ app, screen }) => {
		await open(app, screen, "release");
		await roll(screen, "2", OFF_THE_KEY, ROLL_MS);
		await roll(screen, "5", OFF_THE_KEY, ROLL_MS);
		await roll(screen, "8", OFF_THE_KEY, ROLL_MS);
		await expectValue(screen, "258");
	});

	test("one dragged right away types nothing", async ({ app, screen }) => {
		await open(app, screen, "release");
		await roll(screen, "2", DRAGGED_AWAY, ROLL_MS);
		await expectValue(screen, "");
	});

	test("holding 0 types a plus, and only that", async ({ app, screen }) => {
		await open(app, screen, "release");
		await roll(screen, "0", 4, 900);
		await expectValue(screen, "+");
	});
});

describe("pressIn", () => {
	test("types as the finger lands, even one then dragged away", async ({ app, screen }) => {
		await open(app, screen, "pressIn");
		await screen.getByTestId(`${pad}-1`).tap();
		await roll(screen, "2", DRAGGED_AWAY, ROLL_MS);
		await expectValue(screen, "12");
	});

	test("holding 0 turns it into a plus", async ({ app, screen }) => {
		await open(app, screen, "pressIn");
		await screen.getByTestId(`${pad}-0`).tap();
		await roll(screen, "0", 4, 900);
		await expectValue(screen, "0+");
	});
});

describe("backspace", () => {
	test("a tap deletes one", async ({ app, screen }) => {
		await open(app, screen, "release");
		await screen.getByTestId(fill).tap();
		await screen.getByTestId(`${pad}-backspace`).tap();
		await expectValue(screen, NUMBER_PAD_LONG_VALUE.slice(0, -1));
	});

	test("a hold repeats, and stops when the finger lifts", async ({ app, screen }) => {
		await open(app, screen, "release");
		await screen.getByTestId(fill).tap();
		await roll(screen, "backspace", 4, 800);
		const text = await screen.getByTestId(value).text();
		const left = text.length - 2;
		expect(left).toBeLessThan(NUMBER_PAD_LONG_VALUE.length - 2);
		expect(left).toBeGreaterThan(10);
		await expectValue(screen, NUMBER_PAD_LONG_VALUE.slice(0, left));
	});

	test("a long hold clears, the finger off the key", async ({ app, screen }) => {
		await open(app, screen, "release");
		await screen.getByTestId(fill).tap();
		await roll(screen, "backspace", OFF_THE_KEY, 2200);
		await expectValue(screen, "");
	});
});
