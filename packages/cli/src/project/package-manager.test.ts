import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { PACKAGE_INSTALL } from "../registry/config";
import {
	belowRange,
	commandLine,
	expoCommand,
	type InstallGroup,
	installCommands,
	missingPackages,
	NPM_RANGES,
	narrowRequest,
	packageChoices,
	peerRange,
	planDependencies,
} from "./package-manager";

const NONE = { dependencies: [], devDependencies: [], expoDependencies: [] };

describe("installCommands", () => {
	test("routes native modules through expo install so the SDK picks the version", () => {
		const groups = installCommands({
			...NONE,
			packageManager: "bun",
			expoDependencies: ["react-native-reanimated", "react-native-svg"],
		});

		expect(groups).toHaveLength(1);
		expect(groups[0]?.command).toBe("bunx");
		expect(groups[0]?.args).toEqual(["expo", "install", "react-native-reanimated", "react-native-svg"]);
	});

	test("uses each package manager's own way of running the local expo CLI", () => {
		const forManager = (packageManager: "bun" | "pnpm" | "yarn" | "npm") =>
			installCommands({ ...NONE, packageManager, expoDependencies: ["react-native-svg"] })[0];

		expect(forManager("npm")?.command).toBe("npx");
		expect(forManager("pnpm")?.command).toBe("pnpm");
		expect(forManager("yarn")?.command).toBe("yarn");
	});

	test("installs plain packages with the project's package manager", () => {
		const groups = installCommands({ ...NONE, packageManager: "npm", dependencies: ["clsx"] });

		expect(groups[0]?.command).toBe("npm");
		expect(groups[0]?.args).toEqual(["install", "clsx"]);
	});

	test("passes the right dev flag per package manager", () => {
		const forManager = (packageManager: "bun" | "pnpm" | "yarn" | "npm") =>
			installCommands({ ...NONE, packageManager, devDependencies: ["typescript"] })[0]?.args;

		expect(forManager("bun")).toEqual(["add", "--dev", "typescript"]);
		expect(forManager("npm")).toEqual(["install", "--save-dev", "typescript"]);
		expect(forManager("pnpm")).toEqual(["add", "--save-dev", "typescript"]);
	});

	test("emits one group per route, expo first", () => {
		const groups = installCommands({
			packageManager: "bun",
			expoDependencies: ["uniwind"],
			dependencies: ["clsx"],
			devDependencies: ["typescript"],
		});

		expect(groups.map((group) => group.label)).toEqual(["expo install", "bun add", "bun add --dev"]);
	});

	test("emits nothing when there is nothing to install", () => {
		expect(installCommands({ ...NONE, packageManager: "bun" })).toEqual([]);
	});
});

describe("missingPackages", () => {
	const packageJson = { dependencies: { clsx: "^2.0.0" }, devDependencies: { typescript: "^5.0.0" } };

	test("skips what the project already has, in either list", () => {
		expect(missingPackages(packageJson, ["clsx", "typescript", "tailwind-merge"])).toEqual(["tailwind-merge"]);
	});

	test("treats a project with no package.json as having nothing", () => {
		expect(missingPackages(null, ["clsx"])).toEqual(["clsx"]);
	});
});

describe("belowRange", () => {
	test("an exact or caret version under the required major is below it", () => {
		expect(belowRange("3.3.1", "^4.0.0")).toBe(true);
		expect(belowRange("^3.2.0", "^4.0.0")).toBe(true);
		expect(belowRange("~3.3.1", "^4.0.0")).toBe(true);
	});

	test("a version inside the range, or above it, is not", () => {
		expect(belowRange("4.1.0", "^4.0.0")).toBe(false);
		expect(belowRange("^4.0.0", "^4.0.0")).toBe(false);
		expect(belowRange("5.0.0", "^4.0.0")).toBe(false);
		expect(belowRange("^4", "^4")).toBe(false);
	});

	test("a 0.x range is bounded by its minor", () => {
		expect(belowRange("0.4.9", "^0.5.0")).toBe(true);
		expect(belowRange("^0.5.2", "^0.5.0")).toBe(false);
	});

	test("an older patch in the same major is below the floor", () => {
		expect(belowRange("3.5.0", "^3.6.0")).toBe(true);
	});

	test("a spec it cannot read as a version is left alone", () => {
		for (const declared of ["catalog:", "workspace:*", "*", "latest", "github:owner/repo", "file:../x"]) {
			expect(belowRange(declared, "^4.0.0")).toBe(false);
		}
	});
});

describe("planDependencies", () => {
	const packageJson = {
		dependencies: { "react-native-reanimated": "~4.5.1" },
		devDependencies: { typescript: "^5.0.0" },
	};

	test("commands cover only what is missing, and the rest is reported as satisfied", () => {
		const plan = planDependencies(
			{
				packageManager: "bun",
				expoDependencies: ["react-native-reanimated", "react-native-teleport"],
				dependencies: ["tailwind-variants"],
				devDependencies: ["typescript"],
			},
			packageJson
		);

		expect(plan.groups.map((group) => group.packages)).toEqual([["react-native-teleport"], ["tailwind-variants"]]);
		expect(plan.satisfied).toEqual(["react-native-reanimated", "typescript"]);
		expect(plan.missing).toEqual(["react-native-teleport", "tailwind-variants"]);
	});

	test("a package declared below the library's range is planned again at that range, and reported as outdated", () => {
		const plan = planDependencies(
			{ packageManager: "yarn", expoDependencies: [], dependencies: ["tailwind-variants", "cn"], devDependencies: [] },
			{ dependencies: { "tailwind-variants": "3.3.1", cn: "^0.5.0" } }
		);

		expect(plan.missing).toEqual(["tailwind-variants"]);
		expect(plan.satisfied).toEqual(["cn"]);
		expect(plan.outdated).toEqual([{ name: "tailwind-variants", declared: "3.3.1", required: "^4.0.0" }]);
		expect(plan.groups[0]?.args).toContain("tailwind-variants@^4.0.0");
	});

	test("a package wanted by two routes is reported once", () => {
		const plan = planDependencies(
			{ packageManager: "bun", expoDependencies: ["uniwind"], dependencies: ["uniwind"], devDependencies: [] },
			null
		);

		expect(plan.wanted).toEqual(["uniwind"]);
	});

	test("nothing missing means no commands and nothing to run", () => {
		const plan = planDependencies(
			{ packageManager: "bun", expoDependencies: ["react-native-reanimated"], dependencies: [], devDependencies: [] },
			packageJson
		);

		expect(plan.groups).toEqual([]);
		expect(plan.missing).toEqual([]);
		expect(plan.satisfied).toEqual(["react-native-reanimated"]);
	});
});

describe("every package the registry can ask for", () => {
	const names = Object.keys(PACKAGE_INSTALL);
	const routed = (kind: string) => names.filter((name) => PACKAGE_INSTALL[name] === kind);
	const request = {
		expoDependencies: routed("expo"),
		dependencies: routed("npm"),
		devDependencies: routed("dev"),
	};
	const wanted = Object.values(request).flat();

	test.each(["bun", "npm", "pnpm", "yarn"] as const)("is in a command when it is missing, on %s", (packageManager) => {
		const plan = planDependencies({ ...request, packageManager }, {});

		expect(wanted).toContain("@legendapp/list");
		expect(plan.missing).toEqual([...new Set(wanted)].sort());
		expect(plan.groups.flatMap((group) => group.packages).sort()).toEqual(plan.missing);
	});
});

describe("planDependencies, against a workspace catalog", () => {
	const request = {
		packageManager: "bun",
		expoDependencies: [],
		dependencies: ["tailwind-variants", "cn"],
		devDependencies: [],
	} as const;
	const packageJson = { dependencies: { "tailwind-variants": "catalog:", cn: "catalog:ui" } };
	const older = { default: { "tailwind-variants": "3.3.1" }, named: { ui: { cn: "^0.5.0" } } };

	test("a catalog version below the range is outdated, not satisfied", () => {
		const plan = planDependencies(request, packageJson, older);

		expect(plan.outdated).toEqual([
			{ name: "tailwind-variants", declared: "3.3.1", required: "^4.0.0", catalog: "catalog:" },
		]);
		expect(plan.satisfied).toEqual(["cn"]);
	});

	test("it is not installed over, since that would swap the app's catalog: for a range of its own", () => {
		const plan = planDependencies(request, packageJson, older);

		expect(plan.missing).toEqual([]);
		expect(plan.groups).toEqual([]);
	});

	test("a catalog version inside the range is satisfied", () => {
		const plan = planDependencies(request, packageJson, {
			default: { "tailwind-variants": "^4.1.0" },
			named: { ui: { cn: "0.5.2" } },
		});

		expect(plan.satisfied).toEqual(["cn", "tailwind-variants"]);
		expect(plan.outdated).toEqual([]);
	});

	test("an entry the catalog does not hold is left alone, as a tag is", () => {
		const plan = planDependencies(request, packageJson, { default: {}, named: {} });
		expect(plan.satisfied).toEqual(["cn", "tailwind-variants"]);
	});
});

describe("commandLine", () => {
	test("renders a group as the line a user could paste", () => {
		const [group] = installCommands({ ...NONE, packageManager: "pnpm", expoDependencies: ["react-native-svg"] });

		expect(commandLine(group as InstallGroup)).toBe("pnpm expo install react-native-svg");
	});
});

describe("channel dist tags", () => {
	test("peers a Delacour package with a range both an alpha and a stable satisfy", () => {
		expect(peerRange("@delacour/react-native-charts")).toBe(">=0.0.0-0");
		expect(peerRange("@delacour/react-native-bottom-sheet")).toBe(">=0.0.0-0");
		expect(peerRange("clsx")).toBe("*");
	});

	test("installs Delacour packages from the alpha tag when the CLI is an alpha build", () => {
		// An alpha CLI reads a registry that may name APIs only an alpha package has.
		const [group] = installCommands({
			...NONE,
			packageManager: "bun",
			dependencies: ["@delacour/react-native-charts"],
			channel: "alpha",
		});

		expect(commandLine(group as InstallGroup)).toBe("bun add @delacour/react-native-charts@alpha");
	});

	test("leaves every other package untagged", () => {
		const [group] = installCommands({
			...NONE,
			packageManager: "bun",
			dependencies: ["clsx", "@delacour/react-native-charts"],
			channel: "alpha",
		});

		expect(commandLine(group as InstallGroup)).toBe("bun add clsx @delacour/react-native-charts@alpha");
	});

	test("installs untagged from latest when the CLI is a stable build", () => {
		const [group] = installCommands({
			...NONE,
			packageManager: "bun",
			dependencies: ["@delacour/react-native-charts"],
			channel: "latest",
		});

		expect(commandLine(group as InstallGroup)).toBe("bun add @delacour/react-native-charts");
	});

	test("tags the args but not the packages, so the satisfied check still matches", () => {
		// `missingPackages` compares bare names against the project's own
		// package.json. A tagged spec there would never match and the CLI would
		// offer to reinstall a package the project already has, on every run.
		const plan = planDependencies(
			{
				packageManager: "bun",
				expoDependencies: [],
				dependencies: ["@delacour/react-native-charts"],
				devDependencies: [],
				channel: "alpha",
			},
			{ dependencies: { "@delacour/react-native-charts": "^0.1.0" } }
		);

		expect(plan.satisfied).toEqual(["@delacour/react-native-charts"]);
		expect(plan.missing).toEqual([]);
	});
});

describe("expoCommand", () => {
	// Printed advice is copied into a terminal, so it is spelled for the
	// project's own package manager rather than for npm.
	test.each([
		["npm", "npx expo run:ios"],
		["pnpm", "pnpm expo run:ios"],
		["yarn", "yarn expo run:ios"],
		["bun", "bunx expo run:ios"],
	] as const)("spells an Expo CLI call for %s", (packageManager, expected) => {
		expect(expoCommand(packageManager, ["run:ios"])).toBe(expected);
	});

	test("matches the runner installCommands uses for expo install", () => {
		const [group] = installCommands({ ...NONE, packageManager: "pnpm", expoDependencies: ["uniwind"] });

		expect(expoCommand("pnpm", ["install", "uniwind"])).toBe(commandLine(group as InstallGroup));
	});
});

/**
 * A plain package installed untagged takes npm's newest major. tailwind-variants
 * 4.0.0 landed and every copied component that used `twMergeConfig` broke in
 * someone else's app, so the npm packages the library depends on install at
 * the range the library itself declares.
 */
describe("NPM_RANGES", () => {
	const library = JSON.parse(
		readFileSync(join(import.meta.dir, "../../../react-native-ui/package.json"), "utf-8")
	) as Record<string, Record<string, string> | undefined>;
	const declared = { ...library.devDependencies, ...library.peerDependencies, ...library.dependencies };

	test("pins every plain npm package the library declares, at the library's range", () => {
		const npm = Object.entries(PACKAGE_INSTALL)
			.filter(([name, install]) => install === "npm" && !name.startsWith("@delacour/") && declared[name])
			.map(([name]) => name);

		expect(npm.length).toBeGreaterThan(0);
		for (const name of npm) expect([name, NPM_RANGES[name]]).toEqual([name, declared[name]]);
	});

	test("installs a pinned package at its range, and reports it by bare name", () => {
		const groups = installCommands({ ...NONE, packageManager: "bun", dependencies: ["tailwind-variants", "clsx"] });

		expect(groups[0]?.args).toEqual(["add", `tailwind-variants@${NPM_RANGES["tailwind-variants"]}`, "clsx"]);
		expect(groups[0]?.packages).toEqual(["tailwind-variants", "clsx"]);
	});

	test("declares a shared package's peer at the pinned range rather than *", () => {
		expect(peerRange("tailwind-variants")).toBe(NPM_RANGES["tailwind-variants"]);
		expect(peerRange("clsx")).toBe("*");
	});
});

describe("packageChoices", () => {
	const items = [
		{ name: "carousel", expoDependencies: ["react-native-teleport"], dependencies: [], devDependencies: [] },
		{ name: "icon", expoDependencies: [], dependencies: ["@central-icons-react-native/round"], devDependencies: [] },
		{ name: "test-kit", expoDependencies: [], dependencies: [], devDependencies: ["@jest/globals"] },
		{ name: "sheet", expoDependencies: ["react-native-teleport"], dependencies: [], devDependencies: [] },
	];

	test("one choice per missing package, naming its route and the components that need it", () => {
		const plan = planDependencies(
			{
				...NONE,
				packageManager: "yarn",
				expoDependencies: ["react-native-teleport"],
				dependencies: ["@central-icons-react-native/round"],
				devDependencies: ["@jest/globals"],
			},
			null
		);

		expect(packageChoices(plan, items)).toEqual([
			{ name: "react-native-teleport", route: "expo install", neededBy: ["carousel", "sheet"] },
			{ name: "@central-icons-react-native/round", route: "yarn add", neededBy: ["icon"] },
			{ name: "@jest/globals", route: "yarn add --dev", neededBy: ["test-kit"] },
		]);
	});
});

describe("narrowRequest", () => {
	test("keeps only the chosen packages, on the route each came by", () => {
		const request = {
			packageManager: "bun" as const,
			expoDependencies: ["react-native-teleport", "react-native-svg"],
			dependencies: ["cn"],
			devDependencies: ["@jest/globals"],
		};

		expect(narrowRequest(request, new Set(["react-native-svg", "@jest/globals"]))).toEqual({
			packageManager: "bun",
			expoDependencies: ["react-native-svg"],
			dependencies: [],
			devDependencies: ["@jest/globals"],
		});
	});
});
