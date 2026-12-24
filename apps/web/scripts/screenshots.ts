#!/usr/bin/env bun
/**
 * Captures the pull request screenshot set from a running docs site.
 *
 *     bun run start                      # or bun run dev, in another shell
 *     bun run screenshots                # everything, into apps/web/screenshots/
 *     bun run screenshots -- --only 01   # one shot, by id prefix
 *     bun run screenshots -- --url http://localhost:5173
 *
 * The output is **not** committed here. It goes on an `assets/<branch>` branch
 * and is linked from the pull request body — see
 * [pr-screenshots](../../../.agents/skills/pr-screenshots/SKILL.md) for why, and for the rule
 * that a change to the site's visuals recaptures this set in the same push.
 *
 * Two things make a capture reproducible rather than a photograph of one
 * moment:
 *
 * - **Reduced motion is emulated**, which is the site's own accessibility path
 *   and not a hack. `app.css` collapses `.reveal` to `opacity: 1` under
 *   `prefers-reduced-motion: reduce`, so a full-page shot cannot catch a
 *   section mid-entrance and no scripted scroll is needed to trip the
 *   observers.
 * - **Fonts are awaited.** The house faces load as webfonts; screenshotting
 *   before `document.fonts.ready` photographs the fallback stack, and the
 *   difference is invisible until someone compares two runs.
 *
 * The theme is set the way a reader sets it — `localStorage.theme`, the key
 * next-themes reads under Fumadocs' `RootProvider` — and then asserted on
 * `<html>`. A wrong key would otherwise shoot the dark theme twice and label
 * one of them light.
 *
 * The cookie banner is answered ("denied") before every shot so it covers
 * nothing, except the frames that set `consent: "ask"` to photograph it. It
 * only exists on a build with `VITE_GA_ID` or the two `VITE_POSTHOG_*` vars
 * set; on any other build those frames show the page without it.
 */

import { mkdir, rm } from "node:fs/promises";
import { join } from "node:path";
import { chromium, type Page } from "playwright";

/** The pill nav collapses below `lg`; 1440 is wide enough to hold it open. */
const DESKTOP = { width: 1440, height: 878 } as const;

/** A real phone width, and the one the body claims. `deviceScaleFactor` 2 to match. */
const PHONE = { width: 390, height: 844 } as const;

type Theme = "dark" | "light";

type Shot = {
	/** Ordered so the filenames sort into the order the body lays them out in. */
	id: string;
	path: string;
	frame: "desktop" | "phone";
	theme: Theme;
	/** A full-page shot is the whole scroll height, for the `<details>` block. */
	full?: boolean;
	/** Leave the cookie banner unanswered, so it is in the shot. */
	consent?: "ask";
};

const SHOTS: Shot[] = [
	{ id: "01-landing-hero-desktop-dark", path: "/", frame: "desktop", theme: "dark" },
	{ id: "02-landing-full-desktop-dark", path: "/", frame: "desktop", theme: "dark", full: true },
	{ id: "03-docs-button-desktop-dark", path: "/docs/native/components/button", frame: "desktop", theme: "dark" },
	{ id: "04-docs-components-desktop-dark", path: "/docs/native/components", frame: "desktop", theme: "dark" },
	{ id: "05-theme-house-desktop-dark", path: "/theme", frame: "desktop", theme: "dark" },
	{ id: "06-404-desktop-dark", path: "/this-route-does-not-exist", frame: "desktop", theme: "dark" },
	{ id: "07-landing-hero-desktop-light", path: "/", frame: "desktop", theme: "light" },
	{ id: "08-docs-button-desktop-light", path: "/docs/native/components/button", frame: "desktop", theme: "light" },
	{ id: "09-landing-hero-mobile-dark", path: "/", frame: "phone", theme: "dark" },
	{ id: "10-landing-full-mobile-dark", path: "/", frame: "phone", theme: "dark", full: true },
	{ id: "11-docs-button-mobile-dark", path: "/docs/native/components/button", frame: "phone", theme: "dark" },
	{ id: "12-compare-hero-desktop-dark", path: "/compare/heroui", frame: "desktop", theme: "dark" },
	{ id: "13-compare-matrix-desktop-dark", path: "/compare/heroui#matrix", frame: "desktop", theme: "dark" },
	{ id: "14-compare-full-desktop-dark", path: "/compare/heroui", frame: "desktop", theme: "dark", full: true },
	{ id: "15-compare-hero-desktop-light", path: "/compare/heroui", frame: "desktop", theme: "light" },
	{ id: "16-compare-case-desktop-dark", path: "/compare/heroui#case", frame: "desktop", theme: "dark" },
	{ id: "17-compare-full-mobile-dark", path: "/compare/heroui", frame: "phone", theme: "dark", full: true },
	{ id: "18-privacy-hero-desktop-dark", path: "/privacy", frame: "desktop", theme: "dark" },
	{ id: "19-privacy-app-desktop-dark", path: "/privacy#the-app", frame: "desktop", theme: "dark" },
	{ id: "20-privacy-hero-desktop-light", path: "/privacy", frame: "desktop", theme: "light" },
	{ id: "21-privacy-full-mobile-dark", path: "/privacy", frame: "phone", theme: "dark", full: true },
	{ id: "22-consent-desktop-dark", path: "/", frame: "desktop", theme: "dark", consent: "ask" },
	{ id: "23-consent-mobile-dark", path: "/", frame: "phone", theme: "dark", consent: "ask" },
	{ id: "24-privacy-website-desktop-dark", path: "/privacy#the-website", frame: "desktop", theme: "dark" },
	{
		id: "25-install-index-desktop-dark",
		path: "/docs/native/getting-started/installation",
		frame: "desktop",
		theme: "dark",
	},
	{
		id: "26-install-expo-full-desktop-dark",
		path: "/docs/native/getting-started/installation/expo",
		frame: "desktop",
		theme: "dark",
		full: true,
	},
	{
		id: "27-install-rn-full-desktop-dark",
		path: "/docs/native/getting-started/installation/react-native",
		frame: "desktop",
		theme: "dark",
		full: true,
	},
	{
		id: "28-button-install-desktop-dark",
		path: "/docs/native/components/button#installation",
		frame: "desktop",
		theme: "dark",
	},
	{ id: "29-docs-item-desktop-dark", path: "/docs/native/components/item", frame: "desktop", theme: "dark" },
	{ id: "30-docs-item-desktop-light", path: "/docs/native/components/item", frame: "desktop", theme: "light" },
	{ id: "31-docs-item-mobile-dark", path: "/docs/native/components/item", frame: "phone", theme: "dark", full: true },
	{ id: "32-docs-kpi-desktop-dark", path: "/docs/native/components/kpi", frame: "desktop", theme: "dark" },
	{ id: "33-docs-kpi-desktop-light", path: "/docs/native/components/kpi", frame: "desktop", theme: "light" },
	{
		id: "34-docs-kpi-full-mobile-dark",
		path: "/docs/native/components/kpi",
		frame: "phone",
		theme: "dark",
		full: true,
	},
	{
		id: "35-docs-collapsible-desktop-dark",
		path: "/docs/native/components/collapsible",
		frame: "desktop",
		theme: "dark",
	},
	{
		id: "36-docs-collapsible-desktop-light",
		path: "/docs/native/components/collapsible",
		frame: "desktop",
		theme: "light",
	},
	{
		id: "37-docs-collapsible-mobile-dark",
		path: "/docs/native/components/collapsible",
		frame: "phone",
		theme: "dark",
	},
	{ id: "38-docs-skeleton-desktop-dark", path: "/docs/native/components/skeleton", frame: "desktop", theme: "dark" },
	{ id: "39-docs-skeleton-desktop-light", path: "/docs/native/components/skeleton", frame: "desktop", theme: "light" },
	{ id: "40-docs-skeleton-mobile-dark", path: "/docs/native/components/skeleton", frame: "phone", theme: "dark" },
	{ id: "41-docs-chip-desktop-dark", path: "/docs/native/components/chip", frame: "desktop", theme: "dark" },
	{ id: "42-docs-chip-desktop-light", path: "/docs/native/components/chip", frame: "desktop", theme: "light" },
	{ id: "43-docs-chip-mobile-dark", path: "/docs/native/components/chip", frame: "phone", theme: "dark" },
	{
		id: "44-docs-bottom-sheet-desktop-dark",
		path: "/docs/native/components/bottom-sheet",
		frame: "desktop",
		theme: "dark",
	},
	{
		id: "45-docs-bottom-sheet-desktop-light",
		path: "/docs/native/components/bottom-sheet",
		frame: "desktop",
		theme: "light",
	},
	{
		id: "46-docs-bottom-sheet-mobile-dark",
		path: "/docs/native/components/bottom-sheet",
		frame: "phone",
		theme: "dark",
	},
	{ id: "47-sheet-index-desktop-dark", path: "/docs/bottom-sheet", frame: "desktop", theme: "dark" },
	{ id: "48-sheet-steps-desktop-dark", path: "/docs/bottom-sheet/steps", frame: "desktop", theme: "dark" },
	{ id: "49-sheet-detached-desktop-light", path: "/docs/bottom-sheet/detached", frame: "desktop", theme: "light" },
	{ id: "50-sheet-index-mobile-dark", path: "/docs/bottom-sheet", frame: "phone", theme: "dark", full: true },
	{
		id: "51-docs-time-picker-desktop-dark",
		path: "/docs/native/components/time-picker",
		frame: "desktop",
		theme: "dark",
	},
	{
		id: "52-docs-time-picker-desktop-light",
		path: "/docs/native/components/time-picker",
		frame: "desktop",
		theme: "light",
	},
	{
		id: "53-docs-time-picker-mobile-dark",
		path: "/docs/native/components/time-picker",
		frame: "phone",
		theme: "dark",
		full: true,
	},
	{ id: "51-cli-update-desktop-dark", path: "/docs/native/cli/commands#update", frame: "desktop", theme: "dark" },
	{ id: "52-cli-update-desktop-light", path: "/docs/native/cli/commands#update", frame: "desktop", theme: "light" },
	{
		id: "53-cli-lock-file-desktop-dark",
		path: "/docs/native/cli/configuration#the-lock-file",
		frame: "desktop",
		theme: "dark",
	},
	{ id: "54-cli-update-mobile-dark", path: "/docs/native/cli/commands#update", frame: "phone", theme: "dark" },
	{ id: "55-sheet-overview-desktop-dark", path: "/docs/bottom-sheet", frame: "desktop", theme: "dark" },
	{ id: "56-sheet-overview-desktop-light", path: "/docs/bottom-sheet", frame: "desktop", theme: "light" },
	{ id: "57-sheet-overview-mobile-dark", path: "/docs/bottom-sheet", frame: "phone", theme: "dark" },
	{
		id: "58-sheet-footer-band-desktop-dark",
		path: "/docs/bottom-sheet/footer#the-band",
		frame: "desktop",
		theme: "dark",
	},
	{
		id: "59-sheet-footer-padding-desktop-dark",
		path: "/docs/bottom-sheet/footer#padding",
		frame: "desktop",
		theme: "dark",
	},
	{
		id: "60-sheet-keyboard-lift-desktop-dark",
		path: "/docs/bottom-sheet/keyboard#the-lift-exactly",
		frame: "desktop",
		theme: "dark",
	},
	{
		id: "61-sheet-snap-points-desktop-dark",
		path: "/docs/bottom-sheet/snap-points#height-space",
		frame: "desktop",
		theme: "dark",
	},
	{
		id: "62-sheet-detached-desktop-dark",
		path: "/docs/bottom-sheet/detached#geometry",
		frame: "desktop",
		theme: "dark",
	},
	{ id: "63-sheet-footer-mobile-dark", path: "/docs/bottom-sheet/footer#the-band", frame: "phone", theme: "dark" },
	{
		id: "64-sheet-core-vocabulary-desktop-dark",
		path: "/docs/bottom-sheet/core#vocabulary",
		frame: "desktop",
		theme: "dark",
	},
	{
		id: "65-cli-troubleshooting-desktop-dark",
		path: "/docs/native/cli/troubleshooting",
		frame: "desktop",
		theme: "dark",
	},
	{
		id: "66-cli-troubleshooting-desktop-light",
		path: "/docs/native/cli/troubleshooting",
		frame: "desktop",
		theme: "light",
	},
	{ id: "67-cli-mcp-wiring-desktop-dark", path: "/docs/native/cli/mcp#wiring-it-up", frame: "desktop", theme: "dark" },
	{ id: "68-cli-troubleshooting-mobile-dark", path: "/docs/native/cli/troubleshooting", frame: "phone", theme: "dark" },
	{ id: "69-cli-updating-desktop-dark", path: "/docs/native/cli/updating", frame: "desktop", theme: "dark" },
	{
		id: "70-cli-updating-config-desktop-dark",
		path: "/docs/native/cli/updating#updating-native-componentsjson",
		frame: "desktop",
		theme: "dark",
	},
	{ id: "71-cli-updating-desktop-light", path: "/docs/native/cli/updating", frame: "desktop", theme: "light" },
	{ id: "72-cli-updating-mobile-dark", path: "/docs/native/cli/updating", frame: "phone", theme: "dark" },
	{
		id: "73-cli-configuration-version-desktop-dark",
		path: "/docs/native/cli/configuration#version",
		frame: "desktop",
		theme: "dark",
	},
	{ id: "74-compare-hub-desktop-dark", path: "/compare", frame: "desktop", theme: "dark" },
	{
		id: "75-compare-rnr-full-desktop-dark",
		path: "/compare/react-native-reusables",
		frame: "desktop",
		theme: "dark",
		full: true,
	},
	{ id: "76-compare-bna-full-phone-dark", path: "/compare/bna-ui", frame: "phone", theme: "dark", full: true },
	{ id: "77-home-faq-desktop-dark", path: "/#faq", frame: "desktop", theme: "dark" },
	{
		id: "78-docs-screen-keyboard-toolbars-desktop-dark",
		path: "/docs/native/components/screen#keyboard-toolbars",
		frame: "desktop",
		theme: "dark",
	},
	{
		id: "79-theme-contrast-default-desktop-dark",
		path: "/theme?preset=AQAAAAAbAAB9#theme-contrast-heading",
		frame: "desktop",
		theme: "dark",
	},
	{
		id: "80-theme-contrast-zinc-desktop-light",
		path: "/theme?preset=AQACAgIbAAAv#theme-contrast-heading",
		frame: "desktop",
		theme: "light",
	},
	{
		id: "81-theme-contrast-zinc-phone-dark",
		path: "/theme?preset=AQACAgIbAAAv#theme-contrast-heading",
		frame: "phone",
		theme: "dark",
	},
];

const OUT_DIR = join(import.meta.dir, "..", "screenshots");

function readFlag(name: string): string | undefined {
	const index = process.argv.indexOf(`--${name}`);
	return index === -1 ? undefined : process.argv[index + 1];
}

async function settle(page: Page): Promise<void> {
	await page.waitForLoadState("networkidle");
	await page.evaluate(() => document.fonts.ready);
}

async function main(): Promise<void> {
	const url = readFlag("url") ?? "http://localhost:3000";
	const only = readFlag("only");
	const shots = only ? SHOTS.filter((shot) => shot.id.startsWith(only)) : SHOTS;

	if (shots.length === 0) throw new Error(`--only ${only} matched none of ${SHOTS.length} shots`);

	const response = await fetch(url).catch(() => undefined);
	if (!response) throw new Error(`No docs site on ${url} — run \`bun run start\` or \`bun run dev\` first`);

	await rm(OUT_DIR, { recursive: true, force: true });
	await mkdir(OUT_DIR, { recursive: true });

	const browser = await chromium.launch();

	for (const shot of shots) {
		const frame = shot.frame === "desktop" ? DESKTOP : PHONE;
		const context = await browser.newContext({
			viewport: frame,
			deviceScaleFactor: shot.frame === "desktop" ? 1 : 2,
			reducedMotion: "reduce",
			colorScheme: shot.theme,
		});
		await context.addInitScript(`localStorage.setItem("theme", ${JSON.stringify(shot.theme)})`);
		if (shot.consent !== "ask") await context.addInitScript(`localStorage.setItem("consent.analytics", "denied")`);

		const page = await context.newPage();
		await page.goto(new URL(shot.path, url).href, { waitUntil: "domcontentloaded" });
		await settle(page);

		const applied = await page.evaluate(() => document.documentElement.classList.value);
		if (!applied.includes(shot.theme)) {
			throw new Error(`${shot.id}: asked for ${shot.theme}, <html> carries "${applied}"`);
		}

		const file = join(OUT_DIR, `${shot.id}.png`);
		await page.screenshot({ path: file, fullPage: shot.full ?? false });
		await context.close();

		console.log(`${shot.id.padEnd(34)} ${shot.path}`);
	}

	await browser.close();
	console.log(`\n${shots.length} shot${shots.length === 1 ? "" : "s"} → ${OUT_DIR}`);
}

await main();
