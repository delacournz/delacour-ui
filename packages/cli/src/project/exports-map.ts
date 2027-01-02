import type { ConfigPaths } from "../config/schema";
import { NAMESPACES, type Namespace } from "../registry/namespaces";

/**
 * Builds a shared package's `exports` map from the files the CLI wrote.
 *
 * The conventions are `@delacour/react-native-ui`'s, restated — see
 * `packages/react-native-ui/scripts/gen-exports.ts`, which produces the same shape for
 * the library itself. A component is exported once, at its folder's `index.ts`;
 * flat files under `lib`, `hooks` and `icons` are exported individually.
 *
 * Granular on purpose, and **no root `"."` entry**: a barrel would make every
 * consuming app resolve every optional peer, which is the reason the library
 * has none. An app that never imports `./bottom-sheet` never makes Metro
 * resolve `@delacour/react-native-bottom-sheet`.
 *
 * Pure — it takes the file lists rather than reading the disk, so the whole
 * mapping is reachable from `bun test`.
 */

/** Namespace-relative targets, as written: `button/index.ts`, `cn.ts`. */
export type WrittenFiles = Record<Namespace, readonly string[]>;

export type ExportsMap = Record<string, string>;

/** What a `package.json` may put behind an export: a path, `null` to block it, conditions, or fallbacks. */
export type ExportTarget = string | null | readonly ExportTarget[] | { readonly [condition: string]: ExportTarget };

/** The `exports` field as a package may write it: one target, or a map of subpaths. */
export type PackageExports = ExportTarget;

const SOURCE_EXTENSIONS = [".ts", ".tsx"] as const;

export function buildExportsMap(paths: ConfigPaths, written: WrittenFiles): ExportsMap {
	const map: ExportsMap = {};

	// One entry per component folder, at its index.
	for (const target of written.ui) {
		const folder = target.split("/")[0];
		if (!folder || !isIndex(target)) continue;
		map[`./${folder}`] = `./${paths.ui}/${target}`;
	}

	for (const [namespace, prefix] of [
		["lib", "./lib/"],
		["hooks", "./hooks/"],
		["icons", "./icons/"],
	] as const) {
		for (const target of written[namespace]) {
			const id = entryPointId(target);
			if (id === null) continue;
			map[`${prefix}${id}`] = `./${paths[namespace]}/${target}`;
		}
	}

	// The styles barrel is `./styles`; the sheets beside it keep their own name,
	// and `tokens.ts` is reachable as `./styles/tokens` only through the CSS of
	// the same name — so stylesheets win where the two collide.
	for (const target of written.styles) {
		if (!target.endsWith(".css")) continue;
		const id = target.slice(0, -".css".length);
		map[id === "index" ? "./styles" : `./styles/${id}`] = `./${paths.styles}/${target}`;
	}

	return sorted(map);
}

/**
 * The package's own `exports` with the generated entries put into it.
 *
 * Only entries this CLI wrote are its to change, and they are recognisable: the
 * key and the target are exactly what `buildExportsMap` gives for a file in a
 * configured directory. One of those the generated map no longer has is a
 * component someone deleted, and leaves. Everything else stays as it was — a
 * name both want included, since the apps already import what is behind it.
 */
export function mergeExports(
	existing: PackageExports | undefined,
	generated: ExportsMap,
	paths: ConfigPaths
): Record<string, ExportTarget> {
	const theirs = subpathsOf(existing);
	const kept = Object.entries(theirs).filter(
		([key, target]) => generated[key] === target || !isGenerated(key, target, paths)
	);
	const added = Object.entries(sorted(generated)).filter(([key]) => !kept.some(([name]) => name === key));
	const merged = [...kept, ...added];

	// A map that was in order stays in order, so an `add` is a line where it belongs; one that was not is theirs.
	return Object.fromEntries(isSorted(Object.keys(theirs)) ? merged.sort(([a], [b]) => a.localeCompare(b)) : merged);
}

/** `exports` as a subpath map: a lone path, or conditions with no subpath, stand for `"."`. */
function subpathsOf(value: PackageExports | undefined): Record<string, ExportTarget> {
	if (value === undefined) return {};
	if (typeof value !== "object" || value === null || Array.isArray(value)) return { ".": value as ExportTarget };

	const entries = value as Record<string, ExportTarget>;
	const keys = Object.keys(entries);
	return keys.length > 0 && keys.every((key) => !key.startsWith(".")) ? { ".": entries } : entries;
}

function isGenerated(key: string, target: ExportTarget, paths: ConfigPaths): boolean {
	if (typeof target !== "string") return false;

	return NAMESPACES.some((namespace) => {
		const root = `./${paths[namespace]}/`;
		if (!target.startsWith(root)) return false;

		const file = target.slice(root.length);
		// Only `ui` is walked below its top level, so a nested file elsewhere was never exported from here.
		if (namespace !== "ui" && file.includes("/")) return false;

		const nothing: WrittenFiles = { ui: [], lib: [], hooks: [], styles: [], icons: [] };
		return buildExportsMap(paths, { ...nothing, [namespace]: [file] })[key] === target;
	});
}

function isSorted(keys: readonly string[]): boolean {
	return keys.every((key, index) => index === 0 || (keys[index - 1] as string).localeCompare(key) <= 0);
}

function isIndex(target: string): boolean {
	return SOURCE_EXTENSIONS.some((extension) => target.endsWith(`/index${extension}`));
}

/**
 * A flat file's export id, or `null` when it is not an entry point.
 *
 * A `.d.ts` shim types the package rather than exporting from it, and a test
 * reaches at internals a consumer has no reason to import.
 */
function entryPointId(target: string): string | null {
	if (target.endsWith(".d.ts") || /\.test\.tsx?$/.test(target)) return null;

	const extension = SOURCE_EXTENSIONS.find((candidate) => target.endsWith(candidate));
	return extension ? target.slice(0, -extension.length) : null;
}

/** Sorted, so regenerating the map after an `add` produces no spurious diff. */
function sorted(map: ExportsMap): ExportsMap {
	return Object.fromEntries(Object.entries(map).sort(([a], [b]) => a.localeCompare(b)));
}
