import { type App, describe, expect, type Screen, test } from "@delacour/warden-e2e";
import { PRESS_FIXTURE, PRESS_FIXTURE_DISTANCE, PRESS_KEYS, PRESS_LOG_EMPTY } from "../../src/lib/press-fixture";

/**
 * How a `Pressable` follows a finger, on the fixture route `src/app/e2e/press.tsx`.
 *
 * Only a device shows this: Gesture Handler's Jest utilities drive a gesture's states, never its coordinates, so
 * a render suite cannot tell a finger that left the key from one that did not. Every retained case runs beside a
 * `cancel` key given the same drag, so a drag that never left the key fails the control rather than passing both.
 */
test.use({ launch: "none", systemAlerts: "dismiss" });

const URL = "dlc-ui-playground://e2e/press";

async function open(app: Pick<App, "open">, screen: Screen): Promise<void> {
	await app.open({ url: URL, wait: { timeout: 30_000, until: screen.getByTestId(PRESS_FIXTURE.clear) } });
	await screen.getByTestId(PRESS_FIXTURE.clear).tap();
	await expectLog(screen, PRESS_LOG_EMPTY);
}

async function expectLog(screen: Screen, text: string): Promise<void> {
	await expect(screen.getByTestId(PRESS_FIXTURE.log)).toHaveText(text);
}

/** Points on iOS and pixels on Android. A key is 48 points tall, which gives the density. */
async function frame(screen: Screen, id: string) {
	const box = await screen.getByTestId(id).boundingBox();
	return { center: { x: box.x + box.width / 2, y: box.y + box.height / 2 }, scale: box.height / 48 };
}

/** Lands on the middle of a key, travels `points` to the right, and lifts there. */
async function dragOff(screen: Screen, id: string, points: number, durationMs: number): Promise<void> {
	const { center, scale } = await frame(screen, id);
	const to = { x: center.x + points * scale, y: center.y };
	await screen.gesture.path({ durationMs, paths: [[center, to]] });
}

/** Half a key is 56 points, so 80 is 24 past the edge. */
const OFF_THE_EDGE = 80;
/** A thumb's roll: quick, and well inside half a second. */
const ROLL_MS = 180;
const HOLD_MS = 1200;

describe("press retention", () => {
	test("cancel, the default, drops a press that leaves the key", async ({ app, screen }) => {
		await open(app, screen);
		await dragOff(screen, PRESS_KEYS.cancel.id, OFF_THE_EDGE, ROLL_MS);
		await expectLog(screen, PRESS_LOG_EMPTY);
		await dragOff(screen, PRESS_KEYS.cancel.id, 20, ROLL_MS);
		await expectLog(screen, `${PRESS_KEYS.cancel.id} press`);
	});

	test("retain keeps it", async ({ app, screen }) => {
		await open(app, screen);
		await dragOff(screen, PRESS_KEYS.retain.id, OFF_THE_EDGE, ROLL_MS);
		await expectLog(screen, `${PRESS_KEYS.retain.id} press`);
	});

	test("a distance bounds it from where the finger landed", async ({ app, screen }) => {
		await open(app, screen);
		await dragOff(screen, PRESS_KEYS.bounded.id, PRESS_FIXTURE_DISTANCE + 60, ROLL_MS);
		await expectLog(screen, PRESS_LOG_EMPTY);
		await dragOff(screen, PRESS_KEYS.bounded.id, PRESS_FIXTURE_DISTANCE - 15, ROLL_MS);
		await expectLog(screen, `${PRESS_KEYS.bounded.id} press`);
	});

	test("a retained press outlasts half a second when nothing else takes the hold", async ({ app, screen }) => {
		await open(app, screen);
		await dragOff(screen, PRESS_KEYS.cancel.id, 4, HOLD_MS);
		await expectLog(screen, PRESS_LOG_EMPTY);
		await dragOff(screen, PRESS_KEYS.retain.id, OFF_THE_EDGE, HOLD_MS);
		await expectLog(screen, `${PRESS_KEYS.retain.id} press`);
	});

	test("a retained long press survives the drift, and is not also a press", async ({ app, screen }) => {
		await open(app, screen);
		await dragOff(screen, PRESS_KEYS.cancelHold.id, OFF_THE_EDGE * 2, HOLD_MS);
		await expectLog(screen, PRESS_LOG_EMPTY);
		await dragOff(screen, PRESS_KEYS.hold.id, OFF_THE_EDGE * 2, HOLD_MS);
		await expectLog(screen, `${PRESS_KEYS.hold.id} long`);
	});
});

describe("fireOn", () => {
	test("pressIn fires once for a tap, and for a finger that then leaves", async ({ app, screen }) => {
		await open(app, screen);
		await screen.getByTestId(PRESS_KEYS.pressIn.id).tap();
		await expectLog(screen, `${PRESS_KEYS.pressIn.id} press`);
		await screen.getByTestId(PRESS_FIXTURE.clear).tap();
		await dragOff(screen, PRESS_KEYS.pressIn.id, OFF_THE_EDGE, ROLL_MS);
		await expectLog(screen, `${PRESS_KEYS.pressIn.id} press`);
	});
});
