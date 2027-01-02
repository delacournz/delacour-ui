// An overlay Screen.Footer lets touches through beside its content, and `touchBandHeight` stops them.
// Hit testing is each platform's own, and gestures and native scrolling resolve it separately on
// Android, so every case is checked with a tap on a library row and with a drag.
import { type App, expect, type Screen, test } from "@delacour/warden-e2e";
import { SCHEME } from "../../scripts/previews/config";

const URL = `${SCHEME}://preview?component=screen&demo=footer-pass-through&theme=light`;
const ROW_COUNT = 24;

test.use({ launch: "none", systemAlerts: "dismiss" });

/**
 * Opens the demo and finds the point left of the pill, level with its centre, and the row under it.
 * Lengths are taken from the pill, because a bounding box is in points on iOS and pixels on Android.
 */
async function openBesidePill(app: Pick<App, "open">, screen: Screen) {
	const pill = screen.getByTestId("toggle-band");
	await app.open({ url: URL, wait: { until: pill, timeout: 60_000 } });
	const box = await pill.boundingBox();
	if (!box) throw new Error("the pill has no bounds");
	const point = { x: box.x / 2, y: box.y + box.height / 2 };
	const drag = { durationMs: 600, from: point, to: { x: point.x, y: point.y - box.height * 5 } };

	for (let index = 1; index <= ROW_COUNT; index += 1) {
		const row = screen.getByTestId(`row-${index}`);
		if ((await row.count()) === 0) continue;
		const rowBox = await row.boundingBox();
		if (rowBox && rowBox.y < point.y && point.y < rowBox.y + rowBox.height) {
			return { drag, pill, point, row, rowTop: rowBox.y, title: `Message ${index}` };
		}
	}
	throw new Error(`no row under y=${point.y}`);
}

test("a row showing beside the pill can be tapped", async ({ app, screen }) => {
	const { point, title } = await openBesidePill(app, screen);
	await expect(screen.getByTestId("last-tapped")).toHaveText("Nothing tapped");
	await screen.tapAt(point);
	await expect(screen.getByTestId("last-tapped")).toHaveText(`${title} tapped`);
});

test("a drag that starts beside the pill scrolls the list", async ({ app, device, screen }) => {
	const { drag, row, rowTop } = await openBesidePill(app, screen);
	await screen.swipe(drag);
	await device.settle();
	expect((await row.boundingBox())?.y ?? rowTop).toBeLessThan(rowTop - (drag.from.y - drag.to.y) / 2);
});

test("a touch band keeps the tap and the drag off the list", async ({ app, device, screen }) => {
	const { drag, pill, point, row, rowTop } = await openBesidePill(app, screen);
	await pill.tap({ until: screen.getByText("Band on") });
	await screen.tapAt(point);
	await screen.swipe(drag);
	await device.settle();
	await expect(screen.getByTestId("last-tapped")).toHaveText("Nothing tapped");
	expect(Math.abs(((await row.boundingBox())?.y ?? 0) - rowTop)).toBeLessThan(4);
});
