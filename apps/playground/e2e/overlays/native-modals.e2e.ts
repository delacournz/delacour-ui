/**
 * Every overlay, opened from a pushed screen and from each native modal
 * presentation, with no host written for it.
 *
 * Two checks, because neither the accessibility tree nor a press can tell a
 * covered overlay from one on top. On iOS an overlay behind a modal is in the
 * tree, says it can be hit, and a press at its button works: the driver hands the
 * touch to the element, not to whatever is drawn there. So each overlay must
 * first change the pixels where its button is, and then take a press, which
 * `<name>-last` reports.
 *
 * Leave the working tree alone while this runs, and run one platform at a time.
 * The app is a dev client, and any change Metro sees raises React Native's
 * "Refreshing…" banner, a window over the whole app that swallows the next press.
 */
import { beforeAll, type Device, describe, expect, type Locator, type Screen, test } from "@delacour/warden-e2e";
import { $ } from "bun";

const ROUTES = "dlc-ui-playground://native-modals";

/** How far the toast's action sits in from its trailing edge, in points. iOS reads the card as one element. */
const TOAST_ACTION_INSET = 74;

/** Most of the screen's width, in each platform's units: points on iOS, pixels on Android. */
const SWIPE_DISTANCE = { android: 800, ios: 330 } as const;

/** Screenshot pixels per unit of a `boundingBox`: points on the suite's iPhone, already pixels on Android. */
const SCREENSHOT_SCALE = { android: 1, ios: 3 } as const;

/** How far a channel moves before it counts, and how many must: a white toast over a white screen is mostly its text. */
const CHANNEL_TOLERANCE = 16;
const DRAWN_SHARE = 0.01;

const OPEN_ATTEMPTS = 3;
const OPEN_TIMEOUT_MS = 4000;

/** Read from the runner's environment, since a skip is decided before there is a device. */
const IS_ANDROID = process.env.WARDEN_PLATFORM === "android";

type Presentation = {
	name: string;
	/** Has a host inside the modal: a `Screen` mounts one, or `Overlay.Host` is written. */
	hasHost: boolean;
};

const PRESENTATIONS: readonly Presentation[] = [
	{ hasHost: true, name: "pushed" },
	{ hasHost: true, name: "modal" },
	{ hasHost: true, name: "full-screen" },
	{ hasHost: false, name: "form-sheet" },
	{ hasHost: true, name: "form-sheet-host" },
];

test.use({ actionTimeout: 15_000, assertionTimeout: 8_000, launch: "none", systemAlerts: "accept", timeout: 150_000 });

/**
 * Android 17 asks for this on a fresh install, over the dev launcher. The link to
 * Metro then closes the prompt and is dropped with it, so the app never loads.
 * Older versions have no such permission, and refuse the grant.
 */
async function grantLocalNetwork(): Promise<void> {
	if (!IS_ANDROID) return;
	const { WARDEN_BUNDLE_ID: app = "nz.co.delacour.ui.playground", WARDEN_UDID: serial = "" } = process.env;
	await $`adb -s ${serial} shell pm grant ${app} android.permission.ACCESS_LOCAL_NETWORK`.quiet().nothrow();
}

/**
 * Touches the middle of a control in an overlay, once its entrance has ended.
 *
 * At a point rather than with `tap()`, which refuses a control it thinks is
 * covered and decides that by tree order; overlays are ordered by `zIndex`.
 */
async function touch(screen: Screen, device: Device, control: Locator): Promise<void> {
	await control.waitFor();
	await device.settle();
	const box = await control.boundingBox();
	if (box === null) throw new Error("the control has no frame");
	await screen.tapAt({ x: box.x + box.width / 2, y: box.y + box.height / 2 });
}

type Box = { x: number; y: number; width: number; height: number };

/** The pixels of a screenshot inside `box`, three bytes each. */
async function pixels(screenshot: string, box: Box, scale: number): Promise<Uint8Array> {
	const [width, height, x, y] = [box.width, box.height, box.x, box.y].map((value) => Math.round(value * scale));
	const crop = `crop=${width}:${height}:${x}:${y}`;
	const output =
		await $`ffmpeg -hide_banner -loglevel error -i ${screenshot} -vf ${crop} -pix_fmt rgb24 -f rawvideo -`.quiet();
	return output.bytes();
}

/** Fails unless something was drawn over `box` between two screenshots. */
async function expectDrawn(before: string, after: string, box: Box, scale: number): Promise<void> {
	const [was, is] = await Promise.all([pixels(before, box, scale), pixels(after, box, scale)]);
	const changed = is.filter((value, index) => Math.abs(value - (was[index] ?? 0)) > CHANNEL_TOLERANCE).length;
	const share = changed / is.length;
	if (share < DRAWN_SHARE) {
		throw new Error(`the overlay is not on screen: ${(share * 100).toFixed(2)}% of its button's pixels changed`);
	}
}

/**
 * Presses a trigger until its overlay is up, and checks that it can be seen. An
 * overlay that is still animating closed takes the first press, as it should.
 */
async function open(screen: Screen, device: Device, trigger: string, overlay: Locator): Promise<void> {
	await device.settle();
	const before = await device.screenshot(`before-${trigger}`);
	for (let attempt = 1; ; attempt++) {
		await touch(screen, device, screen.getByTestId(trigger));
		try {
			await overlay.waitFor({ timeout: OPEN_TIMEOUT_MS });
			break;
		} catch (error) {
			if (attempt === OPEN_ATTEMPTS) throw error;
		}
	}
	await device.settle();
	const box = await overlay.boundingBox();
	if (box === null) throw new Error("the overlay has no frame");
	await expectDrawn(before, await device.screenshot(`after-${trigger}`), box, SCREENSHOT_SCALE[device.os]);
}

/** On iOS the card is one element, named with its buttons; on Android its title is the element. */
function toastCard(screen: Screen, device: Device): Locator {
	return device.isIOS ? screen.getByLabel(/^Archived, /).first() : screen.getByText("Archived").first();
}

async function pressToastAction(screen: Screen, device: Device): Promise<void> {
	if (device.isAndroid) {
		await touch(screen, device, screen.getByText("Undo").first());
		return;
	}
	const card = toastCard(screen, device);
	await card.waitFor();
	await device.settle();
	const box = await card.boundingBox();
	if (box === null) throw new Error("no toast");
	await screen.tapAt({ x: box.x + box.width - TOAST_ACTION_INSET, y: box.y + box.height / 2 });
}

for (const { name, hasHost } of PRESENTATIONS) {
	describe.serial(`overlays from a ${name} screen`, () => {
		const id = (part: string) => `${name}-${part}`;

		beforeAll(async ({ app, device, screen }) => {
			await grantLocalNetwork();
			// The home screen's own control. The dev launcher shows the app's name too, and
			// a link opened while the launcher is still loading the bundle cancels the load.
			await app.open({ wait: { timeout: 90_000, until: screen.getByTestId("theme-toggle") } });
			await device.settle({ quietMs: 500, timeout: 5000 });
			await device.openLink(ROUTES, { until: screen.getByTestId("present-modal"), waitMs: 20_000 });
			if (name !== "pushed") {
				// One press, then the wait. `tap({ until })` presses again when the route is slow
				// to open, and by then a form sheet covers the button.
				await touch(screen, device, screen.getByTestId(`present-${name}`));
				await screen.getByTestId(id("title")).waitFor({ timeout: 30_000 });
			}
			await device.settle();
		});

		const pressed = async (screen: Screen, what: string) => {
			await expect(screen.getByTestId(id("last"))).toHaveText(what);
		};

		test("a dialog", async ({ device, screen }) => {
			await open(screen, device, id("open-dialog"), screen.getByTestId(id("dialog-action")));
			await touch(screen, device, screen.getByTestId(id("dialog-action")));
			await touch(screen, device, screen.getByTestId(id("dialog-close")));
			await expect(screen.getByTestId(id("dialog-action"))).toBeHidden();
			await pressed(screen, "dialog");
		});

		test("a sheet", async ({ device, screen }) => {
			await open(screen, device, id("open-sheet"), screen.getByTestId(id("sheet-action")));
			await touch(screen, device, screen.getByTestId(id("sheet-action")));
			await touch(screen, device, screen.getByTestId(id("sheet-close")));
			await expect(screen.getByTestId(id("sheet-action"))).toBeHidden();
			await pressed(screen, "sheet");
		});

		test("a popover", async ({ device, screen }) => {
			await open(screen, device, id("open-popover"), screen.getByTestId(id("popover-action")));
			await touch(screen, device, screen.getByTestId(id("popover-action")));
			await pressed(screen, "popover");
			await screen.tapAt((await screen.getByTestId(id("title")).boundingBox()) ?? { x: 0, y: 0 });
			await expect(screen.getByTestId(id("popover-action"))).toBeHidden();
		});

		test("a select", async ({ device, screen }) => {
			await open(screen, device, id("open-select"), screen.getByText("Feijoa"));
			await touch(screen, device, screen.getByText("Feijoa"));
			await expect(screen.getByText("Apple")).toBeHidden();
			await expect(screen.getByTestId(id("fruit"))).toHaveText("feijoa");
		});

		test("a sheet opened from a dialog, over it", async ({ device, screen }) => {
			await open(screen, device, id("open-dialog"), screen.getByTestId(id("dialog-action")));
			await open(screen, device, id("dialog-sheet"), screen.getByTestId(id("dialog-sheet-action")));
			await touch(screen, device, screen.getByTestId(id("dialog-sheet-action")));
			await touch(screen, device, screen.getByTestId(id("dialog-sheet-close")));
			await expect(screen.getByTestId(id("dialog-sheet-action"))).toBeHidden();
			await touch(screen, device, screen.getByTestId(id("dialog-close")));
			await expect(screen.getByTestId(id("dialog-close"))).toBeHidden();
			await pressed(screen, "dialog-sheet");
		});

		test.skipIf(!IS_ANDROID)("back closes a sheet over a dialog, then the dialog", async ({ device, screen }) => {
			await open(screen, device, id("open-dialog"), screen.getByTestId(id("dialog-action")));
			await open(screen, device, id("dialog-sheet"), screen.getByTestId(id("dialog-sheet-action")));
			await device.back();
			await expect(screen.getByTestId(id("dialog-sheet-action"))).toBeHidden();
			await expect(screen.getByTestId(id("dialog-action"))).toBeVisible();
			await device.settle();
			await device.back();
			await expect(screen.getByTestId(id("dialog-action"))).toBeHidden();
			await expect(screen.getByTestId(id("title"))).toBeVisible();
		});

		test("a sheet from a dialog that was itself opened over a popover's sheet", async ({ device, screen }) => {
			await open(screen, device, id("open-stack"), screen.getByTestId(id("stack-sheet")));
			await open(screen, device, id("stack-sheet"), screen.getByTestId(id("stack-dialog")));
			await open(screen, device, id("stack-dialog"), screen.getByTestId(id("stack-second")));
			await touch(screen, device, screen.getByTestId(id("stack-drop-sheet")));
			await expect(screen.getByTestId(id("stack-dialog"))).toBeHidden();
			await open(screen, device, id("stack-second"), screen.getByTestId(id("stack-second-action")));
			await touch(screen, device, screen.getByTestId(id("stack-second-action")));
			if (device.isAndroid) await device.back();
			else await touch(screen, device, screen.getByTestId(id("stack-second-close")));
			await expect(screen.getByTestId(id("stack-second-action"))).toBeHidden();
			await touch(screen, device, screen.getByTestId(id("stack-dialog-close")));
			await expect(screen.getByTestId(id("stack-dialog-close"))).toBeHidden();
			await screen.tapAt((await screen.getByTestId(id("title")).boundingBox()) ?? { x: 0, y: 0 });
			await expect(screen.getByTestId(id("stack-sheet"))).toBeHidden();
			await pressed(screen, "stack");
		});

		// A `Menu` is a native modal of its own. In the window layer, which a form
		// sheet with no host falls back to, iOS has nothing to present it from.
		test.skipIf(!hasHost && !IS_ANDROID)("a menu opened from a dialog", async ({ device, screen }) => {
			await open(screen, device, id("open-dialog"), screen.getByTestId(id("dialog-action")));
			await open(screen, device, id("dialog-menu"), screen.getByTestId(id("dialog-menu-item")));
			await touch(screen, device, screen.getByTestId(id("dialog-menu-item")));
			await expect(screen.getByTestId(id("dialog-menu-item"))).toBeHidden();
			await touch(screen, device, screen.getByTestId(id("dialog-close")));
			await expect(screen.getByTestId(id("dialog-close"))).toBeHidden();
			await pressed(screen, "dialog-menu");
		});

		test("a toast, by its action and by a swipe", async ({ device, screen }) => {
			await open(screen, device, id("open-toast"), toastCard(screen, device));
			await pressToastAction(screen, device);
			await pressed(screen, "toast-action");
			await expect(toastCard(screen, device)).toHaveCount(0);

			await open(screen, device, id("open-toast"), toastCard(screen, device));
			await device.settle();
			const card = await toastCard(screen, device).boundingBox();
			if (card === null) throw new Error("no toast");
			const y = card.y + card.height / 2;
			await screen.swipe({
				durationMs: 200,
				from: { x: card.x + 60, y },
				to: { x: card.x + SWIPE_DISTANCE[device.os], y },
			});
			await expect(toastCard(screen, device)).toHaveCount(0, { timeout: 2500 });
		});

		test("a toast over a React Native Modal", async ({ device, screen }) => {
			await open(screen, device, id("open-sheet"), screen.getByTestId(id("sheet-action")));
			await touch(screen, device, screen.getByTestId(id("sheet-action")));
			await touch(screen, device, screen.getByTestId(id("sheet-close")));
			await expect(screen.getByTestId(id("sheet-action"))).toBeHidden();

			await open(screen, device, id("open-rn-modal"), screen.getByTestId(id("rn-modal-toast")));
			await open(screen, device, id("rn-modal-toast"), toastCard(screen, device));
			await pressToastAction(screen, device);
			await expect(screen.getByTestId(id("rn-modal-last"))).toHaveText("toast-action");
			await touch(screen, device, screen.getByTestId(id("rn-modal-close")));
			await expect(screen.getByTestId(id("rn-modal-close"))).toBeHidden();
		});

		test("a toast over an open image viewer", async ({ device, screen }) => {
			await open(screen, device, id("open-viewer"), toastCard(screen, device));
			await pressToastAction(screen, device);
			await expect(toastCard(screen, device)).toHaveCount(0);
			await touch(screen, device, screen.getByTestId("image-viewer-close"));
			await pressed(screen, "toast-action");
		});

		// Last, since it leaves the screen.
		test("a toast that outlives its screen", async ({ device, screen }) => {
			await open(screen, device, id("open-toast"), toastCard(screen, device));
			await touch(screen, device, screen.getByTestId(id("back")));
			await expect(screen.getByTestId(id("title"))).toBeHidden();
			await expect(toastCard(screen, device)).toBeVisible();
			await pressToastAction(screen, device);
			await expect(toastCard(screen, device)).toHaveCount(0);
		});
	});
}
