import { relative, resolve, sep } from "node:path";
import { x } from "tinyexec";
import type { Lock } from "../lock/schema";
import { isNamespace, type Namespace } from "../registry/namespaces";
import { detectFormatter } from "./formatter";

/**
 * What a project's own Biome says about the files that were copied in.
 *
 * Biome is run rather than its config read. `extends` can put a setting in a
 * package this CLI would have to resolve, and a rule the library does not
 * follow may be one only this project turned on; the binary the project has
 * installed settles both, in a fraction of a second.
 *
 * Only errors on files the lock records count. A finding in the project's own
 * code is not about these components, and a warning fails nothing.
 */

export type BiomeFinding = { category: string; message: string; path: string };

export type BiomeSettings = {
	/** `css.parser.tailwindDirectives` is off, so Biome cannot parse the stylesheets. */
	tailwindDirectives: boolean;
	/** Each rule the copies break, and the globs to turn it off for, from the config's directory. */
	rules: { rule: string; includes: string[] }[];
	/** Errors on the copies that no setting above accounts for. */
	otherErrors: number;
};

export type BiomeResult = { kind: "absent" } | { kind: "unreadable" } | ({ kind: "read" } & BiomeSettings);

const LINT_ARGS = ["lint", "--reporter=json", "--diagnostic-level=error", "--max-diagnostics=none"];
const TIMEOUT_MS = 30_000;

export async function readBiome(
	root: string,
	lock: Lock,
	directories: Record<Namespace, string>
): Promise<BiomeResult> {
	const formatter = await detectFormatter(root);
	const files = copiedFiles(lock, directories);
	if (formatter?.kind !== "biome" || files.size === 0) return { kind: "absent" };

	// Relative: under a symlinked path, Biome does not match an absolute one to the project's `package.json`,
	// and drops the rules its dependencies turn on.
	const namespaces = [...new Set(files.values())];
	const targets = namespaces.map((namespace) => posix(formatter.cwd, directories[namespace]) || ".");
	const stdout = await run(formatter.bin, [...LINT_ARGS, ...targets], formatter.cwd);
	const findings = parseBiomeReport(stdout);
	if (!findings) return { kind: "unreadable" };

	return { kind: "read", ...summariseFindings(findings, files, directories, formatter.cwd) };
}

/** Absolute path → namespace, for every file the lock records. */
export function copiedFiles(lock: Lock, directories: Record<Namespace, string>): Map<string, Namespace> {
	const files = new Map<string, Namespace>();

	for (const item of Object.values(lock.items)) {
		for (const key of Object.keys(item.files)) {
			const slash = key.indexOf("/");
			const namespace = key.slice(0, slash);
			if (isNamespace(namespace)) files.set(resolve(directories[namespace], key.slice(slash + 1)), namespace);
		}
	}

	return files;
}

/**
 * The errors in a `--reporter=json` report, or `null` when it is not one.
 *
 * Biome calls the reporter experimental and prints none at all for a config it
 * refuses, so every field is checked rather than assumed. Up to 2.3 the path was
 * `{ file }` and the plain message sat in `description`; both shapes are read.
 */
export function parseBiomeReport(text: string): BiomeFinding[] | null {
	let report: unknown;
	try {
		report = JSON.parse(text);
	} catch {
		return null;
	}

	if (!isRecord(report) || !Array.isArray(report.diagnostics)) return null;

	return report.diagnostics.flatMap((entry: unknown) => {
		if (!isRecord(entry) || entry.severity !== "error" || !isRecord(entry.location)) return [];
		const { category, description } = entry;
		const message = typeof entry.message === "string" ? entry.message : description;
		const path = isRecord(entry.location.path) ? entry.location.path.file : entry.location.path;
		if (typeof category !== "string" || typeof path !== "string") return [];
		return [{ category, message: typeof message === "string" ? message : "", path }];
	});
}

/**
 * Findings as settings to change.
 *
 * A rule is turned off for the directory it fires in and no wider, and for the
 * file alone in `styles`, which is where the project keeps CSS of its own.
 */
export function summariseFindings(
	findings: readonly BiomeFinding[],
	files: ReadonlyMap<string, Namespace>,
	directories: Record<Namespace, string>,
	cwd: string
): BiomeSettings {
	const rules = new Map<string, Set<string>>();
	let tailwindDirectives = false;
	let otherErrors = 0;

	for (const finding of findings) {
		const path = resolve(cwd, finding.path);
		const namespace = files.get(path);
		if (!namespace) continue;

		if (!finding.category.startsWith("lint/")) {
			if (finding.category === "parse" && finding.message.includes("Tailwind")) tailwindDirectives = true;
			else otherErrors += 1;
			continue;
		}

		const rule = finding.category.slice("lint/".length);
		const glob = namespace === "styles" ? posix(cwd, path) : `${posix(cwd, directories[namespace])}/**`;
		rules.set(rule, (rules.get(rule) ?? new Set()).add(glob));
	}

	return {
		tailwindDirectives,
		otherErrors,
		rules: [...rules]
			.map(([rule, includes]) => ({ rule, includes: [...includes].sort() }))
			.sort((a, b) => a.rule.localeCompare(b.rule)),
	};
}

async function run(bin: string, args: string[], cwd: string): Promise<string> {
	try {
		return (await x(bin, args, { timeout: TIMEOUT_MS, nodeOptions: { cwd } })).stdout;
	} catch {
		return "";
	}
}

function posix(from: string, to: string): string {
	return relative(from, to).split(sep).join("/");
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null;
}
