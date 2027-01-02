import { existsSync } from "node:fs";
import { readdir, readFile } from "node:fs/promises";
import { basename, dirname, join, relative, resolve, sep } from "node:path";
import * as clack from "@clack/prompts";
import { detectThemeShape } from "@delacour/design-system/convert";
import { x } from "tinyexec";
import { loadConfig, type ResolvedConfig } from "../config/resolve";
import { CONFIG_FILENAME, CONFIG_VERSION } from "../config/schema";
import { lockPath, readLock } from "../lock/lock";
import { LOCK_FILENAME } from "../lock/schema";
import { type BiomeResult, readBiome } from "../project/biome";
import { isCovered, parseSources } from "../project/css";
import { detectProject, majorOf, type ProjectInfo } from "../project/detect";
import { compilesMjs, MJS_TRANSFORM_PATTERN, MJS_TRANSFORMER } from "../project/jest-config";
import { expoCommand } from "../project/package-manager";
import { findRootLayout } from "../project/root-layout";
import { checkTestRunner, readTestSetup, type TestSetup } from "../project/test-setup";
import { UNIWIND_ENV_FILENAME, UNIWIND_ENV_REFERENCE } from "../project/uniwind-env";
import { NAMESPACES } from "../registry/namespaces";
import { providerName } from "../registry/prefix";
import type { TestRunner } from "../registry/test-runner";
import { createOutput, type Output, style } from "../ui/output";

/**
 * Checks the wiring that decides whether copied components actually work.
 *
 * shadcn has no equivalent because the web has no equivalent failure modes.
 * Every check here is a way an Expo app can be misconfigured such that nothing
 * errors and nothing works: a `@source` that misses the components and strips
 * their classes from a release build, a Metro wrapper applied in the wrong
 * order, path aliases Metro was never told to resolve, a native module in
 * `package.json` that is not in the binary yet.
 *
 * Each check reports what to do about it. None of them mutate anything.
 */

export type DoctorOptions = {
	cwd: string;
	silent?: boolean;
	json?: boolean;
	/** Skip the checks that shell out to the Expo CLI. */
	fast?: boolean;
};

export type CheckStatus = "pass" | "warn" | "fail" | "skip";

export type Check = {
	name: string;
	status: CheckStatus;
	detail: string;
	fix?: string;
};

export async function doctor(options: DoctorOptions): Promise<number> {
	const output = createOutput(options);
	const checks = await runChecks(options);

	if (options.json) {
		process.stdout.write(`${JSON.stringify(checks, null, 2)}\n`);
		return checks.some((check) => check.status === "fail") ? 1 : 0;
	}

	return summarise(checks, output);
}

/** The checks themselves, printing nothing — this is what the MCP server calls. */
export async function runChecks(options: DoctorOptions): Promise<Check[]> {
	const config = await loadConfig(options.cwd);
	const project = await detectProject(config.app.resolved.root);
	const expoConfig = options.fast ? null : await readExpoConfig(config.app.resolved.root);

	return [
		checkFramework(project),
		checkNewArchitecture(expoConfig, project),
		checkStylingConflict(project),
		checkUniwindInstalled(project),
		await checkMetro(config),
		await checkTailwindSources(config),
		checkTsconfigPaths(config, expoConfig),
		checkUniwindTypes(config),
		await checkThemeTokens(config),
		await checkCssEntryImported(config),
		await checkGestureHandlerRoot(config),
		await checkDuplicateNativeModules(project),
		...testChecks(await readTestSetup(config, project)),
		checkLock(existsSync(lockPath(config.root)), await hasEntries(config.directories.ui)),
		checkConfigVersion(config.version),
		await runBiomeCheck(config),
	];
}

const BIOME_DOCS_URL = "https://ui.delacour.co.nz/docs/native/cli/init#if-the-project-lints-with-biome";

export async function runBiomeCheck(config: ResolvedConfig): Promise<Check> {
	return checkBiome(await readBiome(config.root, await readLock(config.root), config.directories));
}

/**
 * Whether the project's Biome accepts the files that were copied in.
 *
 * A warning: the app works either way, and only the project's lint step fails.
 * The library is not written to every rule a project can turn on, so the fix is
 * a setting in the project's config rather than an edit to a copied file, which
 * every later `update` would then have to merge around.
 */
export function checkBiome(result: BiomeResult): Check {
	const name = "Biome";
	if (result.kind === "absent") return { name, status: "pass", detail: "not linting the copied files" };
	if (result.kind === "unreadable") {
		return { name, status: "skip", detail: "`biome lint` gave no report — run it yourself to see why" };
	}

	const settings = [
		...(result.tailwindDirectives ? ["set css.parser.tailwindDirectives to true"] : []),
		...result.rules.map(({ rule, includes }) => `turn ${rule} off for ${includes.join(", ")}`),
	];
	if (settings.length === 0 && result.otherErrors > 0) {
		return {
			name,
			status: "warn",
			detail: `\`biome lint\` reports ${result.otherErrors} error${result.otherErrors === 1 ? "" : "s"} on the copied files`,
			fix: `Run it to see them. A Biome older than 2.3 cannot parse Tailwind's directives at all. ${BIOME_DOCS_URL}`,
		};
	}
	if (settings.length === 0) return { name, status: "pass", detail: "the copied files lint clean" };

	return {
		name,
		status: "warn",
		detail: "`biome lint` fails on the copied files",
		fix: `In the Biome config, ${settings.join("; ")}. ${BIOME_DOCS_URL}`,
	};
}

/**
 * What `transformIgnorePatterns` has to let through for each engine. Both
 * publish TypeScript source; the charts engine also imports d3, whose packages
 * ship ES modules only.
 */
const ENGINE_TRANSFORMS: Record<string, readonly string[]> = {
	"@delacour/react-native-bottom-sheet": ["@delacour/.*"],
	"@delacour/react-native-charts": ["@delacour/.*", "d3-.*", "internmap"],
};

/** Whether copied tests can run: the runner's setup, then what Jest has to transform. */
export function testChecks(setup: TestSetup): Check[] {
	return [checkTestRunner(setup), checkJestTransform(setup)];
}

export type JestSetup = {
	runner: TestRunner;
	/** Every dependency the app and the config's package declare. */
	dependencies: Record<string, string>;
	/** The Jest config's text — a `jest.config.*` file, or `package.json`'s `jest` key — or `null`. */
	jestConfig: string | null;
};

/**
 * A Jest project that imports an engine has to transform it.
 *
 * Jest skips `node_modules` by default and `jest-expo`'s list does not name
 * these, so every suite reaching `chart` or `bottom-sheet` dies with "Must use
 * import to load ES Module" and a path inside `node_modules`. Nothing in the app
 * is wrong, so it is a warning: only the tests are broken. The config is read as
 * text, so a pattern built in code may be missed — the fix names exactly what
 * the pattern has to contain.
 */
export function checkJestTransform(setup: JestSetup): Check {
	const name = "Jest transforms";
	if (setup.runner !== "jest") return { name, status: "pass", detail: `tests run on ${setup.runner}, not Jest` };

	const engines = Object.keys(ENGINE_TRANSFORMS).filter((engine) => engine in setup.dependencies);
	if (engines.length === 0) return { name, status: "pass", detail: "no engine package to transform" };

	const patterns = setup.jestConfig?.includes("transformIgnorePatterns") ? setup.jestConfig : "";
	const needed = [...new Set(engines.flatMap((engine) => ENGINE_TRANSFORMS[engine] ?? []))];
	const missing = needed.filter((pattern) => !patterns.includes(pattern.replace(".*", "")));

	const needsMjs = needed.some((pattern) => pattern.startsWith("d3-")) && !compilesMjs(setup.jestConfig ?? "");

	if (missing.length === 0 && !needsMjs) return { name, status: "pass", detail: `${engines.join(", ")} transformed` };

	if (missing.length === 0) {
		return {
			name,
			status: "warn",
			detail: "d3-shape ships only .mjs, and no transform compiles .mjs — jest-expo's matches .js and .ts alone",
			fix: `Add \`transform: { ${JSON.stringify(MJS_TRANSFORM_PATTERN)}: "${MJS_TRANSFORMER}" }\` to the Jest config.`,
		};
	}

	return {
		name,
		status: "warn",
		detail: `${engines.join(", ")} ship${engines.length === 1 ? "s" : ""} untranspiled, and transformIgnorePatterns does not let ${missing.join(", ")} through`,
		fix: `Add ${missing.map((pattern) => `\`${pattern}\``).join(", ")} to the packages transformIgnorePatterns lets through, beside jest-expo's own.`,
	};
}

/**
 * Whether `native-components.json` predates options this CLI has.
 *
 * A warning: an older config works, its new fields simply read as defaults
 * nobody chose. `update` asks about them once and records the version.
 */
export function checkConfigVersion(version: number | undefined): Check {
	const at = version ?? 1;
	const name = "Config version";

	if (at === CONFIG_VERSION) return { name, status: "pass", detail: `${CONFIG_FILENAME} is version ${at}` };
	if (at > CONFIG_VERSION) {
		return {
			name,
			status: "warn",
			detail: `${CONFIG_FILENAME} is version ${at}, written by a newer CLI than this one (${CONFIG_VERSION})`,
			fix: "Run `delacour@latest doctor`.",
		};
	}

	return {
		name,
		status: "warn",
		detail: `${CONFIG_FILENAME} is version ${at}; this CLI writes ${CONFIG_VERSION} and has options it was never asked about`,
		fix: "Run `delacour@latest update` at a terminal — it asks about each new option once and records the version.",
	};
}

/**
 * Components copied in before the lock existed have nothing to merge from.
 *
 * A warning, never a failure: the components work exactly as they did. What is
 * missing is the record `update` needs to tell an edit from an upstream change,
 * and the first `update` writes it for every file that still matches the
 * registry.
 */
export function checkLock(lockExists: boolean, hasComponents: boolean): Check {
	if (lockExists) return { name: "Lock file", status: "pass", detail: `${LOCK_FILENAME} present` };
	if (!hasComponents) return { name: "Lock file", status: "pass", detail: "no components copied in yet" };

	return {
		name: "Lock file",
		status: "warn",
		detail: `components are here but ${LOCK_FILENAME} is not, so updates have nothing to merge from`,
		fix: "Run `delacour update` to record the files that still match the registry.",
	};
}

async function hasEntries(directory: string): Promise<boolean> {
	try {
		return (await readdir(directory)).length > 0;
	} catch {
		return false;
	}
}

/** Prints the checks and turns them into an exit code. */
function summarise(checks: readonly Check[], output: Output): number {
	if (!output.silent) clack.log.message(checks.map(render).join("\n"));

	const failed = checks.filter((check) => check.status === "fail").length;
	const warned = checks.filter((check) => check.status === "warn").length;

	if (failed > 0) output.error(`${failed} check${failed === 1 ? "" : "s"} failed.`);
	else if (warned > 0) output.warn(`${warned} thing${warned === 1 ? "" : "s"} to look at.`);
	else output.success("Everything checks out.");

	return failed > 0 ? 1 : 0;
}

const ICONS: Record<CheckStatus, string> = {
	pass: style.green("✓"),
	warn: style.yellow("!"),
	fail: style.red("✗"),
	skip: style.dim("–"),
};

function render(check: Check): string {
	const head = `${ICONS[check.status]} ${check.name}  ${style.dim(check.detail)}`;
	return check.fix ? `${head}\n    ${style.dim("→")} ${check.fix}` : head;
}

function checkFramework(project: ProjectInfo): Check {
	if (!project.expoVersion) {
		return {
			name: "Expo",
			status: "warn",
			detail: "no expo dependency found",
			fix: "These components target Expo. On bare React Native, install the native modules yourself.",
		};
	}

	return {
		name: "Expo",
		status: "pass",
		detail: `SDK ${project.expoVersion}, react-native ${project.reactNativeVersion}`,
	};
}

/**
 * Reanimated 4 is New Architecture only, and so is the bottom sheet's portal.
 *
 * On the old architecture Reanimated fails at build or at the first worklet,
 * and every pressable in the library runs one. `react-native-teleport`, which
 * `BottomSheet` teleports through, ships a Fabric view and nothing else.
 */
export function checkNewArchitecture(expoConfig: ExpoConfig | null, project: ProjectInfo): Check {
	if (!expoConfig) return { name: "New Architecture", status: "skip", detail: "expo config not read (--fast)" };

	const enabled = expoConfig.newArchEnabled !== false;
	const sdk = majorOf(project.expoVersion);

	// Default-on from SDK 52; before that it has to be asked for.
	if (enabled && (sdk === null || sdk >= 52)) {
		return { name: "New Architecture", status: "pass", detail: "enabled" };
	}

	return {
		name: "New Architecture",
		status: "fail",
		detail: "disabled",
		fix: 'Set "newArchEnabled": true — Reanimated 4 does not run without it, and BottomSheet needs the new architecture for its portal.',
	};
}

/**
 * Styling libraries that cannot share a project with Uniwind.
 *
 * NativeWind is the one that matters: it is Tailwind for React Native too, it
 * compiles `className` too, and it works by wrapping Metro too. A project
 * holding both stacks one transform on the other — classes resolve through
 * whichever wrapper ran last, and the build fails naming neither library.
 */
const CONFLICTING_STYLING = ["nativewind"] as const;

/**
 * Is anything here going to fight Uniwind for `className`?
 *
 * Exported and pure so the table is testable, and separate from
 * `checkUniwindInstalled` because the two say opposite things: that one is
 * about a package being absent, this one about a package being present.
 *
 * Deliberately not auto-fixed. Which of the two a project keeps is the owner's
 * call, and uninstalling someone's styling library to make room is not a thing
 * a component CLI gets to do.
 */
export function checkStylingConflict(project: ProjectInfo): Check {
	const declared = {
		...project.packageJson?.dependencies,
		...project.packageJson?.devDependencies,
	};
	const found = CONFLICTING_STYLING.filter((name) => name in declared);

	if (found.length === 0) return { name: "Styling", status: "pass", detail: "nothing competing with Uniwind" };

	return {
		name: "Styling",
		status: "fail",
		detail: `${found.join(", ")} installed — it compiles className too, and wraps Metro to do it`,
		fix: "Two Tailwind transforms cannot share one Metro config. Remove it, or follow Uniwind's migration guide: https://docs.uniwind.dev/migration-from-nativewind",
	};
}

function checkUniwindInstalled(project: ProjectInfo): Check {
	if (project.hasUniwind && project.hasTailwind) {
		return { name: "Uniwind", status: "pass", detail: "uniwind and tailwindcss installed" };
	}

	const missing = [!project.hasUniwind && "uniwind", !project.hasTailwind && "tailwindcss"].filter(
		(name): name is string => name !== false
	);
	return {
		name: "Uniwind",
		status: "fail",
		detail: `missing ${missing.join(", ")}`,
		fix: expoCommand(project.packageManager, ["install", ...missing]),
	};
}

/**
 * Is `withUniwindConfig` the last wrapper applied?
 *
 * Exported and pure because the decision has a table behind it, and because
 * the answer was wrong on real configs: Expo's own `with-router-uniwind`
 * example assigns the wrapped config to a variable and exports *that*, and a
 * Metro config that applies several wrappers in turn reassigns one binding —
 * `config = withX(config)` — rather than naming each step. An "export
 * expression starts with withUniwindConfig" test reads both as failures, and a
 * check that fails on a correct config is a check people learn to ignore.
 *
 * So the exported expression is followed: a bare identifier resolves to the
 * **last** thing assigned to that name above the export, and that is tested in
 * turn, up to `MAX_HOPS`. The last assignment rather than the first, because
 * the first is usually `getDefaultConfig(...)` and the wrapping comes after.
 *
 * Everything it cannot follow is a failure rather than a pass. Saying "I
 * cannot tell" as a pass is how a silent unstyled build ships.
 */
const EXPORTED = /(?:module\.exports\s*=|export default)\s*([\s\S]*)$/;
const BARE_IDENTIFIER = /^([A-Za-z_$][\w$]*)\s*;?\s*$/;
const MAX_HOPS = 4;

export function isOutermostWrapper(content: string): boolean {
	const exported = EXPORTED.exec(content);
	if (!exported) return false;

	// Only what is above the export can be what was exported.
	const body = content.slice(0, exported.index);
	let expression = (exported[1] ?? "").trim();

	for (let hop = 0; hop <= MAX_HOPS; hop += 1) {
		if (expression.startsWith("withUniwindConfig")) return true;

		const name = BARE_IDENTIFIER.exec(expression)?.[1];
		if (!name) return false;

		const assigned = lastAssignment(body, name);
		if (assigned === null) return false;

		expression = assigned;
	}

	return false;
}

/**
 * The last value given to `name`, declared or reassigned.
 *
 * `\b` on both sides keeps `config` from matching `uniwindConfig`, and the
 * lookahead keeps `=` from matching the first half of `===`. A property
 * assignment — `config.resolver = …` — is excluded by the boundary, which
 * matters: it is the line between "this binding was rewrapped" and "something
 * hanging off it was edited".
 */
function lastAssignment(body: string, name: string): string | null {
	const pattern = new RegExp(`(?:(?:const|let|var)\\s+)?\\b${name}\\b\\s*=\\s*(?!=)([\\s\\S]*?);`, "g");

	let last: string | null = null;
	for (const match of body.matchAll(pattern)) last = (match[1] ?? "").trim();

	return last;
}

/**
 * `withUniwindConfig` installs the transformer that compiles `className`. A
 * wrapper applied after it can replace `config.transformer` and leave every
 * component unstyled with nothing logged, so its position matters as much as
 * its presence.
 */
async function checkMetro(config: ResolvedConfig): Promise<Check> {
	const content = await read(config.app.resolved.metroConfig);
	if (content === null) {
		return { name: "Metro", status: "fail", detail: "metro.config.js not found", fix: "Run `delacour init`." };
	}

	if (!content.includes("withUniwindConfig")) {
		return {
			name: "Metro",
			status: "fail",
			detail: "not wrapped with withUniwindConfig",
			fix: "Run `delacour init` again, or wrap the export yourself.",
		};
	}

	if (!isOutermostWrapper(content)) {
		return {
			name: "Metro",
			status: "fail",
			detail: "withUniwindConfig is not the outermost wrapper",
			fix: "Another wrapper runs after it and can replace the transformer. Make it the last one applied.",
		};
	}

	const expected = relative(config.app.resolved.root, config.app.resolved.css);
	if (!content.includes(expected.replace(/\\/g, "/"))) {
		return {
			name: "Metro",
			status: "warn",
			detail: "cssEntryFile does not point at the configured entry",
			fix: `Metro compiles the file it names here and no other, so ${CONFIG_FILENAME}'s \`app.css\` — currently ${expected} — has to match it. Point one at the other; the @source globs and the import below are both written against \`app.css\`.`,
		};
	}

	return { name: "Metro", status: "pass", detail: "wrapped, outermost, pointing at the configured entry" };
}

/**
 * The check that catches the worst failure mode in the whole tool.
 *
 * Tailwind compiles the classes it finds in source text. A `@source` that does
 * not reach the components produces a build with no error and no styles — and
 * in a monorepo the natural glob points at the `node_modules` symlink, which
 * Tailwind's scanner does not follow.
 */
async function checkTailwindSources(config: ResolvedConfig): Promise<Check> {
	const content = await read(config.app.resolved.css);
	if (content === null) {
		return { name: "Tailwind sources", status: "fail", detail: "no CSS entry found", fix: "Run `delacour init`." };
	}

	const sources = parseSources(content, config.app.resolved.css);
	const uncovered = NAMESPACES.filter(
		(namespace) =>
			namespace !== "styles" &&
			existsSync(config.directories[namespace]) &&
			!isCovered(config.directories[namespace], sources)
	);

	if (uncovered.length > 0) {
		return {
			name: "Tailwind sources",
			status: "fail",
			detail: `not scanned: ${uncovered.map((namespace) => config.paths[namespace]).join(", ")}`,
			fix: "Classes in those files are dropped from release builds. Run `delacour init` to rewrite the @source block.",
		};
	}

	return { name: "Tailwind sources", status: "pass", detail: `${sources.length} source path(s) cover every component` };
}

/** Metro resolves `tsconfig` paths only with the experiment on. */
function checkTsconfigPaths(config: ResolvedConfig, expoConfig: ExpoConfig | null): Check {
	const usesAliases = Object.keys(config.aliases).length > 0;

	if (!usesAliases) {
		return { name: "Path aliases", status: "pass", detail: "not used — components import each other relatively" };
	}

	if (!expoConfig) return { name: "Path aliases", status: "skip", detail: "expo config not read (--fast)" };

	if (expoConfig.experiments?.tsconfigPaths) {
		return { name: "Path aliases", status: "pass", detail: "tsconfigPaths enabled" };
	}

	return {
		name: "Path aliases",
		status: "fail",
		detail: "aliases configured but experiments.tsconfigPaths is off",
		fix: 'Set experiments: { tsconfigPaths: true } in app.config — Metro cannot resolve "@/…" without it.',
	};
}

/**
 * The augmentation has to be loadable **by the app**, not merely present.
 *
 * Checking only the styles directory passes in a shared package while the app
 * remains unaugmented: the file sits outside the app's `tsconfig` `include` and
 * nothing imports it, so it never joins the program. The symptom is a type error
 * on every `className` that names neither the file nor the cause — which is
 * exactly what this check existed to prevent, in the one layout it was blind to.
 */
function checkUniwindTypes(config: ResolvedConfig): Check {
	const beside = join(config.directories.styles, UNIWIND_ENV_FILENAME);

	if (!existsSync(beside)) {
		return {
			name: "Uniwind types",
			status: "warn",
			detail: `${UNIWIND_ENV_FILENAME} not found`,
			fix: "Run `delacour add styles` — without it, className is a type error on React Native components.",
		};
	}

	// Only a concern when the components live somewhere the app does not compile.
	if (config.package && !appLoadsUniwindEnv(config)) {
		return {
			name: "Uniwind types",
			status: "fail",
			detail: `the app cannot load ${UNIWIND_ENV_FILENAME} from the package`,
			fix: `Add a ${UNIWIND_ENV_FILENAME} containing \`${UNIWIND_ENV_REFERENCE}\` to the app — the copy in the package is outside its tsconfig include, so className stays a type error.`,
		};
	}

	return { name: "Uniwind types", status: "pass", detail: `${UNIWIND_ENV_FILENAME} present` };
}

/**
 * Every token `theme.css` declares is reachable as a utility.
 *
 * The palette is two layers — raw names under `@variant light` / `@variant
 * dark`, and an `@theme inline` block mapping each onto `--color-*`. A name
 * added to the first and forgotten in the second is declared but unreachable:
 * no `bg-*` exists for it, Tailwind says nothing, and the class silently draws
 * nothing. The reverse is worse — a variant that declares a name the other does
 * not makes Uniwind refuse to build at all.
 *
 * Before any of that, the shape. A shadcn `globals.css` pasted straight over
 * `theme.css` has no `@variant` block at all, so both token sets come back
 * empty and the lopsided check passes it — the exact file that loses its dark
 * theme silently. `delacour theme` rewrites it in place, and this is where the
 * user learns nobody ran it.
 */
async function checkThemeTokens(config: ResolvedConfig): Promise<Check> {
	const path = join(config.directories.styles, "theme.css");
	if (!existsSync(path)) {
		return {
			name: "Theme tokens",
			status: "warn",
			detail: "theme.css not found",
			fix: "Run `delacour add styles`, or `delacour theme <source>` to bring one across from a web app.",
		};
	}

	const css = await readFile(path, "utf-8");

	if (detectThemeShape(css) === "shadcn") {
		return {
			name: "Theme tokens",
			status: "fail",
			detail: "theme.css is in shadcn's `:root` / `.dark` shape, which Uniwind reads as a utility class",
			fix: "Run `delacour theme` to rewrite it in place.",
		};
	}

	const light = variantTokens(css, "light");
	const dark = variantTokens(css, "dark");

	const lopsided = [...light, ...dark].filter((token) => !light.has(token) || !dark.has(token));
	if (lopsided.length > 0) {
		return {
			name: "Theme tokens",
			status: "fail",
			detail: `${[...new Set(lopsided)].join(", ")} declared in one theme only`,
			fix: "Declare it in both — Uniwind refuses to build a theme missing a variable the other one has.",
		};
	}

	// Scoped to the alias block on purpose. A derived token like
	// `--elevated: var(--background)` inside a variant looks identical to an
	// alias, and counting it would pass a token that has no utility at all.
	const aliasBlock = css.slice(css.indexOf("@theme inline {"));
	const aliased = new Set([...aliasBlock.matchAll(/^\s*--(?:color-)?([\w-]+):\s*var\(/gm)].map(([, name]) => name));
	const unreachable = [...light].filter((token) => !aliased.has(token) && token !== "shadow");

	if (unreachable.length > 0) {
		return {
			name: "Theme tokens",
			status: "warn",
			detail: `${unreachable.join(", ")} declared but not aliased`,
			fix: "Add `--color-<name>: var(--<name>);` to the `@theme inline` block — without it no `bg-*` exists for the token.",
		};
	}

	return { name: "Theme tokens", status: "pass", detail: `${light.size} tokens, aliased in both themes` };
}

/** Token names declared inside one `@variant` block, brace-matched. */
function variantTokens(css: string, variant: "dark" | "light"): Set<string> {
	const marker = `@variant ${variant} {`;
	const start = css.indexOf(marker);
	if (start === -1) return new Set();

	let depth = 1;
	let index = start + marker.length;

	while (index < css.length && depth > 0) {
		if (css[index] === "{") depth += 1;
		if (css[index] === "}") depth -= 1;
		index += 1;
	}

	const block = css.slice(start + marker.length, index - 1);

	return new Set([...block.matchAll(/^\s*--([\w-]+):/gm)].map(([, name]) => name));
}

/** Anywhere inside the app's own tree will do; `tsconfig` includes it from there. */
function appLoadsUniwindEnv(config: ResolvedConfig): boolean {
	const root = config.app.resolved.root;

	return [
		join(root, UNIWIND_ENV_FILENAME),
		join(root, "src", UNIWIND_ENV_FILENAME),
		join(root, "types", UNIWIND_ENV_FILENAME),
	].some((candidate) => existsSync(candidate));
}

/**
 * The Tailwind entry has to be imported by the app, not merely named in
 * `metro.config.js`.
 *
 * `withUniwindConfig`'s `cssEntryFile` tells the transformer which file to
 * compile; it does not put that file in the bundle. If nothing imports it, the
 * app builds, boots and renders every component **completely unstyled** — no
 * padding, no colours, spinners drawn at their natural SVG size. Nothing is
 * logged, and the components themselves are fine, so the search starts in
 * exactly the wrong place.
 *
 * Found by booting a scaffolded app on a simulator, which is the only stage
 * that could have found it.
 */
async function checkCssEntryImported(config: ResolvedConfig): Promise<Check> {
	const entry = config.app.resolved.css;
	const importers = await filesImporting(config.app.resolved.root, entry);

	if (importers.length > 0) {
		return {
			name: "CSS entry",
			status: "pass",
			detail: `imported by ${relative(config.app.resolved.root, importers[0] as string)}`,
		};
	}

	return {
		name: "CSS entry",
		status: "fail",
		detail: `nothing imports ${config.app.css}`,
		fix: `Add \`import "${cssImportSpecifier(config)}";\` as the first statement of your root layout — without it every component renders unstyled.`,
	};
}

/**
 * How the root layout refers to the two things it has to import.
 *
 * Exported because `init` prints the same instruction, and two spellings of one
 * line is one of them being wrong.
 *
 * The CSS half was `./` plus the file's basename, which resolves only when the
 * layout happens to sit in the same directory as the entry. On the ordinary
 * Expo Router layout — `src/app/_layout.tsx` importing `src/styles/global.css`
 * — `./global.css` resolves to nothing, so the instruction for the failure
 * that renders every component unstyled was itself unpasteable.
 *
 * An alias wins when the project has one, because that is what the copied
 * components already import by. Otherwise both are computed from wherever the
 * root layout is, and from the app root when there is none to anchor on.
 */
export function layoutSpecifiers(config: ResolvedConfig): { css: string; provider: string } {
	const appRoot = config.app.resolved.root;
	const layout = findRootLayout(appRoot);
	const from = layout ? dirname(join(appRoot, layout.path)) : appRoot;

	const styles = config.aliases.styles;
	const ui = config.aliases.ui;

	return {
		css: styles
			? `${styles.replace(/\/+$/, "")}/${basename(config.app.resolved.css)}`
			: relativeSpecifier(from, config.app.resolved.css),
		provider: `${ui ? ui.replace(/\/+$/, "") : relativeSpecifier(from, config.directories.ui)}/provider`,
	};
}

/** The specifier a root layout would use to import the Tailwind entry. */
export function cssImportSpecifier(config: ResolvedConfig): string {
	return layoutSpecifiers(config).css;
}

/** A relative path as an import specifier: `../styles/global.css`, `./global.css`. */
function relativeSpecifier(from: string, target: string): string {
	const path = toPosix(relative(from, target));
	return path.startsWith(".") ? path : `./${path}`;
}

function toPosix(path: string): string {
	return sep === "/" ? path : path.split(sep).join("/");
}

/**
 * Source files that import `target`, resolved rather than string-matched — a
 * project may reach its entry by alias, by relative path, or from a directory
 * two levels up.
 */
export async function filesImporting(root: string, target: string): Promise<string[]> {
	let entries: string[];
	try {
		entries = await readdir(root, { recursive: true });
	} catch {
		return [];
	}

	const found: string[] = [];

	for (const entry of entries) {
		if (!/\.tsx?$/.test(entry) || entry.includes("node_modules")) continue;

		const path = join(root, entry);
		const content = await read(path);
		if (content && cssImportsIn(content, path).some((imported) => matchesEntry(imported, target))) found.push(path);
	}

	return found;
}

/**
 * Side-effect CSS imports in a file, resolved where they are relative.
 *
 * Comment lines are skipped, and that is load-bearing rather than defensive:
 * the copied `provider.tsx` carries `import "../styles/global.css";` inside a
 * doc comment, which would otherwise satisfy the very check this exists for.
 */
function cssImportsIn(content: string, path: string): string[] {
	const imports: string[] = [];

	for (const line of content.split("\n")) {
		const trimmed = line.trimStart();
		if (trimmed.startsWith("*") || trimmed.startsWith("//") || trimmed.startsWith("/*")) continue;

		const specifier = /^import\s+["']([^"']+\.css)["']/.exec(trimmed)?.[1];
		if (specifier) imports.push(specifier.startsWith(".") ? resolve(dirname(path), specifier) : specifier);
	}

	return imports;
}

/** An alias import cannot be resolved without the alias map, so fall back to the filename. */
function matchesEntry(imported: string, target: string): boolean {
	return imported === target || (!imported.startsWith("/") && basename(imported) === basename(target));
}

/**
 * Every pressable in the library is a Gesture Handler detector, and a detector
 * outside a `GestureHandlerRootView` never receives a touch. Nothing throws;
 * the button simply does not respond.
 *
 * `DelacourProvider` — or `<prefix>Provider`, when the config renames it — is
 * that root, plus the other layers, so mounting it counts. The copied components are skipped on purpose: `provider.tsx` itself
 * names both, and `init` copies it into every project, so a walk that read it
 * would pass an app that never mounted anything. The app root is read one level
 * deep as well as the usual `app/` and `src/` walks, because a blank Expo
 * template mounts everything from `App.tsx` at the top.
 *
 * Exported for the tests; `runChecks` is the entry point.
 */
export async function checkGestureHandlerRoot(config: ResolvedConfig): Promise<Check> {
	const appRoot = config.app.resolved.root;
	const skip = Object.values(config.directories);
	const roots = ["src/app", "app", "src"].map((path) => join(appRoot, path));

	const provider = providerName(config.prefix);

	for (const needle of [provider, "GestureHandlerRootView"]) {
		const walked = await Promise.all(roots.map((root) => containsText(root, needle, { skip })));
		const top = await containsText(appRoot, needle, { skip, recursive: false });

		if (top || walked.some(Boolean)) {
			return { name: "Gesture Handler", status: "pass", detail: `${needle} found at the app root` };
		}
	}

	return {
		name: "Gesture Handler",
		status: "warn",
		detail: `no ${provider} or GestureHandlerRootView found`,
		fix: `Wrap your root layout in <${provider}> from your ui directory — or, by hand, <GestureHandlerRootView style={{ flex: 1 }}>. Presses do nothing without one of them.`,
	};
}

/**
 * Two copies of a native module register twice and break at runtime.
 *
 * A monorepo invites this: the package manager can materialise a second copy
 * under the app while the workspace root holds another. `apps/playground`'s
 * `extraNodeModules` block in this repository exists for exactly this.
 */
async function checkDuplicateNativeModules(project: ProjectInfo): Promise<Check> {
	if (!project.workspaceRoot || !project.appRoot || project.workspaceRoot === project.appRoot) {
		return { name: "Native modules", status: "pass", detail: "single package, nothing to duplicate" };
	}

	const watched = [
		"react-native-skia",
		"react-native",
		"react-native-reanimated",
		"react-native-gesture-handler",
		"react-native-keyboard-controller",
		"react-native-svg",
		"react-native-teleport",
	];
	const duplicated = watched.filter(
		(name) =>
			existsSync(join(project.appRoot as string, "node_modules", name)) &&
			existsSync(join(project.workspaceRoot as string, "node_modules", name))
	);

	if (duplicated.length === 0) {
		return { name: "Native modules", status: "pass", detail: "one copy of each" };
	}

	return {
		name: "Native modules",
		status: "warn",
		detail: `two copies of ${duplicated.join(", ")}`,
		fix: [
			"Pin them in metro.config resolver.extraNodeModules — two registrations of a native module break at runtime.",
			"tsc does not read that, so pin them in tsconfig `paths` too, or Uniwind's className augmentation misses the",
			"nested copy and every Animated component reports a type error naming neither cause.",
		].join(" "),
	};
}

export type ExpoConfig = {
	newArchEnabled?: boolean;
	experiments?: { tsconfigPaths?: boolean };
};

/** `app.config.ts` is code, so the Expo CLI is the only thing that can read it. */
async function readExpoConfig(cwd: string): Promise<ExpoConfig | null> {
	try {
		const result = await x("npx", ["expo", "config", "--json", "--type", "public"], {
			nodeOptions: { cwd },
			throwOnError: false,
			timeout: 60_000,
		});

		if (result.exitCode !== 0) return null;
		return JSON.parse(result.stdout) as ExpoConfig;
	} catch {
		return null;
	}
}

type ContainsTextOptions = {
	/** Directories whose files do not count, absolute. */
	skip?: readonly string[];
	/** `false` reads the directory's own files only. Defaults to a full walk. */
	recursive?: boolean;
};

async function containsText(directory: string, needle: string, options: ContainsTextOptions = {}): Promise<boolean> {
	let entries: string[];
	try {
		entries = await readdir(directory, { recursive: options.recursive ?? true });
	} catch {
		return false;
	}

	for (const entry of entries) {
		if (!/\.tsx?$/.test(entry) || entry.includes("node_modules")) continue;
		const path = join(directory, entry);
		if (options.skip?.some((skipped) => path === skipped || path.startsWith(`${skipped}/`))) continue;

		const content = await read(path);
		if (content?.includes(needle)) return true;
	}

	return false;
}

async function read(path: string): Promise<string | null> {
	try {
		return await readFile(path, "utf-8");
	} catch {
		return null;
	}
}
