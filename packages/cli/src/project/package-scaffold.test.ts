import { describe, expect, test } from "bun:test";
import { mergePackageJson, sharedTsconfig } from "./package-scaffold";

const PATHS = {
	ui: "src/components/ui",
	lib: "src/lib",
	hooks: "src/hooks",
	styles: "src/styles",
	icons: "src/lib/icons",
};

const EXPORTS = { "./button": "./src/components/ui/button/index.ts" };

describe("mergePackageJson", () => {
	test("creates a source-only package with no build step", () => {
		const result = mergePackageJson(null, { name: "@acme/ui", exports: EXPORTS, paths: PATHS, peers: [] });

		expect(result.name).toBe("@acme/ui");
		expect(result.type).toBe("module");
		expect(result.private).toBe(true);
		// The package ships raw .tsx — Uniwind's transform has to run in the
		// consuming app's Metro pipeline, so there is nothing to build.
		expect(result.main).toBeUndefined();
		expect(result.types).toBeUndefined();
	});

	test("exports each component, and never a root barrel", () => {
		const result = mergePackageJson(null, { name: "@acme/ui", exports: EXPORTS, paths: PATHS, peers: [] });

		expect(result.exports?.["./button"]).toBe("./src/components/ui/button/index.ts");
		expect(result.exports?.["."]).toBeUndefined();
	});

	test("records native modules as peers, never dependencies", () => {
		const result = mergePackageJson(null, {
			name: "@acme/ui",
			exports: EXPORTS,
			paths: PATHS,
			peers: ["react-native-reanimated", "clsx"],
		});

		expect(result.peerDependencies?.["react-native-reanimated"]).toBe("*");
		expect(result.peerDependencies?.clsx).toBe("*");
		expect(result.dependencies).toBeUndefined();
	});

	test("keeps a name the user already chose", () => {
		const existing = { name: "@theirs/design-system", version: "2.1.0", private: true };
		const result = mergePackageJson(existing, { name: "@acme/ui", exports: EXPORTS, paths: PATHS, peers: [] });

		expect(result.name).toBe("@theirs/design-system");
		expect(result.version).toBe("2.1.0");
	});

	test("leaves fields it does not own alone", () => {
		const existing = { name: "@theirs/ui", scripts: { lint: "biome check ." }, sideEffects: false };
		const result = mergePackageJson(existing, { name: "@acme/ui", exports: EXPORTS, paths: PATHS, peers: [] });

		expect(result.scripts).toEqual({ lint: "biome check ." });
		expect(result.sideEffects).toBe(false);
	});

	test("merges into the exports the package has, so a removed component leaves and theirs stay", () => {
		const existing = {
			name: "@acme/ui",
			exports: { "./gone": "./src/components/ui/gone/index.ts", "./card": "./src/card/index.ts" },
		};
		const result = mergePackageJson(existing, { name: "@acme/ui", exports: EXPORTS, paths: PATHS, peers: [] });

		expect(result.exports).toEqual({ ...EXPORTS, "./card": "./src/card/index.ts" });
	});

	test("keeps a package's main reachable once an exports map would hide it", () => {
		const existing = { name: "@acme/ui", main: "src/index.ts" };
		const result = mergePackageJson(existing, { name: "@acme/ui", exports: EXPORTS, paths: PATHS, peers: [] });

		expect(result.exports).toEqual({ ".": "./src/index.ts", ...EXPORTS });
	});

	test("points at the file main resolves to, and keeps a separate types entry", () => {
		const existing = { name: "@acme/ui", main: "src/index", types: "src/types" };
		const resolveEntry = (path: string) =>
			({ "src/index": "src/index.ts", "src/types": "src/types.d.ts" })[path] ?? null;
		const result = mergePackageJson(existing, {
			name: "@acme/ui",
			exports: EXPORTS,
			paths: PATHS,
			peers: [],
			resolveEntry,
		});

		expect(result.exports["."]).toEqual({ types: "./src/types.d.ts", default: "./src/index.ts" });
	});

	test("gives a Delacour package a peer range an alpha can satisfy", () => {
		const result = mergePackageJson(null, {
			name: "@acme/ui",
			exports: EXPORTS,
			paths: PATHS,
			peers: ["@delacour/react-native-charts", "clsx"],
		});
		// `*` admits no prerelease, so bun would look past the installed alpha
		// and ask npm for a version that does not exist.
		expect(result.peerDependencies?.["@delacour/react-native-charts"]).toBe(">=0.0.0-0");
		expect(result.peerDependencies?.clsx).toBe("*");
	});

	test("does not peer a package the manifest already depends on", () => {
		const existing = { name: "@acme/ui", dependencies: { "@delacour/react-native-charts": "./charts.tgz" } };
		const result = mergePackageJson(existing, {
			name: "@acme/ui",
			exports: EXPORTS,
			paths: PATHS,
			peers: ["@delacour/react-native-charts", "clsx"],
		});
		// bun resolves a peer against the registry even when a dependency on the
		// same name satisfies it, so the pair breaks every install of an
		// unpublished or tarball-installed package.
		expect(result.peerDependencies?.["@delacour/react-native-charts"]).toBeUndefined();
		expect(result.peerDependencies?.clsx).toBe("*");
		expect(result.dependencies?.["@delacour/react-native-charts"]).toBe("./charts.tgz");
	});

	test("keeps a peer the user pinned, rather than loosening it to *", () => {
		const existing = { name: "@acme/ui", peerDependencies: { "react-native-reanimated": "~4.5.0" } };
		const result = mergePackageJson(existing, {
			name: "@acme/ui",
			exports: EXPORTS,
			paths: PATHS,
			peers: ["react-native-reanimated", "clsx"],
		});

		expect(result.peerDependencies?.["react-native-reanimated"]).toBe("~4.5.0");
		expect(result.peerDependencies?.clsx).toBe("*");
	});
});

describe("sharedTsconfig", () => {
	test("is a checking-only config, since the package has no build", () => {
		const config = sharedTsconfig();

		expect(config.compilerOptions.noEmit).toBe(true);
		expect(config.include).toContain("src");
	});
});
