import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { findConfig, readConfig } from "../config/resolve";
import { CONFIG_FILENAME } from "../config/schema";
import { detectProject } from "../project/detect";
import { commandLine, type DependencyPlan } from "../project/package-manager";
import { createRegistryClient } from "../registry/client";
import { resolveItemGraph } from "../registry/resolve";
import { type AddResult, add, CLOSED_PACKAGE, describeOutdated } from "./add";
import { runChecks } from "./doctor";
import { init } from "./init";
import { type UpdateResult, update } from "./update";

/**
 * The same commands, over MCP, for an agent working inside someone's project.
 *
 * An agent asked to "add a button" would otherwise write one from memory —
 * plausible JSX that misses the parts that matter here: the icon inheritance,
 * the spinner swap that costs no layout, the `expo install` route for the
 * native modules underneath. Handing it the registry instead means it copies
 * the real component and reads the real docs.
 *
 * Every tool is a thin wrapper over the function the CLI command calls, so
 * there is one implementation of `add` and not two.
 */

export type McpOptions = {
	cwd: string;
	ref?: string;
	registry?: string;
};

export async function mcp(options: McpOptions): Promise<void> {
	const server = new McpServer({ name: "delacour", version: "0.1.0" }, { capabilities: { tools: {} } });

	const openRegistry = async () => {
		const configPath = findConfig(options.cwd);
		const config = configPath ? await readConfig(configPath) : null;

		return createRegistryClient({
			cwd: options.cwd,
			url: options.registry ?? config?.registry.url,
			ref: options.ref ?? config?.registry.ref,
		});
	};

	server.registerTool(
		"list_components",
		{
			title: "List components",
			description:
				"Every component and utility in the delacour registry, with what each one is for. Call this before writing any React Native UI in this project — a component that exists here should be added, not written from scratch.",
			inputSchema: {},
		},
		async () => {
			const index = await (await openRegistry()).getIndex();

			return text(
				index.items
					.map((item) => `${item.name} (${item.type.replace("registry:", "")}) — ${item.description}`)
					.join("\n")
			);
		}
	);

	server.registerTool(
		"get_component",
		{
			title: "Get a component",
			description:
				"One registry item: its source files, the components it pulls in, and the packages it needs. Read this before using a component, so its actual API and doc comments are in hand rather than guessed at.",
			inputSchema: { name: z.string().describe("Component name, e.g. `button`") },
		},
		async ({ name }) => {
			const client = await openRegistry();
			const item = await client.loadItem(await client.getItem(name));
			const index = await client.getIndex();
			const byName = new Map(index.items.map((entry) => [entry.name, entry]));
			const closure = resolveItemGraph([name], (candidate) => byName.get(candidate)).filter((c) => c !== name);

			return text(
				[
					`# ${item.title} (${item.name})`,
					item.description,
					"",
					closure.length > 0 ? `Copies in: ${closure.join(", ")}` : "",
					item.expoDependencies.length > 0 ? `expo install: ${item.expoDependencies.join(" ")}` : "",
					item.dependencies.length > 0 ? `npm: ${item.dependencies.join(" ")}` : "",
					"",
					...item.files.map((file) => `## ${file.namespace}/${file.target}\n\n\`\`\`tsx\n${file.content}\n\`\`\``),
				]
					.filter(Boolean)
					.join("\n")
			);
		}
	);

	server.registerTool(
		"add_components",
		{
			title: "Add components",
			description:
				"Copy components into this project, with their dependencies, rewritten imports and installs. Prefer this over writing the files yourself — it routes native modules through `expo install` so the SDK picks a buildable version. A project with no `native-components.json` is set up first, so this works on a bare Expo app; call `init_project` instead when the layout has to be chosen — a monorepo, or a source directory that is not `src`.",
			inputSchema: {
				names: z.array(z.string()).describe("Component names to add"),
				overwrite: z.boolean().optional().describe("Replace files that differ from the registry"),
				tests: z
					.boolean()
					.optional()
					.describe(
						"Copy each component's tests beside it too, written for the project's test runner (Bun, Jest or Vitest); render tests (`*.render.test.tsx`) come only on Jest, with the test kit and the Jest config set up for them. Omit it to follow `tests.enabled` in native-components.json; true or false overrides that and is saved there. Tests are recorded in the lock and kept current by updates."
					),
				install: z
					.boolean()
					.optional()
					.describe(
						"Run the project's package manager to install what the components need. Defaults to false — the reply lists the commands instead, so you can decide."
					),
			},
		},
		async ({ names, overwrite, tests, install }) => {
			const result = await add(names, {
				cwd: options.cwd,
				ref: options.ref,
				registry: options.registry,
				overwrite,
				tests,
				install: install ?? false,
				yes: true,
				silent: true,
			});

			if (!result) return text(`Nothing was added for: ${names.join(", ")}. Check the names against list_components.`);

			return text(describeAdd(result).join("\n"));
		}
	);

	server.registerTool(
		"check_updates",
		{
			title: "Check for component updates",
			description:
				"Compare the components copied into this project with the registry, without writing anything. Says which files the registry has changed, which the project has edited, and which would conflict. Call this before `update_components`.",
			inputSchema: {
				names: z.array(z.string()).optional().describe("Components to check. Omit for every one in the project."),
			},
		},
		async ({ names }) => {
			const result = await update(names ?? [], {
				cwd: options.cwd,
				ref: options.ref,
				registry: options.registry,
				dryRun: true,
				yes: true,
				silent: true,
				leaveConfig: true,
			});

			return text(describeUpdate(result).join("\n"));
		}
	);

	server.registerTool(
		"update_components",
		{
			title: "Update components",
			description:
				"Bring copied components up to the registry. A file only the registry changed is replaced; a file the project also edited is three-way merged, and where both changed the same lines it is written with git conflict markers (`<<<<<<< local` … `>>>>>>> registry`) for you to resolve. Edits are never discarded. Files with uncommitted changes are skipped unless `force` is set.",
			inputSchema: {
				names: z.array(z.string()).optional().describe("Components to update. Omit for every one in the project."),
				force: z.boolean().optional().describe("Merge into files that have uncommitted changes"),
				prune: z.boolean().optional().describe("Delete untouched files a component no longer has"),
				tests: z
					.boolean()
					.optional()
					.describe(
						"Bring every component's tests along. Omit it to follow `tests.enabled` in native-components.json; true or false overrides that and is saved there. Tests the project already copied are updated either way."
					),
				install: z
					.boolean()
					.optional()
					.describe("Run the package manager for anything the updated components newly need. Defaults to false."),
			},
		},
		async ({ names, force, prune, tests, install }) => {
			const result = await update(names ?? [], {
				cwd: options.cwd,
				ref: options.ref,
				registry: options.registry,
				force,
				prune,
				tests,
				install: install ?? false,
				yes: true,
				silent: true,
				leaveConfig: true,
			});

			return text(describeUpdate(result).join("\n"));
		}
	);

	server.registerTool(
		"init_project",
		{
			title: "Set this project up",
			description:
				"Write `native-components.json`, wrap Metro with Uniwind's transform, point Tailwind at where the components will land, and copy the theme and the root provider in. `add_components` does all of this on its own for a plain app — call this one when the layout is not the default: a monorepo where the components belong to a shared package, or a source directory that is not `src`.",
			inputSchema: {
				src: z.string().optional().describe("Base directory for source files, e.g. `src` or `.`"),
				packageName: z
					.string()
					.optional()
					.describe("Put the components in a shared package with this name, e.g. `@acme/ui`"),
				packagePath: z
					.string()
					.optional()
					.describe("Where that package goes, relative to the workspace root. Defaults to `packages/ui`"),
				force: z.boolean().optional().describe("Rewrite an existing `native-components.json`"),
				overwrite: z
					.boolean()
					.optional()
					.describe(
						"Replace files already here with the registry's. Without it, a file the lock does not record — a theme or a hook the project already had — stops the setup before anything is written, and the reply names it. Ask the user before setting this."
					),
				install: z
					.boolean()
					.optional()
					.describe(
						"Run the project's package manager to install what the theme and provider need. Defaults to false — the reply lists the commands instead."
					),
			},
		},
		async ({ src, packageName, packagePath, force, overwrite, install }) => {
			const result = await init([], {
				cwd: options.cwd,
				ref: options.ref,
				registry: options.registry,
				src,
				packageName,
				packagePath,
				force,
				overwrite,
				install: install ?? false,
				yes: true,
				silent: true,
			});

			const configPath = findConfig(options.cwd);

			return text(
				[
					configPath ? `Set up. ${CONFIG_FILENAME} is at ${configPath}.` : "Nothing was written.",
					...(result ? describeAdd(result) : []),
					"Two things are left, because each is an edit to a file the user owns:",
					"  import the CSS entry as the FIRST statement of the root layout — without it every component renders unstyled, and nothing logs an error",
					"  wrap the app in `<DelacourProvider>` — without it presses stop landing, just as silently",
					"Run check_project once both are done.",
				].join("\n")
			);
		}
	);

	server.registerTool(
		"check_project",
		{
			title: "Check the project setup",
			description:
				"Run the Expo wiring checks: Metro's Uniwind wrapper, the Tailwind `@source` globs, New Architecture, path aliases, GestureHandlerRootView. Use this when a component renders unstyled or does not respond to presses — those failures are silent and this names them.",
			inputSchema: {},
		},
		async () => {
			const configPath = findConfig(options.cwd);
			if (!configPath) return text(`No ${CONFIG_FILENAME} found. Run \`delacour init\` first.`);

			const project = await detectProject((await readConfig(configPath)).app.resolved.root);
			const checks = await runChecks({ cwd: options.cwd, silent: true });

			return text(
				[
					`Expo ${project.expoVersion ?? "not found"}, package manager ${project.packageManager}.`,
					...checks.map((check) =>
						[`${check.status.toUpperCase()}: ${check.name} — ${check.detail}`, check.fix ? `  fix: ${check.fix}` : ""]
							.filter(Boolean)
							.join("\n")
					),
				].join("\n")
			);
		}
	);

	await server.connect(new StdioServerTransport());
}

function text(body: string) {
	return { content: [{ type: "text" as const, text: body }] };
}

/** An update, or a dry run of one, as lines an agent can act on. */
function describeUpdate(result: UpdateResult): string[] {
	const config = describeConfig(result.config);
	const moved = result.files.filter((file) => file.action !== "current" && file.action !== "adopted");

	if (result.files.length === 0) return [...config, "No components from the registry are in this project yet."];
	if (moved.length === 0) return [...config, `Everything matches the registry at ${result.ref}.`];

	const lines = [
		...config,
		result.dryRun ? `An update to ${result.ref} would do this:` : `Updated to ${result.ref}:`,
		...moved.map((file) => `  ${file.action}: ${file.path}${file.note ? ` — ${file.note}` : ""}`),
	];

	if (result.conflicts > 0) {
		lines.push(
			`${result.conflicts} file(s) now hold conflict markers. Open each, keep the right side of every <<<<<<< local / >>>>>>> registry region, and delete the markers.`
		);
	}

	const groups = result.installed ? [] : (result.dependencies?.groups ?? []);
	if (groups.length > 0) {
		lines.push("Not installed. Run from the app:", ...groups.map((group) => `  ${commandLine(group)}`));
	}

	if (result.dependencies) lines.push(...describeStale(result.dependencies));

	for (const entry of result.missing) {
		lines.push(
			`Not added: ${entry.name}, needed by ${entry.neededBy.join(", ")} — the project does not hold it. Ask before calling add_components for it.`
		);
	}

	for (const entry of result.testsLeftOut) {
		lines.push(
			`Tests left out for ${entry.item}: they render ${entry.needs.join(", ")}, which the project does not hold.`
		);
	}

	return lines;
}

/**
 * The config half of an update. A field still to choose is the person's call,
 * not the agent's, so it is named with the parameter that answers it.
 */
function describeConfig(config: UpdateResult["config"]): string[] {
	if (config.kind === "newer") {
		return [`native-components.json is version ${config.version}, newer than this CLI — run delacour@latest.`];
	}
	if (config.kind === "upgraded")
		return [`Brought native-components.json from version ${config.from} to ${config.to}.`];
	if (config.kind !== "pending" || config.fields.length === 0) return [];

	const how: Record<(typeof config.fields)[number], string> = {
		"tests.enabled":
			"`tests.enabled` — ask the user whether to keep component tests, then call `update_components` with `tests`",
		prefix:
			"`prefix` — ask the user what copied components should call the library, then set it in native-components.json and call update_components: it renames the name in every copy, and the app's own imports of the old provider need renaming by hand",
	};

	return [
		`native-components.json is version ${config.from} and predates options this CLI has (version ${config.to}). It was left unchanged:`,
		...config.fields.map((field) => `  ${how[field]}`),
	];
}

/** The packages the workspace catalog holds too low, which no install here puts right. */
function describeStale(dependencies: DependencyPlan): string[] {
	return dependencies.outdated
		.filter((entry) => entry.catalog !== undefined)
		.map((entry) => `Too old, and not installed over: ${describeOutdated(entry)}.`);
}

/**
 * Everything `add` would have printed, which under `--silent` it did not.
 *
 * Left out, an agent copies a component and never learns that it needs a
 * package the project has not got. Shared by `add_components` and
 * `init_project`, because `init` ends in an `add` and owes the same report.
 */
function describeAdd(result: AddResult): string[] {
	const { dependencies } = result;
	const lines = [`Added ${result.items.join(", ")} — ${result.written} files.`];

	const stale = describeStale(dependencies);
	lines.push(...stale);

	if (dependencies.missing.length === 0) {
		if (dependencies.wanted.length > 0 && stale.length === 0)
			lines.push("Every package they need is already installed.");
	} else if (result.installed) {
		lines.push(`Installed: ${dependencies.missing.join(", ")}.`);
	} else {
		lines.push(
			"Not installed. These have to be run from the app before it will build:",
			...dependencies.groups.map((group) => `  ${commandLine(group)}`),
			"Re-run with install: true to have them run for you."
		);
	}

	if (dependencies.groups.some((group) => group.label === "expo install")) {
		lines.push("A native module changed — rebuild the dev client; a JS reload will not pick it up.");
	}

	if (result.keptExports.length > 0) {
		lines.push(
			`The shared package already exports ${result.keptExports.join(", ")}, so those names still reach its own files, not the copied ones.`
		);
	}

	if (result.closedPackage) lines.push(CLOSED_PACKAGE);

	const { renderTests } = result;
	if (renderTests?.skipped) lines.push(renderTests.skipped);
	if (renderTests?.jestConfig?.status === "patched") {
		lines.push(`Set ${renderTests.jestConfig.file} up for the render tests (setup file, resolver, transforms).`);
	}
	if (renderTests?.jestConfig?.status === "manual") {
		lines.push(
			`Could not set the Jest config up for the render tests: ${renderTests.jestConfig.reasons.join(" ")} Merge this in:`,
			renderTests.jestConfig.snippet
		);
	}

	if (result.testScripts?.status === "added") {
		lines.push(`Added ${result.testScripts.scripts.join(", ")} to ${result.testScripts.file} to run the copied tests.`);
	}

	for (const check of result.testSetup.filter((entry) => entry.status === "warn" || entry.status === "fail")) {
		lines.push(
			`The copied tests will not run yet — ${check.name}: ${check.detail}.${check.fix ? ` ${check.fix}` : ""}`
		);
	}

	return lines;
}
