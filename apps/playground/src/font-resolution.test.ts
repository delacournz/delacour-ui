import { beforeAll, describe, expect, mock, test } from "bun:test";
import { createRequire } from "node:module";
import { dirname, join, relative } from "node:path";

type NativePlatform = "android" | "ios";
type FontStyle = { fontFamily?: string; fontWeight?: string | number };

/** The part of Uniwind's transformer Metro calls. */
type Transformer = {
	transform: (
		config: { uniwind: { cssEntryFile: string; dtsFile: string; isExpoProject: boolean } },
		projectRoot: string,
		filePath: string,
		data: Buffer,
		options: { platform: NativePlatform; type: "module"; dev: boolean }
	) => Promise<unknown>;
};

/** Uniwind's native runtime, as `RUNTIME_ENTRY` exports it. */
type Runtime = {
	uniwind: { Uniwind: unknown };
	resolve: (className: string) => FontStyle;
};

const require = createRequire(import.meta.url);

const APP = join(import.meta.dir, "..");
const STYLESHEET = "src/styles/global.css";
const UNIWIND = dirname(require.resolve("uniwind/package.json"));

/** The config the compiled stylesheet loads into, and the store every component reads its styles from. */
const RUNTIME_ENTRY = `
	import { Uniwind } from ${JSON.stringify(join(UNIWIND, "src/core/config/config.native.ts"))};
	import { UniwindStore } from ${JSON.stringify(join(UNIWIND, "src/core/native/index.ts"))};
	export const uniwind = { Uniwind };
	const context = { scopedTheme: null, variables: null, rtl: null };
	export const resolve = (className) => UniwindStore.getStyles(className, undefined, undefined, context).styles;
`;

/** The few React Native values the runtime reads while it loads. */
const reactNative = (platform: NativePlatform) => `
	export const Platform = { OS: "${platform}", isTV: false, constants: { reactNativeVersion: { minor: 88 } } };
	export const Appearance = { getColorScheme: () => "light", setColorScheme() {}, addChangeListener() {} };
	export const Dimensions = { get: () => ({ width: 390, height: 844 }), addEventListener() {} };
	export const PixelRatio = { get: () => 3, getFontScale: () => 1 };
	export const StyleSheet = { hairlineWidth: 1 / 3 };
	export const I18nManager = { isRTL: false };
`;

/** Bundled, not imported, so the stand-in for React Native stays out of every other suite in this process. */
async function loadRuntime(platform: NativePlatform): Promise<Runtime> {
	const modules: Record<string, string> = { "react-native": reactNative(platform), entry: RUNTIME_ENTRY };
	const built = await Bun.build({
		entrypoints: ["entry"],
		target: "bun",
		define: { __DEV__: "false" },
		plugins: [
			{
				name: "uniwind-runtime",
				setup(build) {
					build.onResolve({ filter: /^(entry|react-native)$/ }, ({ path }) => ({ path, namespace: "stub" }));
					build.onLoad({ filter: /.*/, namespace: "stub" }, ({ path }) => ({
						contents: modules[path] ?? "",
						loader: "js",
					}));
				},
			},
		],
	});
	const [output] = built.outputs;
	if (!output) throw new Error("Uniwind's runtime did not bundle");
	const url = URL.createObjectURL(new Blob([await output.text()], { type: "text/javascript" }));
	return (await import(url)) as Runtime;
}

/** The module Uniwind writes for the playground's stylesheet, taken as it is handed to Metro's own worker. */
async function compileStylesheet(platform: NativePlatform): Promise<string> {
	let compiled = "";
	mock.module("metro-transform-worker", () => ({
		transform: async (_config: unknown, _root: string, _file: string, data: Buffer) => {
			compiled = data.toString("utf8");
			return { output: [{ data: {} }] };
		},
	}));
	const { transform } = require(join(dirname(require.resolve("uniwind/metro")), "transformer.cjs")) as Transformer;
	await transform(
		{
			uniwind: {
				cssEntryFile: relative(process.cwd(), join(APP, STYLESHEET)),
				dtsFile: join(APP, "src/uniwind-types.d.ts"),
				isExpoProject: false,
			},
		},
		APP,
		STYLESHEET,
		Buffer.from(""),
		{ platform, type: "module", dev: false }
	);
	return compiled;
}

/**
 * The font a class ends up with on each platform, through Uniwind's own compiler
 * and its own native store rather than the text of the stylesheet.
 *
 * On Android `--font-sans` refers to a name nothing declares, because Uniwind
 * turns that into no `fontFamily` and React Native then keeps the numeric
 * weight. That is how Uniwind behaves, not something it promises: a release that
 * resolved it to a string would draw every medium and semibold label at regular
 * again, with the stylesheet unchanged.
 */
describe("the font Uniwind resolves", () => {
	const runtimes = new Map<NativePlatform, Runtime>();
	const resolve = (platform: NativePlatform, className: string): FontStyle => {
		const runtime = runtimes.get(platform);
		if (!runtime) throw new Error(`no runtime for ${platform}`);
		return runtime.resolve(className);
	};

	beforeAll(async () => {
		for (const platform of ["android", "ios"] as const) {
			const code = await compileStylesheet(platform);
			const runtime = await loadRuntime(platform);
			new Function("require", code)(() => runtime.uniwind);
			runtimes.set(platform, runtime);
		}
	}, 60_000);

	test.each(["font-sans", "font-heading"])("%s has no family on Android, and keeps its weight", (family) => {
		for (const [weight, value] of [
			["font-medium", 500],
			["font-semibold", 600],
		] as const) {
			const style = resolve("android", `${family} ${weight}`);
			expect(style.fontFamily).toBeUndefined();
			expect(Number(style.fontWeight)).toBe(value);
		}
	});

	// Without these, a pipeline that resolved nothing at all would pass the test above.
	test("a family that is named does arrive", () => {
		expect(resolve("android", "font-serif").fontFamily).toBe("serif");
		expect(resolve("android", "font-mono").fontFamily).toBe("monospace");
		expect(resolve("ios", "font-sans").fontFamily).toBe("System");
		expect(resolve("ios", "font-heading").fontFamily).toBe("System");
	});
});
