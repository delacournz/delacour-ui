/**
 * The words and timings of the `a11y` suite's fixture route (`src/app/e2e/announce.tsx`), shared
 * with its spec (`e2e/a11y/announce.e2e.ts`) so the two cannot drift.
 *
 * Every string is unique to its case, so an announcement that matches one cannot have come from
 * another component. Pure, so `bun test` and the spec can import it without React Native.
 */

/** One fixture page per announcement pattern, selected by `?case=`. */
export const ANNOUNCE_CASES = [
	"alert",
	"alert-silent",
	"toast",
	"field-error",
	"handoff",
	"status",
	"burst",
	"stepper",
	"countdown",
	"textarea",
	"progress",
	"slide",
	"splitter",
	"feedback",
	"spinner",
	"screen-loading",
	"screen-error",
] as const;

export type AnnounceCase = (typeof ANNOUNCE_CASES)[number];

export function isAnnounceCase(value: string | undefined): value is AnnounceCase {
	return (ANNOUNCE_CASES as readonly string[]).includes(value ?? "");
}

/** The fixture route's deep link for one case. */
export function announceCaseUrl(id: AnnounceCase): string {
	return `dlc-ui-playground://e2e/announce?case=${id}`;
}

export const FIXTURE = {
	alert: { title: "Fixture alert", description: "Spoken once on mount." },
	alertSilent: { title: "Silent fixture alert", description: "Never spoken." },
	toast: { title: "Fixture toast", description: "Spoken once per platform." },
	fieldError: "Fixture field error, spoken once.",
	handoff: "Fixture handoff to a person.",
	/** `Support.Status`'s reply time: the one pattern here on Android's default live-region channel. */
	statusReplyTime: "Fixture reply time",
	burstSteps: 10,
	burst: (step: number) => `Burst step ${step}`,
	/** Long enough to cross the 10 s milestone, short enough to keep the test under a minute. */
	countdownMs: 12_000,
	/** What a 12 s countdown says, in order: the 10 s milestone, then expiry. */
	countdownSpoken: ["10 seconds left", "Time is up"],
	textareaMax: 20,
	/** Below the warning band, inside it (the last tenth: 2 of 20), and at the limit. */
	textareaLengths: [17, 18, 20],
	progressDone: "Fixture progress done",
	feedbackDraft: "The fixture draft is ready to send.",
	feedbackSent: "Fixture feedback sent",
	feedbackSendMs: 300,
	screenLoadingTitle: "Fixture loading",
	screenError: { title: "Fixture error title", message: "Fixture error message." },
} as const;
