import { type App, type Device, describe, expect, type Locator, type Screen, test } from "@delacour/warden-e2e";

/**
 * A whole `Screen` in a native form sheet, on the demo routes under `/screen/form-sheet`.
 *
 * iOS sizes the first scroll view it finds in a form sheet itself. It once took the screen's background for a
 * header above the scroll area and left the area no height. Only the drawn frames show that: React's own
 * `onLayout` still reported the height the layout asked for. `scroll-insets` never had the bug: its
 * `SafeAreaProvider` is a native view between the sheet and the screen.
 */
test.use({ launch: "none", systemAlerts: "dismiss" });

const SCHEME = "dlc-ui-playground";
const LAST_ROW = "form-sheet-row-30";
/** Points on iOS and pixels on Android, so the slack covers a rounded pixel at either density. */
const SLACK = 3;
const MAX_DRAGS = 12;

/**
 * Opens the list, presents the sheet from it, and checks a sheet is what came up. A navigator draws the first route of
 * its stack as a card whatever its `presentation`, so a link straight to a sheet shows none of this.
 * The link waits for the home screen: one sent while the app is still starting is lost.
 */
async function openSheet(
	{ app, device, screen }: { app: Pick<App, "open">; device: Pick<Device, "openLink" | "settle">; screen: Screen },
	name: string
): Promise<void> {
	const row = screen.getByTestId(`folder-index-/screen/form-sheet/${name}`);
	await app.open({ wait: { timeout: 60_000, until: screen.getByTestId("theme-toggle") } });
	await device.openLink(`${SCHEME}://screen/form-sheet`, { until: row, waitMs: 20_000 });
	await row.tap();
	await expect(screen.getByTestId("form-sheet-done")).toBeVisible();
	await device.settle();
	expect((await screen.getByTestId("form-sheet-screen").boundingBox()).y).toBeGreaterThan(SLACK);
}

/**
 * Drags the scroll area up until the row is inside it. A row clipped behind the footer still counts as visible, so
 * this goes by its frame. Each drag starts at a different height: on iOS a drag that repeats the last one exactly is
 * sometimes ignored in a sheet, over and over, by a scroll view that answers the next drag from anywhere else.
 */
async function dragInto(screen: Screen, device: Pick<Device, "settle">, row: Locator): Promise<void> {
	const scroll = screen.getByTestId("form-sheet-scroll");
	for (let drags = 0; drags < MAX_DRAGS; drags++) {
		const box = await scroll.boundingBox();
		if (await row.isVisible()) {
			const { y, height } = await row.boundingBox();
			if (y + height <= box.y + box.height + SLACK) return;
		}
		const x = box.x + box.width / 2;
		const from = { x, y: box.y + box.height * (0.88 - (drags % 4) * 0.06) };
		const to = { x, y: box.y + box.height * 0.1 };
		await screen.gesture.path({ durationMs: 400, paths: [[from, to]] });
		await device.settle();
	}
}

describe("a Screen with a scroll area in a form sheet", () => {
	for (const name of ["scroll", "scroll-insets", "scroll-fitted"]) {
		test(`${name}: the body fills the space between the navbar and the footer, and scrolls to its end`, async ({
			app,
			device,
			screen,
		}) => {
			const done = screen.getByTestId("form-sheet-done");
			await openSheet({ app, device, screen }, name);
			await expect(screen.getByTestId("form-sheet-row-1")).toBeVisible();

			const navbar = await screen.getByTestId("form-sheet-navbar").boundingBox();
			const scroll = await screen.getByTestId("form-sheet-scroll").boundingBox();
			const row = await screen.getByTestId("form-sheet-row-1").boundingBox();
			const button = await done.boundingBox();
			expect(Math.abs(scroll.y - (navbar.y + navbar.height))).toBeLessThanOrEqual(SLACK);
			expect(scroll.height).toBeGreaterThan(navbar.height * 2);
			expect(row.y).toBeGreaterThanOrEqual(navbar.y + navbar.height - SLACK);
			expect(scroll.y + scroll.height).toBeLessThanOrEqual(button.y + SLACK);

			await dragInto(screen, device, screen.getByTestId(LAST_ROW));
			await expect(screen.getByTestId(LAST_ROW)).toBeVisible();
			const last = await screen.getByTestId(LAST_ROW).boundingBox();
			expect(last.y + last.height).toBeLessThanOrEqual((await done.boundingBox()).y + SLACK);

			await done.tap();
			await expect(done).toBeHidden();
		});
	}
});

describe("a Screen with fixed content in a form sheet", () => {
	for (const name of ["fixed", "fixed-fitted"]) {
		test(`${name}: the content is drawn whole, and answers a press`, async ({ app, device, screen }) => {
			const done = screen.getByTestId("form-sheet-done");
			await openSheet({ app, device, screen }, name);
			await expect(screen.getByTestId("form-sheet-title")).toBeVisible();

			const sheet = await screen.getByTestId("form-sheet-screen").boundingBox();
			const title = await screen.getByTestId("form-sheet-title").boundingBox();
			const button = await done.boundingBox();
			expect(title.y).toBeGreaterThanOrEqual(sheet.y - SLACK);
			expect(button.y + button.height).toBeLessThanOrEqual(sheet.y + sheet.height + SLACK);

			await done.tap();
			await expect(done).toBeHidden();
		});
	}
});
