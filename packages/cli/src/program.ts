/**
 * The commander program, built but not parsed.
 *
 * Split from `index.ts` so the command surface can be *read* as data — by
 * `commandManifest`, and through it by the test that holds every `delacour …`
 * printed in the documentation to a command this CLI actually has. Importing
 * the entry point to get at it would parse `process.argv` as a side effect.
 *
 * `index.ts` is now the shebang and the parse, and nothing else.
 *
 * `delacour` — React Native components you own, for Expo apps.
 *
 * Every command takes the same four registry options, so a project pinned to a
 * fork or a ref does not have to say so twice. `--cwd` is resolved once, here,
 * and every command works from the config nearest to it.
 *
 * `add` and `init` take `--install` and `--no-install` both, which is not
 * redundant: commander only applies a default to a `--no-` option declared
 * alone, so declaring the pair leaves the value **undefined** when neither is
 * passed. Three states, and the third is the one that matters — unset means ask
 * when there is someone to ask, and install nothing when there is not.
 *
 * `add --no-init` is declared **alone** for the opposite reason. Two states are
 * all it needs, and the default it therefore gets is the right one: `add` sets
 * an unconfigured project up rather than refusing it.
 */
import { resolve } from "node:path";
import { Argument, Command, Option } from "commander";
import { add } from "./commands/add";
import { info, list, search, view } from "./commands/browse";
import { diff } from "./commands/diff";
import { doctor } from "./commands/doctor";
import { ExistingFilesError, init } from "./commands/init";
import { mcp } from "./commands/mcp";
import { AGENT_IDS, skills } from "./commands/skills";
import { runTelemetry, TELEMETRY_ACTIONS } from "./commands/telemetry";
import { theme } from "./commands/theme";
import { update } from "./commands/update";
import { MissingConfigError } from "./config/resolve";
import { CONFIG_FILENAME } from "./config/schema";
import { RegistryFetchError } from "./registry/client";
import { UnknownItemError } from "./registry/resolve";
import { DEFAULT_REGISTRY_REF } from "./registry/source";
import { telemetry } from "./telemetry/client";
import { createTracker, type Finished, type Tracker } from "./telemetry/tracker";
import { CancelledError, style } from "./ui/output";
import { CLI_VERSION } from "./version";

export const program = new Command()
	.name("delacour")
	.description("Add React Native components to your Expo app. You own the code.")
	.version(CLI_VERSION)
	.hook("preAction", (_program, actionCommand) => getTracker().begin(actionCommand));

let tracker: Tracker | undefined;

/** Created on first use: the program is also imported just to be read, by `commandManifest`. */
function getTracker(): Tracker {
	tracker ??= createTracker({ telemetry: telemetry() });

	return tracker;
}

/** Shared by every command that reads the registry. */
function withRegistryOptions(command: Command): Command {
	return command
		.addOption(new Option("--registry <url>", "registry to read from: a URL, github:owner/repo, or a local path"))
		.addOption(new Option("--ref <ref>", "git ref to read the registry at").default(DEFAULT_REGISTRY_REF))
		.addOption(new Option("--offline", "use only what is already cached"))
		.addOption(new Option("-c, --cwd <path>", "directory to work in").default(process.cwd()));
}

withRegistryOptions(
	program
		.command("init", { isDefault: false })
		.description(`set this project up and write ${CONFIG_FILENAME}`)
		.argument("[components...]", "components to add straight away")
		.option("-y, --yes", "accept every default without asking")
		.option("-d, --defaults", "use the default layout without asking")
		.option("-t, --tests", "also install component tests, and every later add keeps them")
		.option("--no-tests", "install no component tests, without asking")
		.option("--prefix <name>", "what components call the library, in place of DelacourUI")
		.option("-f, --force", `rewrite an existing ${CONFIG_FILENAME}`)
		.option("-o, --overwrite", "replace files already here with the registry's")
		.option("-s, --src <dir>", "base directory for source files")
		.option("--package-name <name>", "put the components in a shared package with this name")
		.option("--package-path <dir>", "where that package goes, relative to the workspace root", "packages/ui")
		// `--install` first, so commander leaves the value undefined when neither
		// is passed. That third state is the prompt: unset means ask.
		.option("--install", "install the packages the components need, without asking")
		.option("--no-install", "write the files and install nothing")
		.option("--silent", "print nothing but errors")
).action((components: string[], options) => run(() => init(components, { ...options, cwd: resolve(options.cwd) })));

withRegistryOptions(
	program
		.command("add")
		.description("copy components into this project")
		.argument("[components...]", "components to add")
		.option("-a, --all", "add every component")
		.option("-o, --overwrite", "replace files that differ")
		.option("-t, --tests", "copy each component's tests too, and remember the choice in the config")
		.option("--no-tests", "copy no tests, and remember the choice in the config")
		.option("-y, --yes", "accept every default without asking")
		// Forwarded to `init`, and read only when this run is the one that sets
		// the project up. The default is `src`, which is where `with-router-uniwind`
		// and most Expo templates keep their files; `--src .` is for the blank ones
		// that keep theirs at the project root.
		.option("-s, --src <dir>", "base directory for source files, when setting the project up")
		.option("--prefix <name>", "what components call the library, when setting the project up")
		.option("--install", "install the packages the components need, without asking")
		.option("--no-install", "write the files and install nothing")
		// Declared alone, unlike the pair above, and that is the difference: a
		// lone `--no-` option *does* get a default, so `init` defaults to true.
		// Which is what is wanted here — an unconfigured project is set up, not
		// refused. Add an `--init` beside it and the default becomes undefined.
		.option("--no-init", `error instead of writing ${CONFIG_FILENAME} when this project has none`)
		.option("--silent", "print nothing but errors")
).action((components: string[], options) => run(() => add(components, { ...options, cwd: resolve(options.cwd) })));

withRegistryOptions(
	program.command("list").alias("ls").description("list what the registry holds").option("--json", "print JSON")
).action((options) => run(() => list({ ...options, cwd: resolve(options.cwd) })));

withRegistryOptions(
	program.command("search").description("search the registry").argument("<query>").option("--json", "print JSON")
).action((query: string, options) => run(() => search(query, { ...options, cwd: resolve(options.cwd) })));

withRegistryOptions(
	program
		.command("view")
		.description("show one item and what it pulls in")
		.argument("<name>")
		.option("--json", "print JSON")
).action((name: string, options) => run(() => view(name, { ...options, cwd: resolve(options.cwd) })));

withRegistryOptions(
	program.command("info").description("show the resolved config and what was detected").option("--json", "print JSON")
).action((options) => run(() => info({ ...options, cwd: resolve(options.cwd) })));

withRegistryOptions(
	program
		.command("update")
		.description("bring copied components up to the registry, merging with your edits")
		.argument("[components...]", "components to update, or every one in this project")
		.option("-n, --dry-run", "show what would change and write nothing")
		.option("--base <ref>", "the ref to merge from, for files copied before the lock existed")
		.option("--prune", "delete untouched files their component no longer has")
		.option("-f, --force", "merge into files with uncommitted changes")
		.option("-t, --tests", "bring every component's tests, not only those already copied, and remember the choice")
		.option("--no-tests", "bring only the tests already copied, and remember the choice")
		// Declared alone, so it defaults to true: the project's formatter is run
		// unless a caller says not to.
		.option("--no-format", "compare without running the project's formatter")
		.option("-y, --yes", "accept every default without asking")
		// The pair, for the three states `add` has: unset means ask.
		.option("--install", "install any packages the updated components need, without asking")
		.option("--no-install", "write the files and install nothing")
		.option("--json", "print JSON")
		.option("--silent", "print nothing but errors")
).action((components: string[], options) =>
	run(async () => {
		const result = await update(components, { ...options, cwd: resolve(options.cwd) });
		// Conflict markers were written: a script has to be able to tell.
		return result.conflicts > 0 ? 1 : 0;
	})
);

withRegistryOptions(
	program
		.command("diff")
		.description("show what has changed upstream since these files were copied")
		.argument("[name]", "one component, or every installed one")
		.option("-t, --tests", "compare every component's tests, not only those already copied")
		.option("--silent", "print nothing but errors")
).action((name: string | undefined, options) => run(() => diff(name, { ...options, cwd: resolve(options.cwd) })));

program
	.command("mcp")
	.description("run as an MCP server, so an agent can browse and add components")
	.option("-c, --cwd <path>", "directory to work in", process.cwd())
	.option("--registry <url>", "registry to read from")
	.option("--ref <ref>", "git ref to read the registry at")
	.action((options) => run(() => mcp({ ...options, cwd: resolve(options.cwd) })));

program
	.command("skills")
	.description("install the agent skill, so a coding assistant uses the real components")
	.argument("[skills...]", "which skills to install — all of them by default")
	.addOption(
		new Option("--agent <agent...>", "which assistants to install for; detected from the project by default").choices(
			AGENT_IDS
		)
	)
	.addOption(new Option("--scope <scope>", "where to install").choices(["project", "user"]).default("project"))
	.option("--list", "print what is available and where it would go")
	.option("-f, --force", "replace a skill that is already there")
	.option("-c, --cwd <path>", "directory to work in", process.cwd())
	.option("--silent", "print nothing but errors")
	.action((names: string[], options) => run(() => skills(names, { ...options, cwd: resolve(options.cwd) })));

program
	.command("theme")
	.description("convert theme.css in place, or bring a shadcn or tweakcn theme across from a web app")
	.argument(
		"[source]",
		"a CSS file, a URL, or `-` to read stdin — optional; with no source, theme.css is converted where it sits"
	)
	.option("-c, --cwd <path>", "directory to work in", process.cwd())
	.option("--dry-run", "print the CSS instead of writing it")
	.option("-y, --yes", "replace theme.css without asking")
	.option("--silent", "print nothing but errors")
	.action((source: string | undefined, options) => run(() => theme(source, { ...options, cwd: resolve(options.cwd) })));

program
	.command("doctor")
	.description("check that this Expo app is wired up for these components")
	.option("-c, --cwd <path>", "directory to work in", process.cwd())
	.option("--json", "print JSON")
	.option("--fast", "skip the checks that shell out to the Expo CLI")
	.option("--silent", "print nothing but errors")
	.action((options) => run(() => doctor({ ...options, cwd: resolve(options.cwd) })));

program
	.command("telemetry")
	.description("see, enable or disable anonymous usage telemetry")
	.addArgument(
		new Argument("[action]", "show the current setting, or switch telemetry on or off")
			.choices(TELEMETRY_ACTIONS)
			.default("status")
	)
	.option("--json", "print JSON")
	.action((action, options) => run(async () => runTelemetry(action, options)));

/**
 * One place where a failure becomes a message, and the one place the process exits.
 *
 * The errors the CLI raises on purpose already say what to do about them, so
 * they are printed as they are. Anything else keeps its stack — an unexpected
 * failure is a bug report, and swallowing the stack costs the person reporting
 * it the only useful part.
 *
 * Exiting happens once, at the bottom, **after** the telemetry flush. `process.exit`
 * abandons whatever is still in flight, so an exit before the flush would drop the
 * event for exactly the runs that failed. The message is printed first, so a slow
 * network costs the person the flush's 1.5 s of waiting and not the error.
 */
async function run(command: () => Promise<unknown>): Promise<void> {
	const ending = await execute(command);

	await getTracker().finish(ending.result);

	if (ending.exitCode !== 0) process.exit(ending.exitCode);
	if (ending.rethrow) throw ending.rethrow.error;
}

type Ending = {
	exitCode: number;
	result: Finished;
	/** A value that is not an `Error`, thrown again once telemetry has flushed. */
	rethrow?: { error: unknown };
};

async function execute(command: () => Promise<unknown>): Promise<Ending> {
	try {
		// `doctor` returns an exit code; every other command resolves to nothing.
		const code = await command();
		if (typeof code === "number" && code !== 0)
			return { exitCode: code, result: { outcome: "success", exitCode: code } };

		return { exitCode: 0, result: { outcome: "success" } };
	} catch (error) {
		if (error instanceof CancelledError) {
			process.stderr.write(`${style.dim("Cancelled.")}\n`);
			return { exitCode: 130, result: { outcome: "cancelled" } };
		}

		if (
			error instanceof MissingConfigError ||
			error instanceof UnknownItemError ||
			error instanceof ExistingFilesError ||
			error instanceof RegistryFetchError
		) {
			process.stderr.write(`${style.red("✗")} ${error.message}\n`);
			return { exitCode: 1, result: { outcome: "error", error } };
		}

		if (error instanceof Error) {
			process.stderr.write(`${style.red("✗")} ${error.message}\n${style.dim(error.stack ?? "")}\n`);
			return { exitCode: 1, result: { outcome: "error", error } };
		}

		return { exitCode: 0, result: { outcome: "error", error }, rethrow: { error } };
	}
}
