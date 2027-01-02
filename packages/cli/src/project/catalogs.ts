import { readFile } from "node:fs/promises";
import { join } from "node:path";

/**
 * The versions a workspace names once and its packages reference as `catalog:`.
 *
 * `"tailwind-variants": "catalog:"` says nothing about a version, so comparing
 * it with the range a component needs takes the workspace root's own list. Bun
 * keeps that in the root `package.json`, pnpm in `pnpm-workspace.yaml` and Yarn
 * in `.yarnrc.yml`; the shape is the same in all three.
 */
export type Catalogs = {
	/** What a bare `catalog:` resolves against. */
	default: Record<string, string>;
	/** What `catalog:<name>` resolves against. */
	named: Record<string, Record<string, string>>;
};

export const NO_CATALOGS: Catalogs = { default: {}, named: {} };

const YAML_FILES = ["pnpm-workspace.yaml", ".yarnrc.yml"] as const;

/** Every catalog the workspace at `root` declares; none outside a workspace. */
export async function readCatalogs(root: string | null): Promise<Catalogs> {
	if (root === null) return NO_CATALOGS;

	const [manifest, ...yaml] = await Promise.all(["package.json", ...YAML_FILES].map((name) => read(join(root, name))));
	return catalogsOf(
		parseManifest(manifest ?? null),
		yaml.filter((text): text is string => text !== null)
	);
}

/** The catalogs in a root manifest and the YAML files beside it. */
export function catalogsOf(manifest: unknown, yaml: readonly string[]): Catalogs {
	const root = isRecord(manifest) ? manifest : {};
	// An array of globs is the usual `workspaces`; only the object form carries catalogs.
	const workspaces = isRecord(root.workspaces) ? root.workspaces : {};

	return merge([
		{ default: versions(root.catalog), named: groups(root.catalogs) },
		{ default: versions(workspaces.catalog), named: groups(workspaces.catalogs) },
		...yaml.map(parseYamlCatalogs),
	]);
}

/** The version `catalog:` or `catalog:<name>` stands for, or `null` when it names none this can find. */
export function resolveCatalogSpec(name: string, spec: string, catalogs: Catalogs): string | null {
	const catalog = /^catalog:(.*)$/.exec(spec.trim())?.[1]?.trim();
	if (catalog === undefined) return null;
	if (catalog === "" || catalog === "default") {
		return catalogs.default[name] ?? catalogs.named.default?.[name] ?? null;
	}
	return catalogs.named[catalog]?.[name] ?? null;
}

const ENTRY = /^( *)(?:"([^"]+)"|'([^']+)'|([^\s"'#:][^:]*?)) *:(?: +(.*))?$/;

/**
 * Reads the `catalog:` and `catalogs:` blocks out of a workspace YAML file.
 *
 * Two levels of `name: version` and nothing else, which is all either file puts
 * there, so this is a line reader rather than a YAML parser in the bundle. A
 * form it does not know — a flow mapping, an anchor — yields no entry, and the
 * package is then left alone as any unreadable spec is.
 */
export function parseYamlCatalogs(text: string): Catalogs {
	const catalogs: Catalogs = { default: {}, named: {} };
	let section: string | null = null;
	let group: { name: string; indent: number } | null = null;

	for (const line of text.split(/\r?\n/)) {
		const match = ENTRY.exec(line.trimEnd());
		if (!match) continue;

		const indent = match[1]?.length ?? 0;
		const key = (match[2] ?? match[3] ?? match[4]) as string;
		const value = scalar(match[5] ?? "");

		if (indent === 0) {
			section = key;
			group = null;
		} else if (section === "catalog" && value) {
			catalogs.default[key] = value;
		} else if (section === "catalogs") {
			if (group === null || indent <= group.indent) {
				group = { name: key, indent };
				catalogs.named[key] = {};
			} else if (value) {
				(catalogs.named[group.name] as Record<string, string>)[key] = value;
			}
		}
	}

	return catalogs;
}

/** A plain or quoted scalar, with any trailing comment dropped. */
function scalar(text: string): string {
	const quoted = /^(["'])(.*?)\1/.exec(text);
	return quoted ? (quoted[2] as string) : text.replace(/(?:^|\s+)#.*$/, "").trim();
}

function merge(all: readonly Catalogs[]): Catalogs {
	return {
		default: Object.assign({}, ...all.map((catalogs) => catalogs.default)),
		named: Object.assign({}, ...all.map((catalogs) => catalogs.named)),
	};
}

function versions(value: unknown): Record<string, string> {
	if (!isRecord(value)) return {};
	return Object.fromEntries(
		Object.entries(value).filter((entry): entry is [string, string] => typeof entry[1] === "string")
	);
}

function groups(value: unknown): Record<string, Record<string, string>> {
	if (!isRecord(value)) return {};
	return Object.fromEntries(Object.entries(value).map(([name, entries]) => [name, versions(entries)]));
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseManifest(text: string | null): unknown {
	if (text === null) return null;
	try {
		return JSON.parse(text);
	} catch {
		return null;
	}
}

async function read(path: string): Promise<string | null> {
	try {
		return await readFile(path, "utf-8");
	} catch {
		return null;
	}
}
