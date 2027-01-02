/** What the `overlays` specs share. */
import type { App, Device, Locator, Screen } from "@delacour/warden-e2e";
import { $ } from "bun";

const ROUTES = "dlc-ui-playground://native-modals";

/** Read from the runner's environment, since a skip is decided before there is a device. */
export const IS_ANDROID = process.env.WARDEN_PLATFORM === "android";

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
export async function touch(screen: Screen, device: Device, control: Locator): Promise<void> {
	await control.waitFor();
	await device.settle();
	const box = await control.boundingBox();
	if (box === null) throw new Error("the control has no frame");
	await screen.tapAt({ x: box.x + box.width / 2, y: box.y + box.height / 2 });
}

/** Launches the app and opens the screen at `path` under `/native-modals`, once `until` is on it. */
export async function openNativeModals(
	app: App,
	device: Device,
	screen: Screen,
	{ path = "", until }: { path?: string; until: string }
): Promise<void> {
	await grantLocalNetwork();
	// The home screen's own control. The dev launcher shows the app's name too, and
	// a link opened while the launcher is still loading the bundle cancels the load.
	await app.open({ wait: { timeout: 90_000, until: screen.getByTestId("theme-toggle") } });
	await device.settle({ quietMs: 500, timeout: 5000 });
	await device.openLink(`${ROUTES}${path}`, { until: screen.getByTestId(until), waitMs: 20_000 });
}
