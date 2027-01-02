import { type App, describe, expect, type Screen, test } from "@delacour/warden-e2e";
import { SCRIM_FIXTURE as ids, type ScrimCase } from "../../src/lib/scrim-fixture";

/**
 * A scrim with no colour takes the touch as a coloured one does, on the fixture route `src/app/e2e/scrim.tsx`.
 *
 * On Android Gesture Handler searches the views under a touch by itself, and passes over a view that has no
 * background, so the row behind a clear scrim used to take the tap that closed the overlay. Nothing short of a
 * device runs that search.
 */
test.use({ launch: "none", systemAlerts: "dismiss" });

const SCHEME = "dlc-ui-playground";

type Fixture = { app: Pick<App, "open">; screen: Screen };

/**
 * Opens a case's overlay and returns the row's centre, read before the overlay hides the app from the
 * accessibility tree. The row is pressed once first, so a row that takes no touches at all cannot pass.
 */
async function openOverlay({ app, screen }: Fixture, name: ScrimCase): Promise<{ x: number; y: number }> {
	const row = screen.getByTestId(ids.row);
	await app.open({ url: `${SCHEME}://e2e/scrim?case=${name}`, wait: { timeout: 30_000, until: row } });
	await row.tap();
	await expect(row).toHaveText("pressed 1");
	const box = await row.boundingBox();
	await screen.getByTestId(ids.open).tap();
	await expect(screen.getByTestId(ids.close)).toBeVisible();
	return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

describe("a clear scrim", () => {
	for (const name of ["sheet", "dialog", "popover"] as const) {
		test(`${name}: a tap beside the panel closes it and does not press the row behind`, async ({
			app,
			device,
			screen,
		}) => {
			const row = await openOverlay({ app, screen }, name);
			await device.settle();
			await screen.tapAt(row);
			await expect(screen.getByTestId(ids.close)).toBeHidden();
			await expect(screen.getByTestId(ids.row)).toHaveText("pressed 1");
			await screen.getByTestId(ids.row).tap();
			await expect(screen.getByTestId(ids.row)).toHaveText("pressed 2");
		});
	}

	for (const [name, title] of [
		["sheet-inert", "pressBehavior none takes the tap and does nothing"],
		["sheet-faded", "an overlay at opacity 0 takes the tap too"],
	] as const) {
		test(`sheet: ${title}`, async ({ app, device, screen }) => {
			const row = await openOverlay({ app, screen }, name);
			await device.settle();
			await screen.tapAt(row);
			await device.settle();
			await expect(screen.getByTestId(ids.close)).toBeVisible();
			await screen.getByTestId(ids.close).tap();
			await expect(screen.getByTestId(ids.row)).toHaveText("pressed 1");
		});
	}

	test("sheet: enableTouchThrough lets the tap reach the row", async ({ app, device, screen }) => {
		const row = await openOverlay({ app, screen }, "sheet-through");
		await device.settle();
		await screen.tapAt(row);
		await expect(screen.getByTestId(ids.row)).toHaveText("pressed 2");
		await expect(screen.getByTestId(ids.close)).toBeVisible();
	});

	test("sheet: the first tap on a field inside focuses it", async ({ app, device, screen }) => {
		await openOverlay({ app, screen }, "sheet");
		await device.settle();
		await screen.getByTestId(ids.field).tap();
		await expect(screen.getByTestId(ids.focused)).toHaveText("focused 1");
	});
});
