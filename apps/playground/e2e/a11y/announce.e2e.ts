import { describe, expect, test } from "@delacour/warden-e2e";
import { FIXTURE } from "../../src/lib/announce-fixture";
import { announceCursor, announcedTimes, fireOnce, openCase, spoken } from "./helpers/announced";

/**
 * What the library tells a screen reader, pattern by pattern, on the fixture route
 * `src/app/e2e/announce.tsx` (one `?case=` per `describe`).
 *
 * Every count is "since a cursor taken just before the trigger", over both event kinds, so one
 * entry means one utterance on that platform: on Android an announcement **and** a live-region
 * change for the same text would be two, and fail. iOS reads what the app posted through warden's
 * injected library; Android reads warden-uiad's event ring. Neither is what VoiceOver or TalkBack
 * said — the TalkBack row at the end is that, and is opt-in.
 */
test.use({ launch: "none", systemAlerts: "dismiss" });

/** Long enough for the announcer's 500 ms window to close and the event to reach warden. */
const WINDOW_MS = 1500;

/** The announcer's coalescing window (`ANNOUNCE_INTERVAL_MS` in `lib/announce.ts`). */
const ANNOUNCE_INTERVAL_MS = 500;

/** One utterance of `text`, through the announcement API — never a live region beside it. */
function once(text: string): ReturnType<typeof spoken> {
	return [{ kind: "announcement", text: expect.stringContaining(text) }];
}

describe("Alert on mount", () => {
	test("is announced once, title and description", async ({ app, device, screen }) => {
		await openCase(app, screen, "alert");
		const since = await announceCursor(device);
		await fireOnce(screen, "alert-show");

		await expect(device).toHaveAnnounced(FIXTURE.alert.title, { since });
		const events = await announcedTimes(device, FIXTURE.alert.title, { since, windowMs: WINDOW_MS });
		expect(spoken(events)).toEqual(once(`${FIXTURE.alert.title}. ${FIXTURE.alert.description}`));
	});
});

describe("Toast", () => {
	test("is spoken once, as one announcement", async ({ app, device, screen }) => {
		await openCase(app, screen, "toast");
		const since = await announceCursor(device);
		await fireOnce(screen, "toast-show");

		await expect(device).toHaveAnnounced(FIXTURE.toast.title, { since });
		const events = await announcedTimes(device, FIXTURE.toast.title, { since, windowMs: WINDOW_MS });
		expect(spoken(events)).toEqual(once(FIXTURE.toast.title));
	});
});

describe("Field.Error", () => {
	test("is spoken once when it appears", async ({ app, device, screen }) => {
		await openCase(app, screen, "field-error");
		const since = await announceCursor(device);
		await fireOnce(screen, "field-error-show");

		await expect(device).toHaveAnnounced(FIXTURE.fieldError, { since });
		const events = await announcedTimes(device, FIXTURE.fieldError, { since, windowMs: WINDOW_MS });
		expect(spoken(events)).toEqual(once(FIXTURE.fieldError));
	});
});

describe("Support.Handoff", () => {
	test("is spoken once when it mounts", async ({ app, device, screen }) => {
		await openCase(app, screen, "handoff");
		const since = await announceCursor(device);
		await fireOnce(screen, "handoff-show");

		await expect(device).toHaveAnnounced(FIXTURE.handoff, { since });
		const events = await announcedTimes(device, FIXTURE.handoff, { since, windowMs: WINDOW_MS });
		expect(spoken(events)).toEqual(once(FIXTURE.handoff));
	});
});

/**
 * The default channel: a live region on Android, an announcement on iOS.
 *
 * Android's leg cannot count the live region yet. warden-uiad records a live-region change only for
 * `CONTENT_CHANGE_TYPE_TEXT`, and `Support.Status` changes its content description, so the ring
 * stays empty. Until warden reads that change type, Android asserts what it can: the element carries
 * the new text and no announcement doubles it. That it is a polite live region shows in
 * `warden ui snapshot --a11y` (`live=polite`); `device.snapshot()` has no a11y columns to read it from.
 */
describe("Support.Status", () => {
	test("a change of availability is spoken once, by the platform's route", async ({
		app,
		device,
		screen,
		platform,
	}) => {
		await openCase(app, screen, "status");
		const since = await announceCursor(device);
		await fireOnce(screen, "status-away");
		const status = screen.getByTestId("status-shown");
		await expect(status).toHaveAccessibleName(new RegExp(`^Away\\. ${FIXTURE.statusReplyTime}$`));

		if (platform === "ios") {
			await expect(device).toHaveAnnounced(FIXTURE.statusReplyTime, { since });
			const events = await announcedTimes(device, FIXTURE.statusReplyTime, { since, windowMs: WINDOW_MS });
			expect(spoken(events)).toEqual(once(FIXTURE.statusReplyTime));
			return;
		}

		const events = await announcedTimes(device, FIXTURE.statusReplyTime, { since, windowMs: WINDOW_MS });
		expect(events.filter((event) => event.kind === "announcement")).toEqual([]);
		expect(events.length).toBeLessThanOrEqual(1);
	});
});

describe("Announcer coalescing", () => {
	test("a burst inside one window is heard as its first and last message", async ({ app, device, screen }) => {
		await openCase(app, screen, "burst");
		const since = await announceCursor(device);
		await fireOnce(screen, "burst-run");

		const events = await announcedTimes(device, /^Burst step \d+$/, { since, windowMs: WINDOW_MS });
		expect(spoken(events)).toEqual([
			{ kind: "announcement", text: FIXTURE.burst(1) },
			{ kind: "announcement", text: FIXTURE.burst(FIXTURE.burstSteps) },
		]);
	});
});

describe("NumberInput stepper", () => {
	/** About ten steps: the repeat starts after 400 ms and speeds up. */
	const HOLD_MS = 2500;

	test("a hold is coalesced: first value first, final value last, at most one per window", async ({
		app,
		device,
		screen,
	}) => {
		await openCase(app, screen, "stepper");
		const value = screen.getByTestId("stepper-value");
		await expect(value).toHaveText("value:0");
		const since = await announceCursor(device);

		const started = Date.now();
		await screen.getByTestId("stepper-increment").longPress({ durationMs: HOLD_MS });
		const heldMs = Date.now() - started;

		const events = await announcedTimes(device, /^\d+(, maximum)?$/, { since, windowMs: WINDOW_MS });
		const texts = events.map((event) => event.text);
		const final = Number(((await value.text()) ?? "").replace("value:", ""));

		expect(final).toBeGreaterThanOrEqual(5);
		expect(events.every((event) => event.kind === "announcement")).toBe(true);
		expect(texts[0]).toBe("1");
		expect(texts.at(-1)).toBe(String(final));
		expect(events.length).toBeGreaterThanOrEqual(2);
		expect(events.length).toBeLessThanOrEqual(1 + Math.ceil(heldMs / ANNOUNCE_INTERVAL_MS));
		expect(events.length).toBeLessThan(final);
	});
});

describe("Countdown in its last minute", () => {
	test("speaks milestones, not seconds, and says when time is up", async ({ app, device, screen }) => {
		await openCase(app, screen, "countdown");
		const since = await announceCursor(device);
		await fireOnce(screen, "countdown-start");

		await expect(device).toHaveAnnounced("Time is up", { since, timeoutMs: FIXTURE.countdownMs + 5000 });
		const events = await announcedTimes(device, /./, { since, windowMs: WINDOW_MS });
		const gaps = events.slice(1).map((event, i) => event.at - (events[i]?.at ?? event.at));

		expect(events.map((event) => event.text)).toEqual([...FIXTURE.countdownSpoken]);
		expect(gaps.every((gap) => gap >= 9000)).toBe(true);
	});
});

describe("Textarea counter", () => {
	test("is silent below the warning band and speaks once on entering each threshold", async ({
		app,
		device,
		screen,
	}) => {
		await openCase(app, screen, "textarea");
		const field = screen.getByTestId("textarea-field");
		const [below, band, limit] = FIXTURE.textareaLengths;

		let since = await announceCursor(device);
		await screen.getByTestId(`textarea-set-${below}`).tap();
		await expect(field).toHaveValue("x".repeat(below));
		await expect(device).not.toHaveAnnounced(/remaining|limit/, { since, timeoutMs: WINDOW_MS });

		since = await announceCursor(device);
		await screen.getByTestId(`textarea-set-${band}`).tap();
		await expect(field).toHaveValue("x".repeat(band));
		const warning = await announcedTimes(device, /remaining/, { since, windowMs: WINDOW_MS });
		expect(spoken(warning)).toEqual(once(`${limit - band} characters remaining`));

		since = await announceCursor(device);
		await screen.getByTestId(`textarea-set-${limit}`).tap();
		await expect(field).toHaveValue("x".repeat(limit));
		const reached = await announcedTimes(device, /limit reached|remaining/, { since, windowMs: WINDOW_MS });
		expect(spoken(reached)).toEqual(once("Character limit reached"));
	});
});

describe("Results", () => {
	test("ProgressButton completion is announced once", async ({ app, device, screen }) => {
		await openCase(app, screen, "progress");
		const since = await announceCursor(device);
		await fireOnce(screen, "progress-complete");

		await expect(device).toHaveAnnounced(FIXTURE.progressDone, { since });
		const events = await announcedTimes(device, FIXTURE.progressDone, { since, windowMs: WINDOW_MS });
		expect(spoken(events)).toEqual(once(FIXTURE.progressDone));
	});

	test("SlideButton completion is announced once", async ({ app, device, screen }) => {
		await openCase(app, screen, "slide");
		const since = await announceCursor(device);
		await fireOnce(screen, "slide-complete");

		await expect(device).toHaveAnnounced("Confirmed", { since });
		const events = await announcedTimes(device, "Confirmed", { since, windowMs: WINDOW_MS });
		expect(spoken(events)).toEqual(once("Confirmed"));
	});

	/** The open dialog hides the page from assistive technology, so the dialog's Send is the proof the tap landed. */
	test("Feedback send announces its result once", async ({ app, device, screen }) => {
		await openCase(app, screen, "feedback");
		const send = screen.getByTestId("feedback-send");
		await screen.getByTestId("feedback-open").tap({ until: send });
		await expect(send).toBeEnabled();
		const since = await announceCursor(device);
		await send.tap();

		await expect(device).toHaveAnnounced(FIXTURE.feedbackSent, { since });
		const events = await announcedTimes(device, FIXTURE.feedbackSent, { since, windowMs: WINDOW_MS });
		expect(spoken(events)).toEqual(once(FIXTURE.feedbackSent));
	});
});

describe("Splitter", () => {
	test("a double tap on the handle resets the sizes and says so once", async ({ app, device, screen }) => {
		await openCase(app, screen, "splitter");
		const box = await screen.getByTestId("splitter-handle").boundingBox();
		if (!box) throw new Error("splitter handle has no frame");
		const centre = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
		const since = await announceCursor(device);

		await screen.tapAt(centre);
		await screen.tapAt(centre);

		await expect(device).toHaveAnnounced("Sizes reset", { since });
		const events = await announcedTimes(device, "Sizes reset", { since, windowMs: WINDOW_MS });
		expect(spoken(events)).toEqual(once("Sizes reset"));
	});
});

/**
 * The spinner's name. Android reports it as "Loading, busy": React Native folds the busy state into
 * the content description, and TalkBack reads it that way too.
 */
const LOADING_NAME = /^Loading(, busy)?$/;

/**
 * Android's heading role is not checked: warden's uiautomator dump (`Uia.java`) has no read of
 * `AccessibilityNodeInfo.isHeading`, so a React Native `header` reads as a `group` there.
 */
describe("Loading and error", () => {
	test("Spinner is named Loading", async ({ app, screen }) => {
		await openCase(app, screen, "spinner");
		await expect(screen.getByTestId("fixture-spinner")).toHaveAccessibleName(LOADING_NAME);
	});

	test("Screen.Loading is named Loading and announced once", async ({ app, device, screen }) => {
		await openCase(app, screen, "screen-loading");
		const since = await announceCursor(device);
		await screen.getByTestId("screen-loading-show").tap();

		await expect(screen.getByLabel(LOADING_NAME)).toBeVisible();
		await expect(device).toHaveAnnounced("Loading", { since });
		const events = await announcedTimes(device, /^Loading$/, { since, windowMs: WINDOW_MS });
		expect(spoken(events)).toEqual(once("Loading"));
	});

	test("Screen.Error has a heading and is announced once", async ({ app, device, screen, platform }) => {
		await openCase(app, screen, "screen-error");
		const since = await announceCursor(device);
		await screen.getByTestId("screen-error-show").tap();

		const title = screen.getByLabel(FIXTURE.screenError.title);
		await expect(title).toBeVisible();
		if (platform === "ios") await expect(title).toHaveRole("heading");
		const events = await announcedTimes(device, FIXTURE.screenError.title, { since, windowMs: WINDOW_MS });
		expect(spoken(events)).toEqual(once(FIXTURE.screenError.title));
	});
});

describe("Opt-out", () => {
	test("announce={false} mounts the Alert and says nothing", async ({ app, device, screen }) => {
		await openCase(app, screen, "alert-silent");
		const since = await announceCursor(device);
		await fireOnce(screen, "alert-show");

		await expect(screen.getByText(FIXTURE.alertSilent.title)).toBeVisible();
		await expect(device).not.toHaveAnnounced(FIXTURE.alertSilent.title, { since, timeoutMs: WINDOW_MS });
	});
});

/**
 * Ground truth: what TalkBack itself said, on a real TalkBack (Android emulator only).
 *
 * Opt-in with `A11Y_TALKBACK=1`. `screenReader.spoken()` is built from focus moves
 * (`source: "simulated"`) unless TalkBack's verbose log is on, and then it never holds an
 * announcement — so without that log this row could only pass vacuously. It fails by name instead
 * when every line is simulated. Until warden reads TalkBack's speech, it is part of the manual pass.
 */
describe("TalkBack ground truth", () => {
	test.skipIf(process.env.A11Y_TALKBACK !== "1")(
		"a Toast is spoken once by TalkBack",
		{ platforms: ["android"], timeout: 240_000 },
		async ({ app, device, screen }) => {
			await device.a11y({ screenReader: true });
			try {
				await openCase(app, screen, "toast");
				const { cursor } = await device.screenReader.spoken();
				await fireOnce(screen, "toast-show");
				await Bun.sleep(4000);

				const { lines } = await device.screenReader.spoken({ since: cursor });
				if (lines.every((line) => line.source === "simulated")) {
					throw new Error(
						"every spoken() line is simulated: turn TalkBack's verbose log on, or check this row by hand"
					);
				}
				expect(lines.filter((line) => line.text.includes(FIXTURE.toast.title))).toHaveLength(1);
			} finally {
				await device.a11y(null);
			}
		}
	);
});
