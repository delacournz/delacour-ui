import type { A11yAnnouncement, App, Device, Screen } from "@delacour/warden-e2e";
import { expect } from "@delacour/warden-e2e";
import { type AnnounceCase, announceCaseUrl } from "../../../src/lib/announce-fixture";

/** What `announcedTimes` matches: a substring, or a pattern. */
export type AnnouncedText = string | RegExp;

function matches(text: string, expected: AnnouncedText): boolean {
	return typeof expected === "string" ? text.includes(expected) : expected.test(text);
}

/**
 * A cursor for "everything from now on": pass it as `since` to read only what the next action
 * caused. Take it just before the trigger, never at the top of a test — the launch and the deep
 * link are allowed to say things of their own.
 */
export async function announceCursor(device: Device): Promise<number> {
	return (await device.announcements()).cursor;
}

/**
 * Every announcement and live-region change since `since` whose text matches, after waiting
 * `windowMs` for the announcer to flush.
 *
 * Both kinds are returned together, so `length === 1` means "spoken once on this platform" — an
 * Android component that both announced and changed a live region is two entries, which is the
 * double speech the suite exists to catch. The wait is deliberate, not a settle: a throttled
 * message is spoken up to one window (500 ms) after the action, so counting too early undercounts.
 *
 * Throws when the Android ring overwrote events since `since`: a count over a gap means nothing.
 * The prototype of warden's `toHaveAnnouncedTimes` (WDN-A11Y-02 P2).
 */
export async function announcedTimes(
	device: Device,
	text: AnnouncedText,
	opts: { since: number; windowMs: number }
): Promise<A11yAnnouncement[]> {
	await Bun.sleep(opts.windowMs);
	const read = await device.announcements({ since: opts.since });
	if (read.lost) {
		throw new Error(`announcement ring overflowed since cursor ${opts.since}; the count would be wrong`);
	}
	return read.announcements.filter((event) => matches(event.text, text));
}

/** `announcedTimes` as plain `{ kind, text }` pairs, for an assertion whose failure prints them. */
export function spoken(events: readonly A11yAnnouncement[]): { kind: A11yAnnouncement["kind"]; text: string }[] {
	return events.map(({ kind, text }) => ({ kind, text }));
}

/**
 * Opens the fixture route on one case, from a fresh launch, and waits for that case's ready
 * marker — so an unknown route (a release build opens home for one) or a stale case fails here,
 * by name, rather than as a missing trigger three steps later.
 */
export async function openCase(app: Pick<App, "open">, screen: Screen, id: AnnounceCase): Promise<void> {
	const ready = screen.getByTestId(`announce-ready:${id}`);
	await app.open({ url: announceCaseUrl(id), wait: { until: ready, timeout: 30_000 } });
	await expect(ready).toBeVisible();
}

/**
 * Taps a fixture trigger once and proves it ran: its `fired:<n>` counter reads `fired:1`. A count
 * of announcements means something only once the tap is known to have landed exactly once.
 */
export async function fireOnce(screen: Screen, id: string): Promise<void> {
	const fired = screen.getByTestId(`${id}-fired`);
	await screen.getByTestId(id).tap({ until: async () => (await fired.read()).text === "fired:1" });
	await expect(fired).toHaveText("fired:1");
}
