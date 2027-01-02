import { relative } from "node:path";
import * as clack from "@clack/prompts";
import { findConfig, loadConfig, MissingConfigError, type ResolvedConfig } from "../config/resolve";
import { CONFIG_FILENAME } from "../config/schema";
import { readLock, recordFiles, writeLock } from "../lock/lock";
import { detectProject, type ProjectInfo } from "../project/detect";
import {
	commandLine,
	type DependencyPlan,
	expoCommand,
	type InstallRequest,
	missingPackages,
	narrowRequest,
	type OutdatedPackage,
	type PackageChoice,
	packageChoices,
	planDependencies,
	runInstall,
} from "../project/package-manager";
import { linkPackageToApp, syncSharedPackage } from "../project/shared-package";
import type { TestScriptsResult } from "../project/test-scripts";
import { readTestSetup } from "../project/test-setup";
import { type PlannedFile, planFiles, writeFiles } from "../project/write-files";
import { createRegistryClient } from "../registry/client";
import { resolveItemGraph } from "../registry/resolve";
import { type LoadedItem, type RegistryIndexEntry, type RegistryItem, withTests } from "../registry/schema";
import { DEFAULT_REGISTRY_REF } from "../registry/source";
import { createOutput, type Output, style } from "../ui/output";
import { type Check, testChecks } from "./doctor";
// A cycle — `init` ends in an `add`. Safe, because neither module touches the
// other at load time, only inside a call.
import { init } from "./init";
import { type RenderTestsOutcome, settleRenderTests } from "./render-tests";
import { chooseTests, settleTestScripts } from "./tests-choice";

/**
 * Copies components into the project, with everything they need.
 *
 * The order matters and is not arbitrary: resolve the graph, plan every file,
 * ask once about conflicts, write, then report what the components need from
 * npm and offer to install it. Installing first would leave a project with new
 * native dependencies and no components if the user answered "no" to the
 * overwrite prompt.
 *
 * The report is unconditional and the install is not. Copying source is local
 * and reversible; running someone's package manager is neither, and a component
 * whose native modules arrive at a version the SDK cannot build fails at the
 * linker rather than here. So `add` always says what is needed, and installs
 * when told to — `--install`, or a yes at the prompt.
 */

export type AddOptions = {
	cwd: string;
	all?: boolean;
	overwrite?: boolean;
	yes?: boolean;
	silent?: boolean;
	/** `true` installs, `false` never does, unset asks when there is someone to ask. */
	install?: boolean;
	/** `false` errors on an unconfigured project instead of setting it up. */
	init?: boolean;
	/** Base directory for source files. Read only when this run sets the project up. */
	src?: string;
	/** What components call the library in place of `DelacourUI`. Read only when this run sets the project up. */
	prefix?: string;
	offline?: boolean;
	ref?: string;
	registry?: string;
	/**
	 * Copy each item's tests too, and install what they need. Unset follows
	 * `tests.enabled` in the config; `true` and `false` override it and are saved there.
	 */
	tests?: boolean;
};

/**
 * What a run did, for a caller that printed none of it.
 *
 * `mcp` runs `add` silently — its stdout is a JSON-RPC stream — so the block a
 * human reads has to reach an agent some other way. `null` is a run that copied
 * nothing: an empty request, or a conflict declined. Setting an unconfigured
 * project up is not one of those — it returns the result of the `add` `init`
 * ran, so the caller still learns what the components need from npm.
 */
export type AddResult = {
	/** Every item copied, the dependency closure included. */
	items: string[];
	written: number;
	dependencies: DependencyPlan;
	/** Whether the package manager was actually run. */
	installed: boolean;
	/** Under `--tests`, whether the project's runner can run what was copied; empty otherwise. */
	testSetup: Check[];
	/** Under `--tests`, what became of the render tests: skipped for a runner that cannot run them, or the Jest config set up for them. */
	renderTests: RenderTestsOutcome | null;
	/** Under `--tests`, the `test:ui` scripts added to `package.json` — none when the project already had them. */
	testScripts: TestScriptsResult | null;
	/** Exports the shared package already pointed somewhere of its own, so a component's is not under that name. */
	keptExports: string[];
	/** The shared package had no `exports` before this run, so unlisted deep imports into it stop resolving. */
	closedPackage: boolean;
};

export async function add(names: string[], options: AddOptions): Promise<AddResult | null> {
	const output = createOutput(options);

	// An unconfigured project is a step, not an error. It used to be a question,
	// and only where there was a terminal to ask in — so a script, a CI job and
	// every MCP call failed on a file that `add` was perfectly able to write.
	// One command is the whole promise; `--no-init` is how a caller opts out.
	if (!findConfig(options.cwd)) {
		if (options.init === false) throw new MissingConfigError(options.cwd);

		output.info(`No ${CONFIG_FILENAME} here — setting this project up first.`);

		return init(names, options);
	}

	const config = await loadConfig(options.cwd);
	const tests = await chooseTests(config, options.tests);

	const copy = await planCopy(names, config, tests, options, output);
	if (copy === null) return null;

	const toWrite = await resolveConflicts(copy.planned, options, output);
	if (toWrite === null) return null;

	return applyCopy(copy, toWrite, config, tests, options, output);
}

/** Everything a run would copy, fetched and compared with the disk, with none of it written. */
export type CopyPlan = {
	requested: readonly string[];
	items: LoadedItem[];
	planned: PlannedFile[];
};

/**
 * Resolves the graph and plans every file. `null` when nothing was asked for.
 *
 * Its own step so `init` can take it before it writes a config, a Metro wrapper
 * or anything else, and stop with the project exactly as it was.
 */
export async function planCopy(
	names: string[],
	config: ResolvedConfig,
	tests: boolean,
	options: AddOptions,
	output: Output
): Promise<CopyPlan | null> {
	const client = createRegistryClient({
		cwd: options.cwd,
		url: options.registry ?? config.registry.url,
		ref: options.ref ?? config.registry.ref,
		offline: options.offline,
	});

	const index = await output.task("Reading the registry", () => client.getIndex());
	const requested = options.all ? index.items.filter((item) => item.type === "registry:ui").map((i) => i.name) : names;

	if (requested.length === 0) {
		output.warn("Nothing to add. Name a component, or pass --all.");
		return null;
	}

	// With tests, an item is its tests too — files, the items they import, what
	// the project's runner needs — so everything after this treats them as source.
	const scope = <T extends RegistryItem | RegistryIndexEntry>(item: T): T =>
		tests ? withTests(item, config.testRunner) : item;
	const byName = new Map(index.items.map((item) => [item.name, item]));
	const order = resolveItemGraph(requested, (name) => {
		const entry = byName.get(name);
		return entry && scope(entry);
	});
	// Metadata first, then the files it names. The client caps how many of those
	// are in flight, so asking for the whole closure at once is safe.
	const items = await output.task(`Fetching ${order.length} item${order.length === 1 ? "" : "s"}`, async () => {
		const fetched = await Promise.all(order.map((name) => client.getItem(name)));
		return Promise.all(fetched.map((item) => client.loadItem(scope(item))));
	});

	return { requested, items, planned: await planFiles(items, config) };
}

/** Writes `toWrite`, records it, and settles what the components need from everything around them. */
export async function applyCopy(
	{ requested, items, planned }: CopyPlan,
	toWrite: readonly PlannedFile[],
	config: ResolvedConfig,
	tests: boolean,
	options: AddOptions,
	output: Output
): Promise<AddResult> {
	const project = await detectProject(config.app.resolved.root);

	await writeFiles(toWrite);
	await recordLock(config, planned, toWrite, options.ref || config.registry.ref || DEFAULT_REGISTRY_REF);
	report(toWrite, planned, requested, output);

	const settled = await settleDependencies(items, config, project, options, output);
	// After the install, so the config can be checked against what is now there.
	const renderTests = tests ? await settleRenderTests(config, items, output) : null;
	const testScripts = tests ? await settleTestScripts(config, output) : null;
	const testSetup = tests ? await checkTestSetup(config, project, output) : [];
	return {
		items: items.map((item) => item.name),
		written: toWrite.length,
		...settled,
		testSetup,
		renderTests,
		testScripts,
	};
}

/**
 * Says what the runner still needs before the copied tests will run.
 *
 * After the install, so a package it just added is not reported missing. The
 * CLI writes a runner's config only for render tests, and only the keys they
 * need (`settleRenderTests`); everything else in that file is the project's, so
 * a suite that cannot load is said here, where it was copied, rather than found
 * at the first test run with an error naming neither the cause nor the fix.
 */
async function checkTestSetup(config: ResolvedConfig, project: ProjectInfo, output: Output): Promise<Check[]> {
	const checks = testChecks(await readTestSetup(config, project));
	for (const check of checks.filter((entry) => entry.status === "warn" || entry.status === "fail")) {
		output.warn([`${check.name}: ${check.detail}`, ...(check.fix ? [`  ${check.fix}`] : [])].join("\n"));
	}
	return checks;
}

/**
 * Everything that follows a write: the shared package's manifest, the report of
 * what the components need from npm, and the install if it is wanted.
 *
 * Shared with `update`, because a component that moved upstream can need a
 * package it did not need before.
 */
export async function settleDependencies(
	items: readonly RegistryItem[],
	config: ResolvedConfig,
	project: ProjectInfo,
	options: Pick<AddOptions, "cwd" | "install">,
	output: Output,
	choose?: ChoosePackages
): Promise<Pick<AddResult, "dependencies" | "installed" | "keptExports" | "closedPackage">> {
	// After the write, so the map is derived from what is on disk rather than
	// from what this run believed it wrote.
	const synced = await syncPackage(config, items, output);

	// Into the app, never into a shared package: two copies of a native module
	// register twice and break at runtime.
	const appRoot = project.appRoot ?? project.packageRoot ?? project.cwd;
	const request: InstallRequest = {
		packageManager: project.packageManager,
		expoDependencies: collect(items, "expoDependencies"),
		dependencies: collect(items, "dependencies"),
		devDependencies: collect(items, "devDependencies"),
	};
	const plan = planDependencies(request, project.packageJson, project.catalogs);

	reportDependencies(plan, output);

	const chosen = await choosePackagesToInstall(plan, items, options, output, choose);
	if (chosen.size === 0) {
		printSkippedInstall(plan, relative(options.cwd, appRoot), output);
		return { dependencies: plan, installed: false, ...synced };
	}

	const install =
		chosen.size === plan.missing.length
			? plan
			: planDependencies(narrowRequest(request, chosen), project.packageJson, project.catalogs);

	for (const group of install.groups) {
		await output.task(`${group.label}: ${group.packages.join(", ")}`, () =>
			runInstall(group, { cwd: appRoot, silent: output.silent })
		);
	}

	const declined = new Set(plan.missing.filter((name) => !chosen.has(name)));
	if (declined.size > 0) {
		const left = planDependencies(narrowRequest(request, declined), project.packageJson, project.catalogs);
		output.warn(
			[
				`Not installed — the components that need ${declined.size === 1 ? "it" : "these"} will not build until you run:`,
				...left.groups.map((group) => `  ${style.code(commandLine(group))}`),
			].join("\n")
		);
	}

	warnAboutNativeRebuild(items, project, chosen, output);
	return { dependencies: plan, installed: true, ...synced };
}

/** Picks the packages to install from those offered. `null` is a cancel: install nothing. */
export type ChoosePackages = (choices: readonly PackageChoice[]) => Promise<readonly string[] | null>;

/**
 * Which missing packages to install.
 *
 * `--install` takes them all and `--no-install` none. With neither, someone at a
 * terminal picks from the list — every one ticked, so Enter installs the lot —
 * and a run with no one to ask installs nothing: a script, a CI job or an agent
 * gets the report and decides for itself.
 */
async function choosePackagesToInstall(
	plan: DependencyPlan,
	items: readonly RegistryItem[],
	options: Pick<AddOptions, "install">,
	output: Output,
	choose: ChoosePackages | undefined
): Promise<Set<string>> {
	if (plan.groups.length === 0) return new Set();
	if (options.install !== undefined) return new Set(options.install ? plan.missing : []);

	const ask = choose ?? (output.interactive ? promptPackages : undefined);
	if (!ask) return new Set();

	const picked = await ask(packageChoices(plan, items));
	return new Set((picked ?? []).filter((name) => plan.missing.includes(name)));
}

async function promptPackages(choices: readonly PackageChoice[]): Promise<readonly string[] | null> {
	const picked = await clack.multiselect({
		message: `Install which ${choices.length === 1 ? "package" : "packages"} now? (space to toggle, enter to confirm)`,
		options: choices.map((choice) => ({
			value: choice.name,
			label: choice.name,
			hint: [choice.route, choice.neededBy.length > 0 ? `for ${choice.neededBy.join(", ")}` : ""]
				.filter(Boolean)
				.join(" · "),
		})),
		initialValues: choices.map((choice) => choice.name),
		required: false,
	});

	return clack.isCancel(picked) ? null : picked;
}

/**
 * Notes where each file came from, for `update` to merge from later.
 *
 * A file already on disk byte for byte is recorded along with the ones written:
 * it is the registry's text either way. A conflict the user declined is not —
 * what is on disk there is theirs, and an entry would claim otherwise.
 */
async function recordLock(
	config: ResolvedConfig,
	planned: readonly PlannedFile[],
	written: readonly PlannedFile[],
	ref: string
): Promise<void> {
	const pristine = [...written, ...planned.filter((file) => file.unchanged)];
	if (pristine.length === 0) return;

	await writeLock(config.root, recordFiles(await readLock(config.root), pristine, ref));
}

/**
 * Decides which planned files to actually write.
 *
 * A file already on disk with identical content is not a conflict — that is the
 * normal state of a dependency two components share. Only a genuine difference
 * is worth asking about, because the premise of the tool is that the user owns
 * these files and may well have edited them.
 */
async function resolveConflicts(
	planned: readonly PlannedFile[],
	options: AddOptions,
	output: Output
): Promise<PlannedFile[] | null> {
	const fresh = planned.filter((file) => !file.exists);
	const identical = planned.filter((file) => file.unchanged);
	const conflicts = planned.filter((file) => file.exists && !file.unchanged);

	if (conflicts.length === 0 || options.overwrite) return [...fresh, ...conflicts];

	if (!output.interactive) {
		output.error(
			[
				`${conflicts.length} file${conflicts.length === 1 ? "" : "s"} would be overwritten:`,
				...conflicts.map((file) => `  ${file.displayPath}`),
				"",
				"Pass --overwrite to replace them, or run without --yes to be asked.",
			].join("\n")
		);
		return null;
	}

	output.warn(
		[`These files differ from the registry:`, ...conflicts.map((file) => `  ${style.path(file.displayPath)}`)].join(
			"\n"
		)
	);

	const overwrite = await output.confirm("Overwrite them?", false);
	if (!overwrite && fresh.length === 0) {
		output.info(
			`Nothing written. ${identical.length} file${identical.length === 1 ? " is" : "s are"} already current.`
		);
		return null;
	}

	return overwrite ? [...fresh, ...conflicts] : fresh;
}

function report(
	written: readonly PlannedFile[],
	planned: readonly PlannedFile[],
	requested: readonly string[],
	output: Output
): void {
	const unchanged = planned.length - written.length;
	const items = [...new Set(written.map((file) => file.item))];
	const pulled = items.filter((name) => !requested.includes(name));

	output.success(
		`Wrote ${written.length} file${written.length === 1 ? "" : "s"}${unchanged > 0 ? `, ${unchanged} already current` : ""}.`
	);

	if (!output.silent && written.length > 0) {
		clack.log.message(written.map((file) => `  ${style.path(file.displayPath)}`).join("\n"));
	}

	if (pulled.length > 0) output.info(`Pulled in as dependencies: ${pulled.join(", ")}`);
}

/**
 * What these components need from npm, printed every time.
 *
 * Every time, including the run where nothing is missing. A component that
 * needs `react-native-teleport` and got it three components ago is not the same
 * thing as a component that needs nothing, and a reader who sees no block at
 * all cannot tell which they are looking at.
 *
 * The missing packages are shown as the commands that would install them rather
 * than as a list of names, because the commands are the part that is not
 * obvious: a native module goes through `expo install` so the SDK picks a
 * version it can build, and a plain one through whichever package manager this
 * project is on.
 */
function reportDependencies(plan: DependencyPlan, output: Output): void {
	if (plan.wanted.length === 0) return;

	const lines = plan.groups.map((group) => `  ${style.code(commandLine(group))}`);
	for (const entry of plan.outdated) lines.push(`  ${style.dim(describeOutdated(entry))}`);
	if (plan.satisfied.length > 0) {
		lines.push(`  ${style.dim(`already installed — ${plan.satisfied.join(", ")}`)}`);
	}

	output.info(
		[
			plan.missing.length === 0
				? `Needs ${count(plan.wanted, "external package")}, ${plan.outdated.length === 0 ? "all already here" : "none to install"}.`
				: `Needs ${count(plan.wanted, "external package")}, ${plan.missing.length} not here yet:`,
			...lines,
		].join("\n")
	);
}

/**
 * One package too old for the components, and where that is put right.
 *
 * A version the workspace catalog sets is not installed over, so it is the one
 * line here with something left for the reader to do.
 */
export function describeOutdated(entry: OutdatedPackage): string {
	const line = `${entry.name} is ${entry.declared} here; the components need ${entry.required}`;
	if (entry.catalog === undefined) return line;
	return `${line} — raise it in the workspace catalog (${entry.catalog}) and re-run your install`;
}

export const CLOSED_PACKAGE =
	"The package's package.json had no exports until now. A deep import into it (@scope/ui/src/…) resolves only if its path is listed there, so add an entry for each one your apps use.";

/**
 * Keeps the shared package's `exports` map and peers in step with its contents.
 *
 * A no-op when the components live in the app: there is no package boundary to
 * cross, so nothing needs exporting.
 *
 * The peers are the same packages `install` puts in the **app** — the app owns
 * the versions, because `expo install` pins them against the SDK. Recording them
 * as peers here rather than dependencies is the rule that keeps one copy of each
 * native module in the tree.
 */
async function syncPackage(
	config: ResolvedConfig,
	items: readonly RegistryItem[],
	output: Output
): Promise<Pick<AddResult, "keptExports" | "closedPackage">> {
	const peers = [...collect(items, "expoDependencies"), ...collect(items, "dependencies")];
	const result = await syncSharedPackage(config, peers);
	if (!result) return { keptExports: [], closedPackage: false };

	output.success(`${result.created ? "Wrote" : "Updated"} package.json — ${result.exportCount} exports`);
	if (result.kept.length > 0) {
		output.warn(
			[
				"The package already exports these names, so they still reach its own files and not the copied ones:",
				...result.kept.map((name) => `  ${style.code(name)}`),
			].join("\n")
		);
	}

	if (result.closed) output.warn(CLOSED_PACKAGE);

	if (await linkPackageToApp(config)) {
		output.info(`Added ${style.code(`"${config.package?.name}": "workspace:*"`)} to the app. Re-run your install.`);
	}

	return { keptExports: result.kept, closedPackage: result.closed };
}

/**
 * Says the components will not build yet, and where to fix that.
 *
 * `appPath` matters more than it looks. The components may live in a shared
 * package, and running the install from there is the one thing that reliably
 * breaks the app — a native module resolved from two realpaths registers twice.
 */
function printSkippedInstall(plan: DependencyPlan, appPath: string, output: Output): void {
	if (plan.groups.length === 0) return;

	output.warn(
		`Nothing installed — these components will not build until you run the ${
			plan.groups.length === 1 ? "command" : "commands"
		} above${appPath === "" || appPath === "." ? "" : ` in ${style.path(appPath)}`}, or re-run with ${style.code("--install")}.`
	);
}

/**
 * A new native module is not live until the app is rebuilt.
 *
 * Reloading the JS bundle will red-box on a module that is not in the binary,
 * and the error names a missing turbo module rather than the component that
 * pulled it in — so it is worth saying plainly, once, at the point it becomes
 * true.
 */
function warnAboutNativeRebuild(
	items: readonly RegistryItem[],
	project: ProjectInfo,
	installed: ReadonlySet<string>,
	output: Output
): void {
	const added = missingPackages(project.packageJson, collect(items, "expoDependencies")).filter((name) =>
		installed.has(name)
	);
	if (added.length === 0) return;

	output.warn(
		[
			`Added native modules: ${added.join(", ")}`,
			"Rebuild the dev client before reloading — a JS reload alone will not pick them up:",
			`  ${style.code(expoCommand(project.packageManager, ["run:ios"]))}   ${style.dim("(or run:android)")}`,
		].join("\n")
	);
}

function count(items: readonly unknown[], noun: string): string {
	return `${items.length} ${noun}${items.length === 1 ? "" : "s"}`;
}

function collect(
	items: readonly RegistryItem[],
	key: "dependencies" | "expoDependencies" | "devDependencies"
): string[] {
	return [...new Set(items.flatMap((item) => item[key]))].sort();
}
