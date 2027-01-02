import { describe, expect, test } from "bun:test";
import { catalogsOf, parseYamlCatalogs, resolveCatalogSpec } from "./catalogs";

describe("catalogsOf", () => {
	test("reads Bun's catalogs from under workspaces", () => {
		const manifest = {
			workspaces: { packages: ["apps/*"], catalog: { cn: "^0.4.0" }, catalogs: { next: { cn: "^0.5.0" } } },
		};

		expect(catalogsOf(manifest, [])).toEqual({ default: { cn: "^0.4.0" }, named: { next: { cn: "^0.5.0" } } });
	});

	test("reads them from the top level of package.json, where Bun takes them too", () => {
		expect(catalogsOf({ workspaces: ["apps/*"], catalog: { cn: "^0.4.0" } }, []).default).toEqual({ cn: "^0.4.0" });
	});

	test("reads pnpm's and Yarn's from the YAML beside it", () => {
		expect(catalogsOf({}, ["catalog:\n  cn: ^0.4.0\n"]).default).toEqual({ cn: "^0.4.0" });
	});

	test("is empty with no manifest and no catalog", () => {
		expect(catalogsOf(null, [])).toEqual({ default: {}, named: {} });
	});
});

describe("parseYamlCatalogs", () => {
	test("reads quotes, comments and scoped names, and nothing outside the two keys", () => {
		const yaml = [
			"packages:",
			"  - 'apps/*'",
			"",
			"# shared versions",
			"catalog:",
			"  react: 19.3.0 # pinned",
			"",
			"  '@acme/icons': \"^2.0.0\"",
			"catalogs:",
			"  legacy:",
			"    react: ^18.0.0",
			"  next:",
			"    react: ^20.0.0",
			"overrides:",
			"  cn: 1.0.0",
			"",
		].join("\r\n");

		expect(parseYamlCatalogs(yaml)).toEqual({
			default: { react: "19.3.0", "@acme/icons": "^2.0.0" },
			named: { legacy: { react: "^18.0.0" }, next: { react: "^20.0.0" } },
		});
	});
});

describe("resolveCatalogSpec", () => {
	const catalogs = { default: { cn: "^0.4.0" }, named: { next: { cn: "^0.5.0" } } };

	test("follows a bare catalog:, a named one, and pnpm's name for the bare one", () => {
		expect(resolveCatalogSpec("cn", "catalog:", catalogs)).toBe("^0.4.0");
		expect(resolveCatalogSpec("cn", "catalog:default", catalogs)).toBe("^0.4.0");
		expect(resolveCatalogSpec("cn", "catalog:next", catalogs)).toBe("^0.5.0");
	});

	test("finds a default catalog declared by name", () => {
		expect(resolveCatalogSpec("cn", "catalog:", { default: {}, named: { default: { cn: "^0.4.0" } } })).toBe("^0.4.0");
	});

	test("is null for an entry that is not there, and for a spec that is not a catalog's", () => {
		expect(resolveCatalogSpec("react", "catalog:", catalogs)).toBeNull();
		expect(resolveCatalogSpec("cn", "catalog:gone", catalogs)).toBeNull();
		expect(resolveCatalogSpec("cn", "^0.4.0", catalogs)).toBeNull();
	});
});
