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

/**
 * Opens the fixture, sending the link again if the first one was lost.
 *
 * On iOS a link sent in the same instant the app launches can arrive before it is listening, and the app then
 * stays on its home screen. Only the navigation is repeated, never a check.
 */
async function open(app: Pick<App, "open">, screen: Screen): Promise<void> {
	const until = screen.getByTestId(PRESS_FIXTURE.clear);
	try {
		await app.open({ url: URL, wait: { timeout: 10_000, until } });
	} catch {
		await app.open({ url: URL, wait: { timeout: 20_000, until } });
	}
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

/**
 * Lands on the middle of a key, travels `points` down, and lifts there.
 *
 * Down, because a stack screen on iOS 26 takes a rightward drag from anywhere as its swipe back, and that
 * recogniser winning cancels every tap under it, retained or not.
 */
async function dragOff(screen: Screen, id: string, points: number, durationMs: number): Promise<void> {
	const { center, scale } = await frame(screen, id);
	const to = { x: center.x, y: center.y + points * scale };
	await screen.gesture.path({ durationMs, paths: [[center, to]] });
}

/** Half a key is 24 points, so 50 is well past the edge and still short of the next key. */
const OFF_THE_EDGE = 50;
/** A thumb's roll: quick, and well inside half a second. */
const ROLL_MS = 180;
const HOLD_MS = 1200;

describe("press retention", () => {
	test("cancel, the default, drops a press that leaves the key", async ({ app, screen }) => {
		await open(app, screen);
		await dragOff(screen, PRESS_KEYS.cancel.id, OFF_THE_EDGE, ROLL_MS);
		await expectLog(screen, PRESS_LOG_EMPTY);
		await dragOff(screen, PRESS_KEYS.cancel.id, 12, ROLL_MS);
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
		await dragOff(screen, PRESS_KEYS.cancelHold.id, OFF_THE_EDGE, HOLD_MS);
		await expectLog(screen, PRESS_LOG_EMPTY);
		await dragOff(screen, PRESS_KEYS.hold.id, OFF_THE_EDGE, HOLD_MS);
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
