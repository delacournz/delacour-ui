import { type App, describe, expect, type Locator, type Screen, test } from "@delacour/warden-e2e";
import {
	LAYOUT_FIXTURE as ids,
	LAYOUT_GROWING_MAX_ROWS,
	LAYOUT_INITIAL_SECTION,
	LAYOUT_MAX_ROWS,
	LAYOUT_SECTIONS,
	LAYOUT_YEAR,
	type LayoutCase,
} from "../../src/lib/layout-fixture";

/**
 * What a component measures of itself, checked against where the platform drew it, on the fixture route
 * `src/app/e2e/layout.tsx` (one `?case=` per `describe`).
 *
 * A view inside a `GestureDetector` reports an `onLayout` position relative to the detector, which is always the
 * origin. Nothing short of a device shows that: the render suites have no layout engine.
 */
test.use({ launch: "none", systemAlerts: "dismiss" });

const SCHEME = "dlc-ui-playground";

type Box = { x: number; y: number; width: number; height: number };

async function openCase(app: Pick<App, "open">, name: LayoutCase, ready: Locator): Promise<void> {
	await app.open({ url: `${SCHEME}://e2e/layout?case=${name}`, wait: { timeout: 30_000, until: ready } });
}

/** Points on iOS and pixels on Android, so the slack covers a rounded pixel at either density. */
const SLACK = 3;

function isOver(indicator: Box, tab: Box): boolean {
	return Math.abs(indicator.x - tab.x) <= SLACK && Math.abs(indicator.width - tab.width) <= SLACK;
}

/** Polls until the indicator covers the tab, and fails with both frames when it never does. */
async function expectIndicatorOver(screen: Screen, value: string, timeoutMs = 5000): Promise<void> {
	const deadline = Date.now() + timeoutMs;
	let indicator: Box;
	let tab: Box;
	do {
		indicator = await screen.getByTestId(ids.indicator).boundingBox();
		tab = await screen.getByTestId(ids.tab(value)).boundingBox();
		if (isOver(indicator, tab)) return;
	} while (Date.now() < deadline);
	expect({ width: indicator.width, x: indicator.x }).toEqual({ width: tab.width, x: tab.x });
}

/** Drags the panels sideways by a fraction of their width, slowly enough that the release is no flick. */
async function dragPanels(screen: Screen, fraction: number): Promise<void> {
	const box = await screen.getByTestId(ids.panelButton).boundingBox();
	const y = box.y - box.height;
	const from = { x: box.x + box.width * (fraction > 0 ? 0.15 : 0.85), y };
	const to = { x: from.x + box.width * fraction, y };
	await screen.gesture.path({ durationMs: 700, paths: [[from, to, to]] });
}

describe("Tabs", () => {
	test("the indicator sits under each tab as it is selected", async ({ app, screen }) => {
		await openCase(app, "tabs", screen.getByTestId(ids.tab("one")));
		await expectIndicatorOver(screen, "one");
		await screen.getByTestId(ids.tab("three")).tap();
		await expectIndicatorOver(screen, "three");
		await screen.getByTestId(ids.tab("two")).tap();
		await expectIndicatorOver(screen, "two");
	});
});

describe("Tabs.ScrollView", () => {
	test("opens scrolled to an initial tab that is not the first", async ({ app, screen }) => {
		await openCase(app, "tabs-scroll", screen.getByTestId(ids.widen));
		await expect(screen.getByTestId(ids.tab(LAYOUT_INITIAL_SECTION))).toBeVisible();
		await expectIndicatorOver(screen, LAYOUT_INITIAL_SECTION);
	});

	test("the bar and the indicator follow a tab that moved without changing size", async ({ app, device, screen }) => {
		await openCase(app, "tabs-scroll", screen.getByTestId(ids.widen));
		const tab = screen.getByTestId(ids.tab(LAYOUT_INITIAL_SECTION));
		await expect(tab).toBeVisible();
		const before = await tab.boundingBox();
		await screen.getByTestId(ids.widen).tap();
		await device.settle();
		await expectIndicatorOver(screen, LAYOUT_INITIAL_SECTION);
		const after = await tab.boundingBox();
		expect(Math.abs(after.x - before.x)).toBeLessThanOrEqual(SLACK);
	});

	test("a hand scroll is left where the hand put it", async ({ app, device, screen }) => {
		await openCase(app, "tabs-scroll", screen.getByTestId(ids.widen));
		const tab = screen.getByTestId(ids.tab(LAYOUT_INITIAL_SECTION));
		await expect(tab).toBeVisible();
		const before = await tab.boundingBox();
		const y = before.y + before.height / 2;
		await screen.gesture.path({
			durationMs: 600,
			paths: [
				[
					{ x: before.x, y },
					{ x: before.x + before.width, y },
					{ x: before.x + before.width, y },
				],
			],
		});
		await device.settle();
		const after = await tab.boundingBox();
		expect(after.x).toBeGreaterThan(before.x + before.width / 2);
		await expectIndicatorOver(screen, LAYOUT_INITIAL_SECTION);
	});

	test("the last tab is scrolled to when it is selected", async ({ app, screen }) => {
		const last = LAYOUT_SECTIONS[LAYOUT_SECTIONS.length - 1] ?? "";
		await openCase(app, "tabs-scroll", screen.getByTestId(ids.widen));
		await screen.getByTestId(ids.tab("section-10")).tap();
		await expectIndicatorOver(screen, "section-10");
		await screen.getByTestId(ids.tab("section-11")).tap();
		await expectIndicatorOver(screen, "section-11");
		await screen.getByTestId(ids.tab(last)).tap();
		await expectIndicatorOver(screen, last);
	});
});

describe("Tabs swipe", () => {
	test("steps over a disabled tab", async ({ app, screen }) => {
		await openCase(app, "tabs-swipe", screen.getByTestId(ids.panelButton));
		await dragPanels(screen, -0.7);
		await expect(screen.getByTestId(ids.selected)).toHaveText("selected three");
		await expectIndicatorOver(screen, "three");
	});

	test("a change grabbed mid-spring and released on the old tab selects it, and its panel takes touches", async ({
		app,
		screen,
	}) => {
		await openCase(app, "tabs-swipe", screen.getByTestId(ids.panelButton));
		await screen.getByTestId(ids.arm).tap();
		await dragPanels(screen, 0.7);
		await expect(screen.getByTestId(ids.selected)).toHaveText("selected one");
		await expectIndicatorOver(screen, "one");
		await screen.getByTestId(ids.panelButton).tap();
		await expect(screen.getByTestId(ids.panelButton)).toHaveText("pressed 1");
	});
});

describe("Calendar", () => {
	test("the year list opens on the visible year", async ({ app, screen }) => {
		const year = screen.getByTestId(`${ids.calendar}-year-${LAYOUT_YEAR}`);
		await openCase(app, "calendar", screen.getByTestId(`${ids.calendar}-caption`));
		await expect(year).toBeVisible();
	});
});

describe("Textarea without a value", () => {
	test("grows with its text to maxRows, and keeps both through a colour change", async ({ app, device, screen }) => {
		const field = screen.getByTestId(ids.growingField);
		await openCase(app, "textarea", field);
		const height = async () => {
			await device.settle();
			return (await field.boundingBox()).height;
		};
		const measure = async (lines: number) => {
			await field.fill(Array.from({ length: lines }, (_, index) => `line ${index + 1}`).join("\n"));
			return height();
		};

		const one = await measure(1);
		const tallest = await measure(LAYOUT_GROWING_MAX_ROWS);
		expect(tallest).toBeGreaterThan(one * 2);
		expect(Math.abs((await measure(LAYOUT_GROWING_MAX_ROWS + 2)) - tallest)).toBeLessThanOrEqual(SLACK);
		// Three is half way from one to five. A single line's height, multiplied, would multiply its rounding too.
		const three = await measure(3);
		expect(Math.abs(three - (one + tallest) / 2)).toBeLessThanOrEqual(SLACK);

		await screen.getByTestId(ids.recolour).tap();
		expect(Math.abs((await height()) - three)).toBeLessThanOrEqual(SLACK);
		await expect(field).toHaveValue("line 1\nline 2\nline 3");
		expect(Math.abs((await measure(1)) - one)).toBeLessThanOrEqual(SLACK);
	});
});

describe("Textarea in an Input.Group", () => {
	test("grows with its text to maxRows, and keeps the parts around it in place", async ({ app, device, screen }) => {
		const field = screen.getByTestId(ids.groupField);
		await openCase(app, "group-textarea", field);
		const measure = async (lines: number) => {
			await field.fill(Array.from({ length: lines }, (_, index) => `line ${index + 1}`).join("\n"));
			await device.settle();
			const box = await field.boundingBox();
			const beside = await screen.getByTestId(ids.groupRowButton).boundingBox();
			const under = await screen.getByTestId(ids.groupBlockButton).boundingBox();
			return { beside: beside.y - box.y, height: box.height, under: under.y - (box.y + box.height) };
		};

		const one = await measure(1);
		for (const [lines, rows] of [
			[3, 3],
			[LAYOUT_MAX_ROWS, LAYOUT_MAX_ROWS],
			[LAYOUT_MAX_ROWS + 2, LAYOUT_MAX_ROWS],
			[1, 1],
		] as const) {
			const grown = await measure(lines);
			expect(Math.abs(grown.height - one.height * rows)).toBeLessThanOrEqual(SLACK);
			// Beside the first line, and under the last one.
			expect(Math.abs(grown.beside - one.beside)).toBeLessThanOrEqual(SLACK);
			if (rows > 1) expect(grown.under).toBeGreaterThanOrEqual(0);
		}
	});
});
