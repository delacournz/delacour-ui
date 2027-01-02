import { describe, expect, test } from "bun:test";
import { convertTheme, detectThemeShape, parseTheme } from "./convert";

const SHADCN = `
:root {
  --radius: 0.625rem;
  --background: oklch(1 0 0);
  --foreground: oklch(0.145 0 0);
  --primary: oklch(0.205 0 0);
  --primary-foreground: oklch(0.985 0 0);
  --destructive: oklch(0.577 0.245 27.325);
  --border: oklch(0.922 0 0);
  --font-sans: Inter, ui-sans-serif, system-ui, sans-serif;
  --shadow-sm: 0 1px 3px 0px hsl(0 0% 0% / 0.10);
}

.dark {
  --background: oklch(0.145 0 0);
  --foreground: oklch(0.985 0 0);
  --primary: oklch(0.922 0 0);
  --primary-foreground: oklch(0.205 0 0);
  --destructive: oklch(0.704 0.191 22.216);
  --border: oklch(1 0 0 / 10%);
}

@theme inline {
  --color-background: var(--background);
  --radius-sm: calc(var(--radius) - 4px);
  --radius-lg: var(--radius);
}
`;

describe("parseTheme", () => {
	test("reads :root as light and .dark as dark", () => {
		const source = parseTheme(SHADCN);

		expect(source.light["--background"]).toBe("oklch(1 0 0)");
		expect(source.dark["--background"]).toBe("oklch(0.145 0 0)");
	});

	test("ignores the @theme inline aliases, which say nothing a theme did not", () => {
		expect(parseTheme(SHADCN).light["--color-background"]).toBeUndefined();
	});

	// Running the command twice must not mangle its own output.
	test("reads a file already in this package's shape", () => {
		const source = parseTheme(`
			@layer theme {
				:root {
					@variant light { --background: oklch(1 0 0); }
					@variant dark { --background: oklch(0.145 0 0); }
				}
			}
		`);

		expect(source.light["--background"]).toBe("oklch(1 0 0)");
		expect(source.dark["--background"]).toBe("oklch(0.145 0 0)");
	});

	test("reads a shadcn registry item's cssVars", () => {
		const source = parseTheme(
			JSON.stringify({
				name: "t",
				cssVars: { light: { background: "oklch(1 0 0)" }, dark: { background: "oklch(0 0 0)" } },
			})
		);

		expect(source.light["--background"]).toBe("oklch(1 0 0)");
		expect(source.dark["--background"]).toBe("oklch(0 0 0)");
	});

	test("survives comments and nested blocks", () => {
		const source = parseTheme(`
			/* --background: NOT-THIS; */
			:root { --background: oklch(1 0 0); }
			.dark { --background: oklch(0 0 0); }
		`);

		expect(source.light["--background"]).toBe("oklch(1 0 0)");
	});

	test("throws when it finds no palette at all", () => {
		expect(() => parseTheme("body { color: red; }")).toThrow();
	});
});

describe("convertTheme", () => {
	const result = convertTheme(parseTheme(SHADCN));

	test("wraps the palette in the variants Uniwind actually reads", () => {
		expect(result.css).toContain("@variant light {");
		expect(result.css).toContain("@variant dark {");
		expect(result.css).not.toContain(".dark {");
	});

	test("carries the source's own values through untouched", () => {
		expect(result.css).toContain("--destructive: oklch(0.577 0.245 27.325);");
		expect(result.css).toContain("--destructive: oklch(0.704 0.191 22.216);");
		expect(result.carried).toContain("--destructive");
	});

	test("aliases every colour so a utility exists for it", () => {
		expect(result.css).toContain("--color-destructive: var(--destructive);");
		expect(result.css).toContain("--color-background: var(--background);");
	});

	// `--radius` is a length, not a colour: aliasing it into the colour
	// namespace would mint a `bg-radius` and no `rounded-*` at all.
	test("leaves a scalar out of the colour namespace", () => {
		expect(result.css).not.toContain("--color-radius:");
		expect(result.css).toContain("--radius: 0.625rem;");
	});

	test("fills in the tokens this package needs and shadcn does not name", () => {
		for (const token of ["--elevated", "--tertiary", "--overlay", "--success", "--destructive-soft"]) {
			expect(result.derived).toContain(token);
			expect(result.css).toContain(`${token}:`);
		}
	});

	test("derives a soft tint from the source's own colour, not from a default", () => {
		expect(result.css).toContain("--destructive-soft: color-mix(in oklch, var(--destructive) 8%, var(--background));");
	});

	// Uniwind refuses to build a theme declaring a variable the other one does
	// not — and a shadcn theme routinely omits from `.dark` what it set in `:root`.
	test("declares the same names in both variants", () => {
		const block = (variant: string) => {
			const start = result.css.indexOf(`@variant ${variant} {`);
			return result.css.slice(start, result.css.indexOf("\n\t\t}", start));
		};
		const light = block("light");
		const dark = block("dark");
		const names = (block: string) => [...block.matchAll(/^\s*(--[\w-]+):/gm)].map(([, name]) => name).sort();

		expect(names(light)).toEqual(names(dark));
	});

	test("takes the first family out of a font stack, and says so", () => {
		expect(result.css).toContain('--font-sans: "Inter";');
		expect(result.warnings.join(" ")).toContain("--font-sans");
	});

	test("splits the platform defaults when a stack names no real family", () => {
		const generic = convertTheme(
			parseTheme(
				":root { --background: oklch(1 0 0); --font-mono: ui-monospace, monospace; }\n.dark { --background: oklch(0 0 0); }"
			)
		);

		expect(generic.css).toContain('--font-mono: "Menlo";');
		expect(generic.css).toContain('--font-mono: "monospace";');
	});

	describe("Android's body and heading faces", () => {
		const PALETTE = ":root { --background: oklch(1 0 0); }\n.dark { --background: oklch(0 0 0); }";
		const android = (css: string) => css.split("@variant android {")[1]?.split("}")[0] ?? "";
		const ios = (css: string) => css.split("@variant ios {")[1]?.split("}")[0] ?? "";
		const plain = convertTheme(parseTheme(PALETTE)).css;

		// A quoted reference would be a family of that name, which is the bug again.
		test("name no family when the theme names none, so numeric weights draw", () => {
			expect(android(plain)).toContain("--font-sans: var(--font-platform-default);");
			expect(android(plain)).toContain("--font-heading: var(--font-platform-default);");
			expect(ios(plain)).toContain('--font-sans: "System";');
			expect(ios(plain)).toContain('--font-heading: "System";');
			expect(plain).not.toContain("sans-serif");
		});

		test("survive being read back", () => {
			expect(convertTheme(parseTheme(plain)).css).toBe(plain);
		});

		test("replace the generic family an earlier version wrote", () => {
			const earlier = plain.replaceAll("var(--font-platform-default)", '"sans-serif"');
			expect(convertTheme(parseTheme(earlier)).css).toBe(plain);
		});

		test("take a family the theme does name", () => {
			expect(android(result.css)).toContain('--font-sans: "Inter";');
			expect(android(result.css)).toContain("--font-heading: var(--font-platform-default);");
		});
	});

	// The corner scale here is derived from `--radius` alone; carrying a
	// source's own steps would fight `tokens.css` and pin them at one size.
	test("drops a source's derived radius steps and keeps --radius", () => {
		expect(result.css).not.toContain("--radius-sm:");
		expect(result.css).not.toContain("--radius-lg:");
		expect(result.warnings.join(" ")).toContain("--radius-sm");
	});

	test("carries a shadow through for a consumer's own use", () => {
		expect(result.css).toContain("--shadow-sm: 0 1px 3px 0px hsl(0 0% 0% / 0.10);");
		expect(result.css).toContain("--shadow-sm: var(--shadow-sm);");
	});

	test("is idempotent — converting its own output changes nothing", () => {
		expect(convertTheme(parseTheme(result.css)).css).toBe(result.css);
	});
});

describe("a source missing something the palette needs", () => {
	// A derived token is an expression over the source's own colours. Pointed at
	// a name the source never declared it resolves to nothing, and the component
	// painting with it draws nothing — in one theme, silently.
	test("says which names nothing declares", () => {
		const result = convertTheme(
			parseTheme(":root { --background: oklch(1 0 0); }\n.dark { --background: oklch(0 0 0); }")
		);

		const warning = result.warnings.join(" ");
		expect(warning).toContain("--destructive");
		expect(warning).toContain("--muted-foreground");
	});

	test("says nothing when the source is complete", () => {
		const complete = convertTheme(parseTheme(SHADCN));
		expect(complete.warnings.join(" ")).not.toContain("nothing declares");
	});
});

/**
 * shadcn's current `globals.css` — the shape `npx shadcn init` writes today.
 * It declares no `--destructive-foreground` (the web component uses `text-white`)
 * and no shadow scale, and five components here paint with the first.
 */
const SHADCN_V4 = `
:root {
  --background: oklch(1 0 0);
  --foreground: oklch(0.145 0 0);
  --card: oklch(1 0 0);
  --card-foreground: oklch(0.145 0 0);
  --primary: oklch(0.205 0 0);
  --primary-foreground: oklch(0.985 0 0);
  --secondary: oklch(0.97 0 0);
  --secondary-foreground: oklch(0.205 0 0);
  --muted: oklch(0.97 0 0);
  --muted-foreground: oklch(0.556 0 0);
  --destructive: oklch(0.577 0.245 27.325);
  --border: oklch(0.922 0 0);
  --radius: 0.625rem;
}

.dark {
  --background: oklch(0.145 0 0);
  --foreground: oklch(0.985 0 0);
  --card: oklch(0.205 0 0);
  --card-foreground: oklch(0.985 0 0);
  --primary: oklch(0.922 0 0);
  --primary-foreground: oklch(0.205 0 0);
  --secondary: oklch(0.269 0 0);
  --secondary-foreground: oklch(0.985 0 0);
  --muted: oklch(0.269 0 0);
  --muted-foreground: oklch(0.708 0 0);
  --destructive: oklch(0.704 0.191 22.216);
  --border: oklch(1 0 0 / 10%);
}
`;

describe("a shadcn v4 file, which names less than this package paints with", () => {
	const result = convertTheme(parseTheme(SHADCN_V4));
	const light = variant(result.css, "light");
	const dark = variant(result.css, "dark");

	test("fills in --destructive-foreground, which shadcn v4 dropped", () => {
		expect(light["--destructive-foreground"]).toBe("oklch(0.985 0 0)");
		// Dark ink in dark: shadcn's dark red is light, and white on it is 2.8:1.
		expect(dark["--destructive-foreground"]).toBe("oklch(0.205 0 0)");
		expect(result.css).toContain("--color-destructive-foreground: var(--destructive-foreground);");
		expect(result.derived).toContain("--destructive-foreground");
	});

	test("keeps a source's own --destructive-foreground", () => {
		const own = convertTheme(parseTheme(`${SHADCN_V4}\n:root { --destructive-foreground: oklch(1 0 0); }`));
		expect(variant(own.css, "light")["--destructive-foreground"]).toBe("oklch(1 0 0)");
		expect(own.derived).not.toContain("--destructive-foreground");
	});

	test("fills in the shadow scale so a consumer's shadow-md resolves", () => {
		for (const step of ["2xs", "xs", "sm", "md", "lg", "xl", "2xl"]) {
			expect(light[`--shadow-${step}`]).toBeDefined();
			expect(dark[`--shadow-${step}`]).toBe(light[`--shadow-${step}`]);
			expect(result.css).toContain(`--shadow-${step}: var(--shadow-${step});`);
		}
		expect(light["--shadow"]).toBeDefined();
		expect(result.css).not.toContain("--color-shadow");
	});

	test("lifts elevated to the card in light, the way theme.css does", () => {
		expect(light["--elevated"]).toBe("var(--card)");
	});

	test("warns about nothing — every derivation lands on a declared token", () => {
		expect(result.warnings).toEqual([]);
	});
});

describe("detectThemeShape", () => {
	test("recognises this package's own shape", () => {
		expect(detectThemeShape(convertTheme(parseTheme(SHADCN)).css)).toBe("native");
	});

	test("recognises shadcn's :root / .dark shape", () => {
		expect(detectThemeShape(SHADCN)).toBe("shadcn");
		expect(detectThemeShape(SHADCN_V4)).toBe("shadcn");
	});

	test("recognises a shadcn registry item", () => {
		expect(
			detectThemeShape(JSON.stringify({ cssVars: { light: { primary: "red" }, dark: { primary: "blue" } } }))
		).toBe("shadcn");
	});

	test("calls a file with no palette unknown", () => {
		expect(detectThemeShape("/* nothing here */")).toBe("unknown");
		expect(detectThemeShape("@theme { --radius: 1rem; }")).toBe("unknown");
	});
});

/** `--name: value` pairs directly inside `@variant <name>`, keyed with the `--`. */
function variant(css: string, name: string): Record<string, string> {
	const start = css.indexOf(`@variant ${name} {`);
	if (start < 0) return {};
	let depth = 0;
	let index = css.indexOf("{", start);
	const from = index + 1;
	for (; index < css.length; index += 1) {
		if (css[index] === "{") depth += 1;
		if (css[index] === "}") {
			depth -= 1;
			if (depth === 0) break;
		}
	}
	const out: Record<string, string> = {};
	for (const [, key, value] of css.slice(from, index).matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) {
		out[key as string] = (value as string).trim();
	}
	return out;
}
