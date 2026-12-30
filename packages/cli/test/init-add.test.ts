import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { cp, mkdir, mkdtemp, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { x } from "tinyexec";
import { add } from "../src/commands/add";
import { type Check, runBiomeCheck } from "../src/commands/doctor";
import { init } from "../src/commands/init";
import { loadConfig, readConfig } from "../src/config/resolve";
import { CONFIG_VERSION } from "../src/config/schema";
import { contentHash } from "../src/lock/hash";
import { readLock } from "../src/lock/lock";
import { LOCK_FILENAME } from "../src/lock/schema";
import { DEFAULT_REGISTRY_REF } from "../src/registry/source";

/**
 * End to end, against the registry this repository actually builds.
 *
 * No network: the registry is read from `registry/` on disk, which is the same
 * JSON that ships. Nothing is installed either — `--no-install` — because what
 * is being tested is the copying and the wiring, and a real `expo install`
 * would take a minute and need a network.
 *
 * The assertion that matters most is the last one in each block: no
 * `@registry/` placeholder and no `@delacour/react-native-ui` import survives into a
 * consumer's file. Either would be a component that does not resolve.
 */

const FIXTURES = join(import.meta.dirname, "fixtures");
const REGISTRY = join(import.meta.dirname, "../../../registry");

const SHARED = { registry: REGISTRY, install: false, defaults: true, silent: true, yes: true } as const;

const workspaces: string[] = [];

async function scaffold(fixture: string): Promise<string> {
	const directory = await mkdtemp(join(tmpdir(), "delacour-test-"));
	await cp(join(FIXTURES, fixture), directory, { recursive: true });
	workspaces.push(directory);
	return directory;
}

afterAll(async () => {
	await Promise.all(workspaces.map((directory) => rm(directory, { recursive: true, force: true })));
});

describe("add, in a project on an older major of a package the library needs", () => {
	test("plans tailwind-variants again at the library's range, and says why", async () => {
		const root = await scaffold("expo-app");
		const manifest = join(root, "package.json");
		const pkg = JSON.parse(await readFile(manifest, "utf-8"));
		pkg.dependencies = { ...pkg.dependencies, "tailwind-variants": "3.3.1" };
		await writeFile(manifest, JSON.stringify(pkg, null, 2));

		await init([], { ...SHARED, cwd: root });
		const result = await add(["button"], { ...SHARED, cwd: root });

		expect(result.dependencies?.outdated).toEqual([
			{ name: "tailwind-variants", declared: "3.3.1", required: "^4.0.0" },
		]);
		expect(result.dependencies?.missing).toContain("tailwind-variants");
	});
});

describe("add, in a workspace whose catalog holds an older major", () => {
	test("compares the catalog's version rather than reading catalog: as any", async () => {
		const root = await scaffold("expo-monorepo");
		const app = join(root, "apps/mobile");
		await patchJson(join(root, "package.json"), (pkg) => ({
			...pkg,
			workspaces: { packages: ["apps/*", "packages/*"], catalog: { "tailwind-variants": "3.3.1" } },
		}));
		await patchJson(join(app, "package.json"), (pkg) => ({
			...pkg,
			dependencies: { ...(pkg.dependencies as Record<string, string>), "tailwind-variants": "catalog:" },
		}));

		const result = await add(["button"], { ...SHARED, cwd: app });

		expect(result?.dependencies.outdated).toEqual([
			{ name: "tailwind-variants", declared: "3.3.1", required: "^4.0.0", catalog: "catalog:" },
		]);
		expect(result?.dependencies.satisfied).not.toContain("tailwind-variants");
	});
});

/**
 * Everything the CLI copies, under the Biome config a project starts with.
 *
 * The overrides are read out of the docs page rather than repeated here, so the
 * block a reader pastes is the block this proves sufficient.
 */
describe("every component, in a project that lints with Biome", () => {
	const biome = join(REGISTRY, "../node_modules/.bin/biome");
	const page = join(REGISTRY, "../apps/web/content/docs/native/cli/init.mdx");
	const recommended = { linter: { rules: { preset: "recommended" } } };
	// Each pass lints every copied file, which takes seconds on a two-core runner.
	const timeout = 30_000;
	let root: string;

	const configure = (config: string) => writeFile(join(root, "biome.json"), config);
	const check = async (): Promise<Check> => runBiomeCheck(await loadConfig(root));
	const lint = () => x(biome, ["lint", "--diagnostic-level=error", "src"], { nodeOptions: { cwd: root } });
	const documented = async (): Promise<object> => {
		const block = /```json title="biome\.json"\n([\s\S]*?)```/.exec(await readFile(page, "utf-8"))?.[1];
		return JSON.parse(block ?? "null") as object;
	};

	beforeAll(async () => {
		root = await scaffold("expo-app");
		await mkdir(join(root, "node_modules/.bin"), { recursive: true });
		await symlink(biome, join(root, "node_modules/.bin/biome"));
		await init([], { ...SHARED, cwd: root });
		await add([], { ...SHARED, all: true, cwd: root });
	});

	test("doctor has nothing to say when the project has no Biome config", async () => {
		expect((await check()).status).toBe("pass");
	});

	test(
		"a stock config fails on them, and doctor names each setting",
		async () => {
			await configure(JSON.stringify(recommended));
			const { fix, status } = await check();

			expect((await lint()).exitCode).toBe(1);
			expect(status).toBe("warn");
			expect(fix).toContain("css.parser.tailwindDirectives");
			expect(fix).toContain("noDuplicateCustomProperties");
			expect(fix).toContain("noArrayIndexKey");
			expect(fix).not.toContain("noExcessiveCognitiveComplexity");
		},
		timeout
	);

	test(
		"the documented overrides are enough",
		async () => {
			await configure(JSON.stringify({ ...recommended, ...(await documented()) }));

			expect((await lint()).exitCode).toBe(0);
			expect((await check()).status).toBe("pass");
		},
		timeout
	);

	test(
		"a rule the project turned on itself is named too",
		async () => {
			const rules = { preset: "recommended", complexity: { noExcessiveCognitiveComplexity: "error" } };
			await configure(JSON.stringify({ ...(await documented()), linter: { rules } }));
			const { fix, status } = await check();

			expect(status).toBe("warn");
			expect(fix).toContain("complexity/noExcessiveCognitiveComplexity");
			expect(fix).not.toContain("noArrayIndexKey");
		},
		timeout
	);

	test(
		"a config Biome refuses is skipped, not blamed on the components",
		async () => {
			await configure("{ bad");

			expect((await check()).status).toBe("skip");
		},
		timeout
	);
});

describe("init and add, in a plain Expo app", () => {
	let root: string;

	beforeAll(async () => {
		root = await scaffold("expo-app");
		await init([], { ...SHARED, cwd: root });
		await add(["button"], { ...SHARED, cwd: root });
	});

	test("writes a config that records both the paths and the aliases it found", async () => {
		const config = await readConfig(join(root, "native-components.json"));

		expect(config.paths.ui).toBe("src/components/ui");
		expect(config.aliases.ui).toBe("@/components/ui");
		expect(config.app.root).toBe(".");
	});

	test("records the config version, so a later update knows what it has not asked", async () => {
		const config = await readConfig(join(root, "native-components.json"));

		expect(config.version).toBe(CONFIG_VERSION);
	});

	test("copies the component and everything it needs", async () => {
		await expect(exists(root, "src/components/ui/button/button.tsx")).resolves.toBe(true);
		await expect(exists(root, "src/components/ui/icon/icon.tsx")).resolves.toBe(true);
		await expect(exists(root, "src/components/ui/spinner/spinner.tsx")).resolves.toBe(true);
		await expect(exists(root, "src/lib/cn.ts")).resolves.toBe(true);
		await expect(exists(root, "src/styles/tokens.css")).resolves.toBe(true);
	});

	test("copies the root provider in without being asked", async () => {
		await expect(exists(root, "src/components/ui/provider/provider.tsx")).resolves.toBe(true);
		await expect(exists(root, "src/hooks/use-keyboard-state-sync.tsx")).resolves.toBe(true);
	});

	// `expo/types` declares `*.css`; a template with no router ships no
	// `expo-env.d.ts`, and the CSS import init asks for then fails `tsc`.
	test("writes expo-env.d.ts so the CSS import typechecks before the first start", async () => {
		await expect(exists(root, "expo-env.d.ts")).resolves.toBe(true);
		expect(await read(root, "expo-env.d.ts")).toContain('reference types="expo/types"');
	});

	test("does not copy the library's tests", async () => {
		await expect(exists(root, "src/components/ui/button/button.variants.test.ts")).resolves.toBe(false);
	});

	test("rewrites imports to the project's own aliases", async () => {
		const button = await read(root, "src/components/ui/button/button.tsx");

		expect(button).toContain('from "@/components/ui/icon"');
		expect(button).toContain('from "@/components/ui/pressable"');
		expect(button).toContain('from "./button.variants"');
	});

	test("leaves no placeholder and no reference to the source package anywhere", async () => {
		for (const path of await written(root)) {
			const content = await read(root, path);
			expect(`${path}: ${content}`).not.toContain("@registry/");
			expect(`${path}: ${content}`).not.toContain("@delacour/react-native-ui");
		}
	});

	test("wraps Metro with Uniwind, outermost", async () => {
		const metro = await read(root, "metro.config.js");

		expect(metro).toContain('require("uniwind/metro")');
		expect(metro).toMatch(/module\.exports = withUniwindConfig\(config, \{/);
		expect(metro).toContain('cssEntryFile: "./src/styles/global.css"');
	});

	test("points Tailwind at every directory it copied code into", async () => {
		const css = await read(root, "src/styles/global.css");

		expect(css).toContain('@import "./index.css";');
		expect(css).toContain('@source "../components/ui";');
		expect(css).toContain('@source "../lib";');
	});

	test("is safe to run twice", async () => {
		const before = await read(root, "src/styles/global.css");
		await add(["button"], { ...SHARED, cwd: root });

		expect(await read(root, "src/styles/global.css")).toBe(before);
		expect((before.match(/delacour:start/g) ?? []).length).toBe(1);
	});
});

describe("a shared package in a monorepo", () => {
	let root: string;
	let packageRoot: string;

	beforeAll(async () => {
		root = await scaffold("expo-monorepo");
		packageRoot = join(root, "packages/ui");
		await init(["separator"], { ...SHARED, cwd: root, packageName: "@fixture/ui", packagePath: "packages/ui" });
	});

	test("writes the config beside the components, pointing back at the app", async () => {
		const config = await readConfig(join(packageRoot, "native-components.json"));

		expect(config.app.root).toBe("../../apps/mobile");
		expect(config.directories.ui).toBe(join(packageRoot, "src/components/ui"));
	});

	test("copies into the package, not the app", async () => {
		await expect(exists(packageRoot, "src/components/ui/separator/separator.tsx")).resolves.toBe(true);
		await expect(exists(root, "apps/mobile/src/components/ui/separator/separator.tsx")).resolves.toBe(false);
	});

	test("wires the app's Metro config, which is where Metro actually runs", async () => {
		const metro = await read(root, "apps/mobile/metro.config.js");

		expect(metro).toContain("withUniwindConfig");
		expect(metro).toContain('cssEntryFile: "./src/styles/global.css"');
	});

	/**
	 * The failure this whole check exists for: Tailwind's scanner does not follow
	 * symlinks, so a `@source` pointing into `node_modules` would contribute
	 * nothing and the components would render unstyled in a release build.
	 */
	test("scans the package by its real path, not through node_modules", async () => {
		const css = await read(root, "apps/mobile/src/styles/global.css");

		expect(css).toContain("../../../../packages/ui/src/components/ui");
		expect(css).not.toContain("node_modules");
	});

	test("creates a package the app can actually import from", async () => {
		const pkg = JSON.parse(await read(packageRoot, "package.json")) as {
			name: string;
			exports: Record<string, string>;
			dependencies?: Record<string, string>;
			peerDependencies?: Record<string, string>;
		};

		expect(pkg.name).toBe("@fixture/ui");
		expect(pkg.exports["./separator"]).toBe("./src/components/ui/separator/index.ts");
		// A root barrel would make every app resolve every optional peer.
		expect(pkg.exports["."]).toBeUndefined();
		// Native modules are peers, never dependencies: two copies register twice.
		expect(pkg.dependencies).toBeUndefined();
		expect(Object.keys(pkg.peerDependencies ?? {})).toContain("tailwind-variants");
	});

	test("adds itself to the app's dependencies", async () => {
		const app = JSON.parse(await read(root, "apps/mobile/package.json")) as {
			dependencies?: Record<string, string>;
		};

		expect(app.dependencies?.["@fixture/ui"]).toBe("workspace:*");
	});

	test("wires Metro to resolve across the workspace", async () => {
		const metro = await read(root, "apps/mobile/metro.config.js");

		expect(metro).toContain("config.watchFolders = [workspaceRoot];");
		expect(metro).toContain("config.resolver.disableHierarchicalLookup = true;");
		// The Uniwind wrapper has to stay outermost, after the resolver block.
		expect(metro.indexOf("extraNodeModules")).toBeLessThan(metro.indexOf("withUniwindConfig(config"));
	});

	/**
	 * The augmentation is one triple-slash reference, so it is loadable only from
	 * inside the app's own `tsconfig` include — a copy in the package never joins
	 * the app's program, and every `className` becomes a type error.
	 */
	test("gives the app the Uniwind type augmentation, not just the package", async () => {
		await expect(exists(root, "apps/mobile/uniwind-env.d.ts")).resolves.toBe(true);
		expect(await read(root, "apps/mobile/uniwind-env.d.ts")).toContain('reference types="uniwind/types"');
	});

	test("extends the exports map on a second add rather than replacing it", async () => {
		await add(["badge"], { ...SHARED, cwd: packageRoot });

		const pkg = JSON.parse(await read(packageRoot, "package.json")) as { exports: Record<string, string> };

		expect(pkg.exports["./separator"]).toBeDefined();
		expect(pkg.exports["./badge"]).toBe("./src/components/ui/badge/index.ts");
	});

	test("falls back to relative imports when the package has no path aliases", async () => {
		const config = await readConfig(join(packageRoot, "native-components.json"));
		expect(config.aliases).toEqual({});

		const separator = await read(packageRoot, "src/components/ui/separator/separator.tsx");
		expect(separator).toContain('from "../../../lib/tv"');
		expect(separator).not.toContain("@registry/");
	});
});

/**
 * A package that had a theme, a hook and exports of its own before the CLI ran.
 *
 * `init` used to replace the first two without a word and rewrite the third
 * from what it had copied, so every import the apps made of the package broke.
 */
describe("a shared package that already has its own theme, hooks and exports", () => {
	const THEME = ":root {\n\t--brand: red;\n}\n";
	const HOOK = "export const useKeyboardStateSync = () => null;\n";
	const CSS = '@import "tailwindcss";\n@import "uniwind";\n\n.brand {\n\tcolor: red;\n}\n';
	const EXPORTS = {
		".": { types: "./src/index.d.ts", default: "./src/index.ts" },
		"./theme": "./src/styles/theme.css",
		"./provider": "./src/provider.tsx",
		"./cards/*": "./src/cards/*.tsx",
		...Object.fromEntries(Array.from({ length: 40 }, (_, n) => [`./part-${n}`, `./src/parts/part-${n}.tsx`])),
	};
	const OPTIONS = { ...SHARED, packageName: "@acme/ui", packagePath: "packages/ui" } as const;

	async function existingPackage(): Promise<{ root: string; ui: string }> {
		const root = await scaffold("expo-monorepo");
		const ui = join(root, "packages/ui");
		await Bun.write(join(ui, "src/styles/theme.css"), THEME);
		await Bun.write(join(ui, "src/hooks/use-keyboard-state-sync.tsx"), HOOK);
		await Bun.write(join(root, "apps/mobile/global.css"), CSS);
		await Bun.write(
			join(ui, "package.json"),
			`${JSON.stringify({ name: "@acme/ui", version: "1.2.0", private: true, exports: EXPORTS }, null, 2)}\n`
		);
		return { root, ui };
	}

	/** Every file in the project, so "nothing was written" is asserted on all of it. */
	async function snapshot(root: string): Promise<Record<string, string>> {
		const { readdir } = await import("node:fs/promises");
		const entries = await readdir(root, { recursive: true, withFileTypes: true });
		const files = entries.filter((entry) => entry.isFile()).map((entry) => join(entry.parentPath, entry.name));
		return Object.fromEntries(
			await Promise.all(files.map(async (path) => [path, await readFile(path, "utf-8")] as const))
		);
	}

	test("init names the files it would replace, and writes nothing at all", async () => {
		const { root } = await existingPackage();
		const before = await snapshot(root);

		const error = await init([], { ...OPTIONS, cwd: root }).then(
			() => null,
			(reason: Error) => reason
		);

		expect(error?.message).toContain("src/styles/theme.css");
		expect(error?.message).toContain("src/hooks/use-keyboard-state-sync.tsx");
		expect(error?.message).toContain("--overwrite");
		expect(await snapshot(root)).toEqual(before);
	});

	test("add stops the same way when it is the one setting the package up", async () => {
		const { root, ui } = await existingPackage();
		const before = await snapshot(root);

		await expect(add(["button"], { ...SHARED, cwd: ui })).rejects.toThrow("src/styles/theme.css");
		expect(await snapshot(root)).toEqual(before);
	});

	test("--overwrite takes the registry's copies", async () => {
		const { root, ui } = await existingPackage();
		await init([], { ...OPTIONS, cwd: root, overwrite: true });

		expect(await read(ui, "src/styles/theme.css")).toContain("@variant light");
	});

	test("--src puts the copies beside the package's own files, and touches neither", async () => {
		const { root, ui } = await existingPackage();
		await init([], { ...OPTIONS, cwd: root, src: "src/native" });

		expect(await read(ui, "src/styles/theme.css")).toBe(THEME);
		expect(await read(ui, "src/hooks/use-keyboard-state-sync.tsx")).toBe(HOOK);
		await expect(exists(ui, "src/native/styles/theme.css")).resolves.toBe(true);
	});

	test("a package with no exports keeps its main, and is told its deep imports need listing", async () => {
		const { root, ui } = await existingPackage();
		await Bun.write(join(ui, "src/index.ts"), "export {};\n");
		await patchJson(join(ui, "package.json"), ({ exports: _, ...pkg }) => ({ ...pkg, main: "src/index" }));

		const first = await init(["button"], { ...OPTIONS, cwd: root, src: "src/native" });
		const second = await add(["input"], { ...SHARED, cwd: ui });

		expect(JSON.parse(await read(ui, "package.json")).exports["."]).toBe("./src/index.ts");
		expect(first?.closedPackage).toBe(true);
		expect(second?.closedPackage).toBe(false);
	});

	test("a built package's main is its code, never the declaration file beside it", async () => {
		const { root, ui } = await existingPackage();
		await Bun.write(join(ui, "lib/index.js"), "export {};\n");
		await Bun.write(join(ui, "lib/index.d.ts"), "export {};\n");
		const entries = { main: "lib/index", types: "lib/index" };
		await patchJson(join(ui, "package.json"), ({ exports: _, ...pkg }) => ({ ...pkg, ...entries }));

		await init(["button"], { ...OPTIONS, cwd: root, src: "src/native" });

		expect(JSON.parse(await read(ui, "package.json")).exports["."]).toEqual({
			types: "./lib/index.d.ts",
			default: "./lib/index.js",
		});
	});

	test("keeps every export the package had, through init and every add after it", async () => {
		const { root, ui } = await existingPackage();
		await init([], { ...OPTIONS, cwd: root, overwrite: true });
		const result = await add(["badge"], { ...SHARED, cwd: ui });

		const raw = await read(ui, "package.json");
		const pkg = JSON.parse(raw) as { version: string; exports: Record<string, unknown> };
		expect(pkg.exports).toMatchObject(EXPORTS);
		expect(pkg.exports["./badge"]).toBe("./src/components/ui/badge/index.ts");
		expect(pkg.version).toBe("1.2.0");
		// The indent it was written with, so the diff is the lines that were added.
		expect(raw).toContain('\n  "name": "@acme/ui"');
		// The one name both want stays the package's, and the caller is told.
		expect(result?.keptExports).toEqual(["./provider"]);
	});

	test("puts its import above the rules in the app's own entry", async () => {
		const { root } = await existingPackage();
		await init([], { ...OPTIONS, cwd: root, overwrite: true });

		const css = await read(root, "apps/mobile/global.css");
		expect(css.lastIndexOf("@import")).toBeLessThan(css.indexOf(".brand"));
		expect(css.indexOf('@import "uniwind"')).toBeLessThan(css.indexOf("delacour:start"));
	});
});

describe("init --force, in a project already set up", () => {
	test("keeps a theme edited since it was copied, and refreshes what was not", async () => {
		const root = await scaffold("expo-app");
		await init([], { ...SHARED, cwd: root });
		const tokens = await read(root, "src/styles/tokens.css");
		await write(root, "src/styles/theme.css", "/* ours */\n");

		await init([], { ...SHARED, cwd: root, force: true });

		expect(await read(root, "src/styles/theme.css")).toBe("/* ours */\n");
		expect(await read(root, "src/styles/tokens.css")).toBe(tokens);
	});

	test("replaces an edited one under --overwrite", async () => {
		const root = await scaffold("expo-app");
		await init([], { ...SHARED, cwd: root });
		await write(root, "src/styles/theme.css", "/* ours */\n");

		await init([], { ...SHARED, cwd: root, force: true, overwrite: true });

		expect(await read(root, "src/styles/theme.css")).toContain("@variant light");
	});
});

async function patchJson(
	path: string,
	change: (json: Record<string, unknown>) => Record<string, unknown>
): Promise<void> {
	await writeFile(path, JSON.stringify(change(JSON.parse(await readFile(path, "utf-8"))), null, 2));
}

async function read(root: string, path: string): Promise<string> {
	return readFile(join(root, path), "utf-8");
}

async function exists(root: string, path: string): Promise<boolean> {
	return Bun.file(join(root, path)).exists();
}

/** Every file the CLI wrote into the project's source directories. */
async function written(root: string): Promise<string[]> {
	const { readdir } = await import("node:fs/promises");
	const entries = await readdir(join(root, "src"), { recursive: true, withFileTypes: true });

	return entries
		.filter((entry) => entry.isFile())
		.map((entry) => join(entry.parentPath, entry.name).slice(root.length + 1))
		.filter((path) => !path.includes("/app/"));
}

/**
 * `add` in a project that has never been set up.
 *
 * This used to be an error everywhere except an interactive terminal, which
 * meant a script, a CI job and every MCP call hit `MissingConfigError` while a
 * human at a prompt sailed through. One command is the whole promise, so `add`
 * now sets the project up itself — and `--no-init` is how a caller says it
 * would rather be told.
 */
describe("add in an uninitialised app", () => {
	test("sets the project up, then copies what was asked for", async () => {
		const root = await scaffold("expo-app");
		const result = await add(["button"], { ...SHARED, cwd: root });

		await expect(exists(root, "native-components.json")).resolves.toBe(true);
		await expect(exists(root, "src/components/ui/button/button.tsx")).resolves.toBe(true);
		// The two `init` always adds, so a fresh project renders and responds to touch.
		await expect(exists(root, "src/styles/theme.css")).resolves.toBe(true);
		await expect(exists(root, "src/components/ui/provider/provider.tsx")).resolves.toBe(true);

		// The caller has to learn what the components now need from npm; before
		// this returned `null` and an agent copied a component blind.
		expect(result?.items).toContain("button");
		expect(result?.items).toContain("provider");
		expect(result?.installed).toBe(false);
	});

	test("wires Metro and the CSS entry, the same as a bare init would", async () => {
		const root = await scaffold("expo-app");
		await add(["separator"], { ...SHARED, cwd: root });

		expect(await read(root, "metro.config.js")).toContain("withUniwindConfig");
		expect(await read(root, "src/styles/global.css")).toContain("delacour:start");
	});

	test("refuses rather than setting up when --no-init is passed", async () => {
		const root = await scaffold("expo-app");

		await expect(add(["button"], { ...SHARED, cwd: root, init: false })).rejects.toThrow(/native-components\.json/);
		await expect(exists(root, "native-components.json")).resolves.toBe(false);
	});

	test("does not set up again on the next add", async () => {
		const root = await scaffold("expo-app");
		await add(["separator"], { ...SHARED, cwd: root });

		const before = await read(root, "native-components.json");
		const result = await add(["badge"], { ...SHARED, cwd: root });

		expect(await read(root, "native-components.json")).toBe(before);
		expect(result?.items).toContain("badge");
		// `init`'s own two are not re-added, so this was a plain `add`.
		expect(result?.items).not.toContain("provider");
	});
});

/**
 * A project that already has Uniwind, from Expo's `with-router-uniwind`
 * example — the scaffold the Quick start sends people to.
 *
 * Metro is already wrapped there, and it names a CSS entry of the template's
 * own choosing: `src/global.css`, not the `src/styles/global.css` this CLI
 * would have picked. `init` used to write its `@source` block into the path it
 * preferred and leave Metro pointing at the other one, so Tailwind compiled a
 * file with no globs in it and every component rendered unstyled — silently,
 * which is the failure mode this whole library keeps warning about.
 */
describe("an app that already has Uniwind wired", () => {
	let root: string;

	beforeAll(async () => {
		root = await scaffold("uniwind-app");
		await add(["button"], { ...SHARED, cwd: root });
	});

	test("records the CSS entry Metro actually compiles", async () => {
		const config = await readConfig(join(root, "native-components.json"));
		expect(config.app.css).toBe("src/global.css");
	});

	test("adds its block to that file, and creates no second one", async () => {
		expect(await read(root, "src/global.css")).toContain("delacour:start");
		await expect(exists(root, "src/styles/global.css")).resolves.toBe(false);
	});

	test("keeps the template's own imports above the block", async () => {
		const css = await read(root, "src/global.css");

		expect(css).toContain('@import "tailwindcss";');
		expect(css).toContain('@import "uniwind";');
		expect(css.indexOf('@import "tailwindcss"')).toBeLessThan(css.indexOf("delacour:start"));
	});

	test("scans where the components landed", async () => {
		const css = await read(root, "src/global.css");
		expect(css).toContain('@source "./components/ui";');
	});

	test("leaves the wrapped Metro config alone", async () => {
		const metro = await read(root, "metro.config.js");

		expect(metro).toContain('cssEntryFile: "./src/global.css"');
		// One wrapper, not two.
		expect(metro.match(/withUniwindConfig/g)?.length).toBe(2);
	});

	test("records the type shim Metro generates, not one of its own", async () => {
		const config = await readConfig(join(root, "native-components.json"));
		expect(config.app.uniwindTypes).toBe("src/uniwind-types.d.ts");
	});

	test("writes relative imports, since the template has no path aliases", async () => {
		const config = await readConfig(join(root, "native-components.json"));
		expect(config.aliases).toEqual({});

		const separator = await read(root, "src/components/ui/separator/separator.tsx");
		expect(separator).toContain('from "../../../lib/tv"');
		expect(separator).not.toContain("@registry/");
	});
});

/**
 * Uniwind installed, Metro not yet wired, and a Tailwind entry already on disk.
 *
 * Every app that ran `bun add uniwind tailwindcss`, made a `global.css` and
 * stopped is in this state. `init` used to write a *second* entry at its own
 * default path and wire Metro to that, leaving the layout importing the first
 * one — so Tailwind compiled the file with the `@source` globs while the app
 * loaded the file without them, and every component rendered unstyled.
 */
describe("an app with a Tailwind entry but no Metro wrapper", () => {
	let root: string;

	beforeAll(async () => {
		root = await scaffold("uniwind-app");
		// Uniwind installed and `src/global.css` present, but Metro untouched.
		await write(root, "metro.config.js", UNWIRED_METRO);
		await add(["button"], { ...SHARED, cwd: root });
	});

	test("adopts the entry the app already has", async () => {
		const config = await readConfig(join(root, "native-components.json"));
		expect(config.app.css).toBe("src/global.css");
	});

	test("writes no second entry", async () => {
		await expect(exists(root, "src/styles/global.css")).resolves.toBe(false);
	});

	test("wires Metro to that same file", async () => {
		const metro = await read(root, "metro.config.js");

		expect(metro).toContain("withUniwindConfig");
		expect(metro).toContain('cssEntryFile: "./src/global.css"');
	});

	test("leaves the block where the layout's import already points", async () => {
		expect(await read(root, "src/global.css")).toContain("delacour:start");
		expect(await read(root, "src/app/_layout.tsx")).toContain('import "../global.css"');
	});
});

/**
 * The lock is what a later `update` merges from, so what matters is that it
 * names the registry's text for a file and not whatever is on disk — and that a
 * file the user kept is left out of it.
 */
describe("the lock file", () => {
	let root: string;
	const BUTTON = "src/components/ui/button/button.tsx";
	const KEY = "ui/button/button.tsx";

	beforeAll(async () => {
		root = await scaffold("expo-app");
		await init([], { ...SHARED, cwd: root });
		await add(["button"], { ...SHARED, cwd: root });
	});

	test("is written beside the config, with an entry for every file copied", async () => {
		await expect(exists(root, LOCK_FILENAME)).resolves.toBe(true);

		const lock = await readLock(root);
		const entry = lock.items.button?.files[KEY];

		expect(entry).toEqual({ ref: DEFAULT_REGISTRY_REF, hash: contentHash(await read(root, BUTTON)) });
		// The closure and what `init` copied are in it too, not only the item named.
		expect(Object.keys(lock.items)).toEqual(expect.arrayContaining(["button", "icon", "spinner", "styles"]));
	});

	test("records the ref the files were asked for", async () => {
		const other = await scaffold("expo-app");
		await init([], { ...SHARED, cwd: other });
		await add(["button"], { ...SHARED, cwd: other, ref: "abc1234" });

		expect((await readLock(other)).items.button?.files[KEY]?.ref).toBe("abc1234");
	});

	test("does not change when the same component is added again", async () => {
		const before = await read(root, LOCK_FILENAME);
		await add(["button"], { ...SHARED, cwd: root });

		expect(await read(root, LOCK_FILENAME)).toBe(before);
	});

	test("keeps naming the registry's text for a file the user edited and kept", async () => {
		const pristine = (await readLock(root)).items.button?.files[KEY];
		await write(root, BUTTON, `${await read(root, BUTTON)}\n// mine\n`);

		// Declined: `--yes` without `--overwrite` writes nothing over a conflict.
		await add(["button"], { ...SHARED, cwd: root });

		expect(await read(root, BUTTON)).toContain("// mine");
		expect((await readLock(root)).items.button?.files[KEY]).toEqual(pristine);
	});

	test("records the registry's copy once it is taken with --overwrite", async () => {
		await add(["button"], { ...SHARED, cwd: root, overwrite: true });

		const text = await read(root, BUTTON);
		expect(text).not.toContain("// mine");
		expect((await readLock(root)).items.button?.files[KEY]?.hash).toBe(contentHash(text));
	});
});

describe("add --tests", () => {
	let root: string;
	let result: Awaited<ReturnType<typeof add>>;
	const TEST = "src/components/ui/button/button.variants.test.ts";
	const HELPER = "src/styles/theme-tokens.test.ts";

	beforeAll(async () => {
		root = await scaffold("expo-app");
		await init([], { ...SHARED, cwd: root });
		result = await add(["button"], { ...SHARED, cwd: root, tests: true });
	});

	test("copies the component's tests beside it", async () => {
		await expect(exists(root, TEST)).resolves.toBe(true);
	});

	test("copies the tests of everything it pulled in, helpers included", async () => {
		await expect(exists(root, "src/lib/cn.test.ts")).resolves.toBe(true);
		await expect(exists(root, HELPER)).resolves.toBe(true);
	});

	test("rewrites a test's imports like any other file", async () => {
		for (const path of await written(root)) {
			if (!path.includes(".test.")) continue;

			const content = await read(root, path);
			expect(`${path}: ${content}`).not.toContain("@registry/");
			expect(`${path}: ${content}`).not.toContain("@delacour/react-native-ui");
		}
	});

	test("records every test in the lock, under the item it tests", async () => {
		const lock = await readLock(root);

		expect(lock.items.button?.files["ui/button/button.variants.test.ts"]?.hash).toBe(
			contentHash(await read(root, TEST))
		);
		expect(lock.items.styles?.files["styles/theme-tokens.test.ts"]?.hash).toBe(contentHash(await read(root, HELPER)));
	});

	test("asks for the types bun:test needs, as a dev dependency", () => {
		expect(result?.dependencies.wanted).toContain("@types/bun");
	});

	test("adds the test:ui scripts for the runner, with no render script on Bun", async () => {
		const scripts = JSON.parse(await read(root, "package.json")).scripts;

		expect(scripts["test:ui"]).toStartWith("bun test ./src/components/ui ");
		expect(scripts["test:ui:unit"]).toBe(scripts["test:ui"]);
		expect(scripts["test:ui:render"]).toBeUndefined();
		expect(result?.testScripts).toEqual({
			status: "added",
			file: "package.json",
			scripts: ["test:ui", "test:ui:unit"],
		});
	});

	test("a second add leaves the scripts alone", async () => {
		const before = await read(root, "package.json");
		const again = await add(["badge"], { ...SHARED, cwd: root, tests: true });

		expect(again?.testScripts).toEqual({ status: "unchanged", file: "package.json" });
		expect(JSON.parse(await read(root, "package.json")).scripts).toEqual(JSON.parse(before).scripts);
	});
});

describe("add --tests, in a project on another runner", () => {
	const TEST = "src/components/ui/button/button.variants.test.ts";
	const HELPER = "src/styles/theme-tokens.test.ts";

	async function scaffoldOn(manifest: Record<string, unknown>): Promise<string> {
		const root = await scaffold("expo-app");
		const packageJson = JSON.parse(await read(root, "package.json"));
		await write(root, "package.json", JSON.stringify({ ...packageJson, ...manifest }, null, "\t"));
		await init([], { ...SHARED, cwd: root });
		return root;
	}

	test("writes Jest's suites against @jest/globals and __dirname, and asks for them", async () => {
		const root = await scaffoldOn({ scripts: { test: "jest" }, devDependencies: { "jest-expo": "~57.0.0" } });
		const result = await add(["button"], { ...SHARED, cwd: root, tests: true });

		expect(await read(root, TEST)).toContain('from "@jest/globals"');
		expect(await read(root, HELPER)).toContain("join(__dirname, ");
		for (const path of (await written(root)).filter((path) => path.includes(".test."))) {
			const content = await read(root, path);
			expect(`${path}: ${content}`).not.toContain("bun:test");
			expect(`${path}: ${content}`).not.toContain("import.meta");
		}
		expect(result?.dependencies.wanted).toEqual(expect.arrayContaining(["@jest/globals", "@types/node"]));
		expect(result?.dependencies.wanted).not.toContain("@types/bun");
	});

	test("Jest gets all three scripts, and keeps a test:ui the project already had", async () => {
		const root = await scaffoldOn({ scripts: { test: "jest", "test:ui": "jest --mine" } });
		const result = await add(["button"], { ...SHARED, cwd: root, tests: true });
		const scripts = JSON.parse(await read(root, "package.json")).scripts;

		expect(scripts["test:ui"]).toBe("jest --mine");
		expect(scripts["test:ui:unit"]).toContain("--testPathIgnorePatterns");
		expect(scripts["test:ui:render"]).toContain("\\.render\\.test\\.tsx$");
		expect(result?.testScripts).toEqual({
			status: "added",
			file: "package.json",
			scripts: ["test:ui:unit", "test:ui:render"],
		});
	});

	test("Vitest gets vitest run over the component directories", async () => {
		const root = await scaffoldOn({ devDependencies: { vitest: "^3.2.0" } });
		await add(["button"], { ...SHARED, cwd: root, tests: true });

		expect(JSON.parse(await read(root, "package.json")).scripts["test:ui"]).toStartWith(
			"vitest run src/components/ui "
		);
	});

	test("a plain add writes no test scripts", async () => {
		const root = await scaffoldOn({});
		const result = await add(["button"], { ...SHARED, cwd: root });

		expect(result?.testScripts).toBeNull();
		expect(JSON.parse(await read(root, "package.json")).scripts?.["test:ui"]).toBeUndefined();
	});

	test("writes Vitest's suites against vitest, and records what it wrote", async () => {
		const root = await scaffoldOn({ devDependencies: { vitest: "^3.2.0" } });
		const result = await add(["button"], { ...SHARED, cwd: root, tests: true });

		expect(await read(root, TEST)).toContain('from "vitest"');
		expect((await readLock(root)).items.button?.files["ui/button/button.variants.test.ts"]?.hash).toBe(
			contentHash(await read(root, TEST))
		);
		expect(result?.dependencies.wanted).toEqual(expect.arrayContaining(["@types/node", "vitest"]));
		expect(result?.dependencies.wanted).not.toContain("@types/bun");
	});

	test("takes tests.runner in the config over what package.json suggests", async () => {
		const root = await scaffoldOn({ scripts: { test: "jest" } });
		const config = JSON.parse(await read(root, "native-components.json"));
		await write(root, "native-components.json", JSON.stringify({ ...config, tests: { runner: "vitest" } }));

		await add(["button"], { ...SHARED, cwd: root, tests: true });

		expect(await read(root, TEST)).toContain('from "vitest"');
	});

	test("says what Vitest is missing — a config mapping the alias — once the tests are copied", async () => {
		const root = await scaffoldOn({ devDependencies: { vitest: "^3.2.0", "@types/node": "^24.0.0" } });
		const result = await add(["button"], { ...SHARED, cwd: root, tests: true });

		const runner = result?.testSetup.find((check) => check.name === "Test runner");
		expect(runner?.status).toBe("warn");
		expect(runner?.detail).toContain("@/");
		expect(runner?.fix).toContain("vitest.config.ts");
	});

	test("finds nothing to say once Jest is set up the way the docs say", async () => {
		const root = await scaffoldOn({
			scripts: { test: "jest" },
			devDependencies: {
				jest: "^30.0.0",
				"jest-expo": "~57.0.0",
				"@jest/globals": "^30.0.0",
				"@types/node": "^24.0.0",
				"@testing-library/react-native": "^14.1.0",
				"test-renderer": "^1.0.0",
			},
			jest: { preset: "jest-expo" },
		});
		const result = await add(["button"], { ...SHARED, cwd: root, tests: true });

		expect(result?.testSetup.map((check) => [check.name, check.status])).toEqual([
			["Test runner", "pass"],
			["Jest transforms", "pass"],
		]);
	});

	test("checks no runner when no tests were asked for", async () => {
		const root = await scaffoldOn({ devDependencies: { vitest: "^3.2.0" } });
		expect((await add(["button"], { ...SHARED, cwd: root }))?.testSetup).toEqual([]);
	});

	test("leaves the source a plain add copies untouched by the runner", async () => {
		const root = await scaffoldOn({ scripts: { test: "jest" } });
		await add(["button"], { ...SHARED, cwd: root, tests: true });

		const bun = await scaffold("expo-app");
		await init([], { ...SHARED, cwd: bun });
		await add(["button"], { ...SHARED, cwd: bun });

		expect(await read(root, "src/components/ui/button/button.tsx")).toBe(
			await read(bun, "src/components/ui/button/button.tsx")
		);
	});
});

describe("add --tests, render tests", () => {
	const RENDER_TEST = "src/components/ui/button/button.render.test.tsx";
	const KIT = ["src/lib/test/setup.ts", "src/lib/test/render.tsx"];

	async function scaffoldOn(manifest: Record<string, unknown>): Promise<string> {
		const root = await scaffold("expo-app");
		const packageJson = JSON.parse(await read(root, "package.json"));
		await write(root, "package.json", JSON.stringify({ ...packageJson, ...manifest }, null, "\t"));
		await init([], { ...SHARED, cwd: root });
		return root;
	}

	test("a native mock comes only with a component that installs its module, and Jest is told about it", async () => {
		const root = await scaffoldOn({ scripts: { test: "jest" }, jest: { preset: "jest-expo" } });
		await add(["button"], { ...SHARED, cwd: root, tests: true });

		await expect(exists(root, "src/lib/test/mocks/skia.ts")).resolves.toBe(false);
		expect(await read(root, "src/lib/test/setup.ts")).not.toContain("react-native-skia");

		await add(["chart"], { ...SHARED, cwd: root, tests: true });

		expect(await read(root, "src/lib/test/mocks/skia.ts")).toContain('jest.mock("react-native-skia"');
		expect(JSON.parse(await read(root, "package.json")).jest.setupFiles).toContain(
			"<rootDir>/src/lib/test/mocks/skia.ts"
		);
	});

	test("Jest gets them with the test kit, and its config is set up for them", async () => {
		const root = await scaffoldOn({ scripts: { test: "jest" }, jest: { preset: "jest-expo" } });
		const result = await add(["button"], { ...SHARED, cwd: root, tests: true });

		await expect(exists(root, RENDER_TEST)).resolves.toBe(true);
		for (const path of KIT) await expect(exists(root, path)).resolves.toBe(true);
		expect(await read(root, RENDER_TEST)).toContain("/lib/test/render");
		expect(await read(root, RENDER_TEST)).not.toContain("@registry/");
		expect(result?.dependencies.wanted).toEqual(
			expect.arrayContaining(["@testing-library/react-native", "test-renderer", "@jest/globals"])
		);

		const jest = JSON.parse(await read(root, "package.json")).jest;
		// `button` presses through Pulsar, so Pulsar's mock comes with it.
		expect(jest.setupFiles).toEqual(["<rootDir>/src/lib/test/setup.ts", "<rootDir>/src/lib/test/mocks/pulsar.ts"]);
		expect(jest.resolver).toBe("react-native-reanimated/jest/resolver");
		expect(jest.transformIgnorePatterns[0]).toContain("@delacour/.*");
		expect(result?.renderTests?.jestConfig).toEqual({ status: "patched", file: "package.json" });
	});

	test("a second add leaves the Jest config as it was", async () => {
		const root = await scaffoldOn({ scripts: { test: "jest" }, jest: { preset: "jest-expo" } });
		await add(["button"], { ...SHARED, cwd: root, tests: true });
		const after = await read(root, "package.json");

		const again = await add(["switch"], { ...SHARED, cwd: root, tests: true });

		expect(await read(root, "package.json")).toBe(after);
		expect(again?.renderTests?.jestConfig?.status).toBe("unchanged");
	});

	test("a project's own Jest config is patched, not replaced", async () => {
		const root = await scaffoldOn({ scripts: { test: "jest" } });
		await write(root, "jest.config.js", 'module.exports = {\n\tpreset: "jest-expo",\n\ttestEnvironment: "node",\n};\n');

		await add(["button"], { ...SHARED, cwd: root, tests: true });

		const config = await read(root, "jest.config.js");
		expect(config).toContain('testEnvironment: "node"');
		expect(config).toContain("<rootDir>/src/lib/test/setup.ts");
		expect(config).toContain("react-native-reanimated/jest/resolver");
	});

	test.each([
		["bun", {}],
		["vitest", { devDependencies: { vitest: "^3.2.0" } }],
	])("%s gets none of them, no kit, no Jest config — and one notice", async (_runner, manifest) => {
		const root = await scaffoldOn(manifest);
		const result = await add(["button", "switch"], { ...SHARED, cwd: root, tests: true });

		await expect(exists(root, RENDER_TEST)).resolves.toBe(false);
		await expect(exists(root, KIT[0] as string)).resolves.toBe(false);
		expect(result?.dependencies.wanted).not.toContain("@testing-library/react-native");
		expect(JSON.parse(await read(root, "package.json")).jest).toBeUndefined();
		expect(result?.renderTests?.skipped).toContain("Render tests need Jest");
		expect(result?.renderTests?.jestConfig).toBeNull();
	});
});

describe("prefix", () => {
	test("init --prefix saves it and names the provider after it", async () => {
		const root = await scaffold("expo-app");
		await init([], { ...SHARED, cwd: root, prefix: "Acme" });

		expect(JSON.parse(await read(root, "native-components.json")).prefix).toBe("Acme");
		const provider = await read(root, "src/components/ui/provider/provider.tsx");
		expect(provider).toContain("AcmeProvider");
		expect(provider).not.toContain("DelacourProvider");
	});

	test("add --prefix sets up an unconfigured project under that name", async () => {
		const root = await scaffold("expo-app");
		await add(["button"], { ...SHARED, cwd: root, prefix: "Acme" });

		expect(JSON.parse(await read(root, "native-components.json")).prefix).toBe("Acme");
	});

	test("refuses a prefix that is not a PascalCase identifier", async () => {
		const root = await scaffold("expo-app");
		await expect(init([], { ...SHARED, cwd: root, prefix: "acme-ui" })).rejects.toThrow(/PascalCase/);
	});

	test("a project that never answered has no prefix key", async () => {
		const root = await scaffold("expo-app");
		await init([], { ...SHARED, cwd: root });

		expect(JSON.parse(await read(root, "native-components.json")).prefix).toBeUndefined();
	});
});

describe("tests.enabled", () => {
	const TEST = "src/components/ui/button/button.variants.test.ts";

	test("--tests is remembered, so the next add needs no flag", async () => {
		const root = await scaffold("expo-app");
		await init([], { ...SHARED, cwd: root });
		await add(["button"], { ...SHARED, cwd: root, tests: true });
		expect(JSON.parse(await read(root, "native-components.json")).tests.enabled).toBe(true);

		await add(["badge"], { ...SHARED, cwd: root });

		await expect(exists(root, "src/components/ui/badge/badge.variants.test.ts")).resolves.toBe(true);
	});

	test("--no-tests is remembered too", async () => {
		const root = await scaffold("expo-app");
		await init([], { ...SHARED, cwd: root, tests: true });
		expect(JSON.parse(await read(root, "native-components.json")).tests.enabled).toBe(true);

		await add(["button"], { ...SHARED, cwd: root, tests: false });
		expect(JSON.parse(await read(root, "native-components.json")).tests.enabled).toBe(false);
		await expect(exists(root, TEST)).resolves.toBe(false);
	});

	test("init --tests saves the answer and the first add follows it", async () => {
		const root = await scaffold("expo-app");
		await init(["button"], { ...SHARED, cwd: root, tests: true });

		expect(JSON.parse(await read(root, "native-components.json")).tests.enabled).toBe(true);
		await expect(exists(root, TEST)).resolves.toBe(true);
	});

	test("a project that never answered gets no tests and no tests key", async () => {
		const root = await scaffold("expo-app");
		await init(["button"], { ...SHARED, cwd: root });

		expect(JSON.parse(await read(root, "native-components.json")).tests).toBeUndefined();
		await expect(exists(root, TEST)).resolves.toBe(false);
	});
});

const UNWIRED_METRO = `const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);

module.exports = config;
`;

async function write(root: string, path: string, content: string): Promise<void> {
	const { writeFile } = await import("node:fs/promises");
	await writeFile(join(root, path), content, "utf-8");
}
