import type { ConfigPaths } from "../config/schema";
import { type ExportsMap, type ExportTarget, mergeExports, type PackageExports } from "./exports-map";
import { peerRange } from "./package-manager";

/**
 * The `package.json` and `tsconfig.json` for a shared components package.
 *
 * `init` used to `mkdir` the package directory, drop the config in it and stop —
 * leaving a directory the package manager did not know about and the app had no
 * name to import by. This writes the parts that make it a real workspace
 * package.
 *
 * Everything here is a **merge**, never a clobber. The package may be one the
 * user already had, and the CLI owns the entries it wrote in `exports` and
 * `peerDependencies`, and — only when creating the file — `name`.
 */

export type PackageJson = {
	name?: string;
	version?: string;
	private?: boolean;
	type?: string;
	main?: string;
	types?: string;
	exports?: PackageExports;
	dependencies?: Record<string, string>;
	peerDependencies?: Record<string, string>;
	[key: string]: unknown;
};

export type EntryField = "main" | "types";

export type ResolveEntry = (path: string, field: EntryField) => string | null;

export type ScaffoldInput = {
	/** The name to use when creating the file. Ignored if one is already set. */
	name: string;
	exports: ExportsMap;
	/** Where the components live, which is how an entry the CLI wrote is told from the package's own. */
	paths: ConfigPaths;
	/** Packages the components import, recorded as peers. */
	peers: readonly string[];
	/** The file a `main` or `types` path means, from the package root, or `null`. Absent, the path is taken as written. */
	resolveEntry?: ResolveEntry;
};

/** A manifest whose `exports` is a subpath map, whatever form it was in before. */
export type MergedPackageJson = PackageJson & { exports: Record<string, ExportTarget> };

export function mergePackageJson(existing: PackageJson | null, input: ScaffoldInput): MergedPackageJson {
	const base: PackageJson = existing ?? {
		name: input.name,
		version: "0.0.0",
		private: true,
		// Source-only, like `@delacour/react-native-ui`: no `main`, no `types`, no build.
		// Uniwind compiles `className` in the consuming app's Metro pipeline, so a
		// precompiled build would arrive with its classNames already dead.
		type: "module",
	};

	return {
		...base,
		exports: mergeExports(existingExports(base, input.resolveEntry), input.exports, input.paths),
		...(input.peers.length > 0
			? { peerDependencies: mergePeers(base.peerDependencies, input.peers, base.dependencies) }
			: {}),
	};
}

/**
 * What the package exports today.
 *
 * With no `exports` field a package answers to its `main`, and adding the field
 * takes that away — so `main` becomes the `"."` entry it was standing in for.
 * An `exports` target is exact where `main` may leave its extension off, and
 * hides a separate `types`, so both are resolved and carried over.
 */
function existingExports(base: PackageJson, resolveEntry: ResolveEntry = (path) => path): PackageExports | undefined {
	if (base.exports !== undefined || !base.main) return base.exports;

	const main = relativeTarget(resolveEntry(base.main, "main") ?? base.main);
	const types = base.types ? resolveEntry(base.types, "types") : null;
	return { ".": types ? { types: relativeTarget(types), default: main } : main };
}

function relativeTarget(path: string): string {
	return path.startsWith("./") ? path : `./${path}`;
}

/**
 * Peers are added at `*` and never narrowed.
 *
 * The app owns the versions — `expo install` pins them against the SDK — so a
 * range here would be a second opinion able to contradict it. A range the user
 * pinned themselves is left exactly as they wrote it.
 *
 * A package the manifest already depends on is not recorded as a peer too. A
 * dependency is the stronger claim, and the pair is not harmless: bun resolves
 * a peer against the registry even when a dependency on the same name already
 * satisfies it, so a peer on a package that is not published yet — or one
 * installed from a tarball, as `verify:expo` does — turns every later install
 * in the workspace into a 404 naming a command that never asked for it.
 */
function mergePeers(
	existing: Record<string, string> | undefined,
	peers: readonly string[],
	dependencies: Record<string, string> | undefined
): Record<string, string> {
	const merged: Record<string, string> = { ...existing };

	for (const peer of peers) {
		if (dependencies?.[peer] !== undefined) continue;
		merged[peer] ??= peerRange(peer);
	}

	return Object.fromEntries(Object.entries(merged).sort(([a], [b]) => a.localeCompare(b)));
}

export type Tsconfig = {
	compilerOptions: Record<string, unknown>;
	include: string[];
};

/** Checking only — there is no build to configure. */
export function sharedTsconfig(): Tsconfig {
	return {
		compilerOptions: {
			strict: true,
			jsx: "react-jsx",
			module: "preserve",
			moduleResolution: "bundler",
			target: "esnext",
			lib: ["esnext", "dom"],
			skipLibCheck: true,
			noEmit: true,
		},
		include: ["src"],
	};
}
