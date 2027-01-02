import { describe, expect, test } from "bun:test";
import { checkBiome } from "../commands/doctor";
import type { Lock } from "../lock/schema";
import { copiedFiles, parseBiomeReport, summariseFindings } from "./biome";

const DIRECTORIES = {
	ui: "/repo/packages/ui/src/components/ui",
	lib: "/repo/packages/ui/src/lib",
	hooks: "/repo/packages/ui/src/hooks",
	styles: "/repo/packages/ui/src/styles",
	icons: "/repo/packages/ui/src/lib/icons",
};
const FILE = { ref: "main", hash: `sha256-${"0".repeat(64)}` };
const LOCK: Lock = {
	version: 1,
	items: {
		styles: { files: { "styles/theme.css": FILE, "styles/tokens.css": FILE } },
		marquee: { files: { "ui/marquee/marquee-track.tsx": FILE } },
	},
};

const report = (diagnostics: readonly object[]) => JSON.stringify({ summary: {}, diagnostics, command: "lint" });
const diagnostic = (category: string, path: string, severity: string) => ({
	category,
	severity,
	message: "",
	location: { path },
});

describe("copiedFiles", () => {
	test("reads every copied file off the lock, with the namespace it landed in", () => {
		const files = copiedFiles(LOCK, DIRECTORIES);

		expect(files.get("/repo/packages/ui/src/components/ui/marquee/marquee-track.tsx")).toBe("ui");
		expect(files.size).toBe(3);
	});
});

describe("parseBiomeReport", () => {
	test("keeps the errors, and drops what a run does not fail on", () => {
		const text = report([
			diagnostic("lint/suspicious/noArrayIndexKey", "a.tsx", "error"),
			diagnostic("lint/style/useConst", "a.tsx", "warning"),
		]);

		expect(parseBiomeReport(text)).toEqual([
			{ category: "lint/suspicious/noArrayIndexKey", message: "", path: "a.tsx" },
		]);
	});

	test("reads the shape Biome 2.3 and older print, where the path is an object and the message is markup", () => {
		const text = report([
			{
				category: "parse",
				severity: "error",
				description: "Tailwind-specific syntax is disabled.",
				message: [{ elements: [], content: "Tailwind-specific syntax is disabled." }],
				location: { path: { file: "src/styles/theme.css" } },
			},
		]);

		expect(parseBiomeReport(text)).toEqual([
			{ category: "parse", message: "Tailwind-specific syntax is disabled.", path: "src/styles/theme.css" },
		]);
	});

	test("is null for anything that is not a report, such as a config Biome refuses", () => {
		expect(parseBiomeReport("")).toBeNull();
		expect(parseBiomeReport("configuration ━━━")).toBeNull();
		expect(parseBiomeReport('{"diagnostics":"x"}')).toBeNull();
	});
});

describe("summariseFindings", () => {
	const files = copiedFiles(LOCK, DIRECTORIES);

	test("names the parser option and, per rule, the narrowest place to turn it off", () => {
		const findings = [
			{
				category: "parse",
				message: "Tailwind-specific syntax is disabled.",
				path: "packages/ui/src/styles/tokens.css",
			},
			{
				category: "lint/suspicious/noDuplicateCustomProperties",
				message: "",
				path: "packages/ui/src/styles/theme.css",
			},
			{
				category: "lint/suspicious/noArrayIndexKey",
				message: "",
				path: "packages/ui/src/components/ui/marquee/marquee-track.tsx",
			},
		];

		expect(summariseFindings(findings, files, DIRECTORIES, "/repo")).toEqual({
			tailwindDirectives: true,
			otherErrors: 0,
			rules: [
				{ rule: "suspicious/noArrayIndexKey", includes: ["packages/ui/src/components/ui/**"] },
				{ rule: "suspicious/noDuplicateCustomProperties", includes: ["packages/ui/src/styles/theme.css"] },
			],
		});
	});

	test("counts an error it has no setting for, so the copies are not called clean", () => {
		const findings = [{ category: "parse", message: "Unexpected token", path: "packages/ui/src/styles/theme.css" }];
		const settings = summariseFindings(findings, files, DIRECTORIES, "/repo");

		expect(settings).toEqual({ tailwindDirectives: false, rules: [], otherErrors: 1 });
		expect(checkBiome({ kind: "read", ...settings }).status).toBe("warn");
	});

	test("ignores the project's own files", () => {
		const findings = [
			{ category: "lint/suspicious/noArrayIndexKey", message: "", path: "packages/ui/src/components/ui/mine.tsx" },
		];

		expect(summariseFindings(findings, files, DIRECTORIES, "/repo")).toEqual({
			tailwindDirectives: false,
			rules: [],
			otherErrors: 0,
		});
	});
});
