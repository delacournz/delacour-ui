// A bar drawn outside every Screen, published through Screen.BottomInsetProvider. What each screen
// leaves under its content depends on the bar, the safe area and the keyboard together, and only a
// device has all three. Lengths are compared with the bar's own, because a bounding box is in points
// on iOS and pixels on Android.
import { type App, expect, type Locator, type Screen, test } from "@delacour/warden-e2e";
import { SCHEME } from "../../scripts/previews/config";

const URL = `${SCHEME}://preview?component=screen&demo=floating-bar&theme=light`;

test.use({ launch: "none", systemAlerts: "dismiss" });

async function boxOf(locator: Locator) {
	const box = await locator.boundingBox();
	if (!box) throw new Error("the element has no bounds");
	return { ...box, bottom: box.y + box.height };
}

/** Opens the demo on one of its tabs and measures the bar at rest. */
async function openTab(app: Pick<App, "open">, screen: Screen, tab: "feed" | "chat" | "form") {
	const button = screen.getByTestId(`bar-${tab}`);
	await app.open({ url: URL, wait: { until: button, timeout: 60_000 } });
	if (tab !== "feed") await button.tap({ until: screen.getByTestId(tab === "chat" ? "composer-input" : "field-name") });
	return boxOf(button);
}

test("the bar hides on the way down, content takes its place, and it returns on the way up", async ({
	app,
	device,
	screen,
}) => {
	const bar = await openTab(app, screen, "feed");
	const middle = bar.x + bar.width / 2;
	const swipe = async (from: number, to: number) => {
		await screen.swipe({ durationMs: 400, from: { x: middle, y: bar.y * from }, to: { x: middle, y: bar.y * to } });
		await device.settle();
	};

	await swipe(0.8, 0.4);
	await expect(screen.getByTestId("bar-feed")).not.toBeVisible();
	await swipe(0.4, 0.6);
	await expect(screen.getByTestId("bar-feed")).toBeVisible();

	// All the way to the end, where hiding the bar shortens the list under the finger.
	for (let index = 0; index < 6; index += 1) await swipe(0.85, 0.2);
	await expect(screen.getByTestId("bar-feed")).not.toBeVisible();
	expect((await boxOf(screen.getByTestId("story-30"))).bottom).toBeGreaterThan(bar.y);
});

test("a composer sits above the bar, then on the keyboard, and the newest message keeps its distance", async ({
	app,
	device,
	screen,
}) => {
	const bar = await openTab(app, screen, "chat");
	await device.settle();
	const composer = screen.getByTestId("composer-input");
	const newest = screen.getByTestId("message-24");

	const measure = async () => {
		const [input, message] = [await boxOf(composer), await boxOf(newest)];
		return { bottom: input.bottom, gap: input.y - message.bottom };
	};

	const closed = await measure();
	expect(closed.bottom).toBeLessThan(bar.y);
	expect(closed.gap).toBeGreaterThan(0);

	await composer.tap();
	await expect(device).toHaveKeyboard();
	await device.settle();
	const open = await measure();
	expect(open.bottom).toBeLessThan(closed.bottom - bar.height * 2);
	expect(Math.abs(open.gap - closed.gap)).toBeLessThan(bar.height / 8);

	await device.hideKeyboard();
	await expect(device).not.toHaveKeyboard();
	await device.settle();
	const again = await measure();
	expect(Math.abs(again.bottom - closed.bottom)).toBeLessThan(bar.height / 8);
	expect(Math.abs(again.gap - closed.gap)).toBeLessThan(bar.height / 8);
});

test("a keyboard-aware form brings a covered field above the keyboard", async ({ app, device, screen }) => {
	await openTab(app, screen, "form");
	const field = screen.getByTestId("field-city");
	const before = await boxOf(field);
	await field.tap();
	await expect(device).toHaveKeyboard();
	await device.settle();
	expect((await boxOf(field)).bottom).toBeLessThan(before.bottom);
	await expect(field).toBeVisible();
});
