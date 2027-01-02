/**
 * A field that is given the focus as an overlay closes keeps it.
 *
 * Hiding the page from screen readers under a modal overlay, and showing it
 * again as the overlay closes, must not move the page in the native tree: a
 * field that is moved loses the focus and its keyboard. Only a device has that
 * tree. `<name>-log` is what the field heard.
 */
import { beforeAll, type Device, describe, expect, type Screen, test } from "@delacour/warden-e2e";
import { openNativeModals, touch } from "./helpers";

/** In each platform's units: points on iOS, pixels on Android. */
const DRAG_DISTANCE = { android: 700, ios: 280 } as const;
const GRAB_INSET = { android: 26, ios: 10 } as const;

const KEPT = "focused 1, blurred 0";

test.use({ actionTimeout: 15_000, assertionTimeout: 8_000, launch: "none", systemAlerts: "accept", timeout: 90_000 });

type Point = { x: number; y: number };

/** `outside` is a point on the page that no overlay's panel covers. */
type Close = (screen: Screen, device: Device, name: string, outside: Point) => Promise<void>;

async function boxOf(screen: Screen, id: string) {
	const box = await screen.getByTestId(id).boundingBox();
	if (box === null) throw new Error(`${id} has no frame`);
	return box;
}

const press =
	(part: string): Close =>
	(screen, device, name) =>
		touch(screen, device, screen.getByTestId(`${name}-${part}`));

const pressOutside: Close = async (screen, device, _name, outside) => {
	await device.settle();
	await screen.tapAt(outside);
};

const dragSheet: Close = async (screen, device, name) => {
	await device.settle();
	const box = await boxOf(screen, `${name}-sheet-panel`);
	const [x, y] = [box.x + box.width / 2, box.y + GRAB_INSET[device.os]];
	await screen.swipe({ durationMs: 200, from: { x, y }, to: { x, y: y + DRAG_DISTANCE[device.os] } });
};

const swipeDrawer: Close = async (screen, device, name) => {
	await device.settle();
	const box = await boxOf(screen, `${name}-drawer-panel`);
	const [x, y] = [box.x + box.width * 0.9, box.y + box.height * 0.6];
	await screen.swipe({ durationMs: 200, from: { x, y }, to: { x: box.x + GRAB_INSET[device.os], y } });
};

/** `shown` is a control in the overlay, by the end of its `testID`. A select's options have only their text. */
const CASES: readonly { title: string; opens: string; shown: string | { text: string }; close: Close }[] = [
	{ close: press("sheet-close"), opens: "sheet", shown: "sheet-text", title: "a sheet, by its close button" },
	{ close: pressOutside, opens: "sheet", shown: "sheet-text", title: "a sheet, by its scrim" },
	{ close: dragSheet, opens: "sheet", shown: "sheet-text", title: "a sheet, by a drag" },
	{
		close: (screen, device) => touch(screen, device, screen.getByText("Feijoa").last()),
		opens: "select",
		shown: { text: "Apple" },
		title: "a select, by a pick",
	},
	{ close: press("dialog-close"), opens: "dialog", shown: "dialog-close", title: "a dialog, by its button" },
	{ close: pressOutside, opens: "dialog", shown: "dialog-close", title: "a dialog, by its scrim" },
	{ close: press("drawer-close"), opens: "drawer", shown: "drawer-close", title: "a drawer, by its button" },
	{ close: pressOutside, opens: "drawer", shown: "drawer-close", title: "a drawer, by its scrim" },
	{ close: swipeDrawer, opens: "drawer", shown: "drawer-close", title: "a drawer, by a swipe" },
	{ close: press("popover-close"), opens: "popover", shown: "popover-close", title: "a popover, by its button" },
	{ close: pressOutside, opens: "popover", shown: "popover-close", title: "a popover, by a press outside" },
	{ close: press("tour-next"), opens: "tour", shown: "tour-next", title: "a tour, by its last step" },
	{ close: pressOutside, opens: "tour", shown: "tour-next", title: "a tour, by its scrim" },
];

for (const name of ["focus-pushed", "focus-modal"]) {
	describe(`a field on a ${name} screen keeps the focus it is given by`, () => {
		beforeAll(async ({ app, device, screen }) => {
			await openNativeModals(app, device, screen, { path: "/focus", until: "present-focus-modal" });
			if (name !== "focus-pushed") {
				await touch(screen, device, screen.getByTestId("present-focus-modal"));
				await screen.getByTestId(`${name}-title`).waitFor({ timeout: 30_000 });
			}
			await device.settle();
		});

		for (const { title, opens, shown, close } of CASES) {
			test(title, async ({ device, screen }) => {
				const log = screen.getByTestId(`${name}-log`);
				await touch(screen, device, screen.getByTestId(`${name}-reset`));
				// The blur of a field that had the focus lands after the count is cleared.
				await device.settle();
				await touch(screen, device, screen.getByTestId(`${name}-reset`));
				await expect(log).toHaveText("focused 0, blurred 0");

				// The end of the title's row, beside a drawer from the start edge. Read now: under
				// an overlay the page is hidden from the tree the driver reads.
				const row = await boxOf(screen, `${name}-title`);
				const outside = { x: row.x + row.width - GRAB_INSET[device.os], y: row.y + row.height / 2 };

				await touch(screen, device, screen.getByTestId(`${name}-open-${opens}`));
				const inside =
					typeof shown === "string" ? screen.getByTestId(`${name}-${shown}`) : screen.getByText(shown.text);
				await inside.waitFor();
				await close(screen, device, name, outside);

				await expect(inside).toBeHidden();
				await device.settle();
				await expect(log).toHaveText(KEPT);
			});
		}
	});
}
