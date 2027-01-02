import type { WardenConfig, WardenE2eSpec } from "@delacour/warden/config";

/** The playground's bundle id, on both platforms. */
const BUNDLE_ID = "nz.co.delacour.ui.playground";

/**
 * Switches off everything expo-dev-menu would otherwise draw over a capture:
 * the menu opening itself at launch, the first-run onboarding sheet, and the
 * floating "Tools" button — a round gear over the top-right of every screen,
 * `/preview` included, which a `device` frame keeps and publishes.
 */
const DEV_MENU_OFF = [
	"-EXDevMenuShowsAtLaunch",
	"NO",
	"-EXDevMenuIsOnboardingFinished",
	"YES",
	"-EXDevMenuShowFloatingActionButton",
	"NO",
];

/**
 * The preview capture: a component spec walks every captured demo through the
 * chrome-free preview route in both themes, so one test is minutes, not
 * seconds, and a flow that typed relaunches the app on the way.
 */
const PREVIEWS_SPEC = {
	actionTimeout: "30s",
	assertionTimeout: "8s",
	bundleId: BUNDLE_ID,
	timeout: "15m",
} satisfies WardenE2eSpec;

/** The interaction suite: one deep link and a few touches per test. */
const INTERACTIONS_SPEC = {
	actionTimeout: "30s",
	assertionTimeout: "8s",
	bundleId: BUNDLE_ID,
	timeout: "3m",
} satisfies WardenE2eSpec;

/** The components suite: a deep link and a few touches per test. */
const COMPONENTS_SPEC = {
	actionTimeout: "30s",
	assertionTimeout: "8s",
	bundleId: BUNDLE_ID,
	timeout: "2m",
} satisfies WardenE2eSpec;

/**
 * Every overlay over every native modal presentation, on either platform:
 * `warden e2e overlays --platform ios` or `--platform android`. By hand and
 * before a release of anything under `overlay/`; CI has no simulator.
 */
const OVERLAYS_SUITE = {
	app: { kind: "dev" },
	isolate: "device",
	metro: { launchArgs: DEV_MENU_OFF, prewarm: true, readyTimeout: "5m" },
	project: "playground",
	shutdown: "idle",
	spec: { bundleId: BUNDLE_ID },
	specsDir: "e2e/overlays",
	unmapped: "run",
	unmatched: "skip",
} as const;

/**
 * warden for the playground: the dev client `warden dev ios` installs, and the
 * `previews` suite `bun run previews` drives — one spec per component under
 * `e2e/previews/`, on the dev client against a Metro warden starts for the
 * run, N leased simulators sharing it (`--count N`).
 *
 * The `interactions` suite holds what only a device can answer about a touch —
 * which view takes it, on each platform's own hit testing. Its specs open a demo
 * on `/preview` in the repacked `simulator` build, with no Metro. A repack does
 * not notice an edit under `packages/`, so run `warden repack <platform> --force`
 * first: `warden e2e interactions --all --platform ios|android`. Signoff does not run it.
 *
 * The `previews` suite selects by `--specs <components>`, never by the git diff: which
 * demos need recapturing is a question of source hashes that
 * `scripts/capture-previews.ts` answers before it calls `warden e2e`.
 *
 * The `components` suite checks what only a layout engine and a finger can: frames and drags, against the
 * fixture route `src/app/e2e/layout.tsx`, on both platforms (`--platform android` for the second). It runs
 * on the default `simulator` kind — a Release build with this worktree's JS repacked in, and no Metro.
 * Signoff does not run it.
 */
export default {
	projects: [
		{
			name: "playground",
			bundleId: { android: BUNDLE_ID, ios: BUNDLE_ID },
			build: {
				ios: "bun run ensure-prebuild && bunx expo run:ios --no-install --no-bundler",
				android: "bun run ensure-prebuild && bunx expo run:android --no-install --no-bundler",
			},
			fingerprint: { include: "native" },
		},
	],
	e2e: {
		previews: {
			project: "playground",
			specsDir: "e2e/previews",
			platform: "ios",
			profile: "iphone-17-pro",
			// The dev client, pinned: warden's e2e now defaults to the repacked `simulator`
			// kind, which starts no Metro, so the specs' cold-start wait for the home
			// screen's navbar timed out on the springboard for every demo.
			app: { kind: "dev" },
			metro: { launchArgs: DEV_MENU_OFF, prewarm: true, readyTimeout: "5m" },
			isolate: "device",
			shutdown: "idle",
			// Per flow; a component spec with six animated demos runs for several minutes.
			jobTimeoutMs: 30 * 60_000,
			spec: PREVIEWS_SPEC,
			// Selection is always explicit (`--specs`), so nothing here maps changes to specs.
			unmatched: "skip",
			unmapped: "run",
		},
		interactions: {
			project: "playground",
			specsDir: "e2e/interactions",
			app: { kind: "simulator" },
			spec: INTERACTIONS_SPEC,
			unmatched: "skip",
			unmapped: "run",
		},
		overlays: OVERLAYS_SUITE,
		components: {
			project: "playground",
			specsDir: "e2e/components",
			app: { kind: "simulator" },
			shutdown: "idle",
			jobTimeoutMs: 20 * 60_000,
			spec: COMPONENTS_SPEC,
			unmatched: "skip",
			unmapped: "run",
		},
	},
} satisfies WardenConfig;
