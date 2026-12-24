import { describe, expect, test } from "bun:test";
import { existsSync, lstatSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";

/**
 * The agent instructions fail silently. A rule whose glob matches nothing never loads, a link to a
 * moved section sends a reader nowhere, and a file that grows past what an agent will follow is still
 * a valid file. Nothing else reports any of the three, so this does.
 */

const ROOT = join(import.meta.dirname, "..");

/** Lines an always-loaded file may hold. Past it, move a topic to `.agents/rules/` with `paths`. */
const ROOT_BUDGET = 200;
const PACKAGE_BUDGET = 400;
/** The skill format's own guidance; longer material goes in a file beside `SKILL.md`. */
const SKILL_BUDGET = 500;

const FILES = Bun.spawnSync(["git", "ls-files", "--cached", "--others", "--exclude-standard"], { cwd: ROOT })
	.stdout.toString()
	.split("\n")
	.filter((file) => file !== "" && existsSync(join(ROOT, file)));

const RULES = FILES.filter((file) => file.startsWith(".agents/rules/") && file.endsWith(".md"));
const SKILLS = FILES.filter((file) => /^\.agents\/skills\/[^/]+\/SKILL\.md$/.test(file));
const PACKAGE_DOCS = FILES.filter((file) => /^(apps|packages)\/[^/]+\/AGENTS\.md$/.test(file));
/** Component docs are left out: they ship to consumers, and `registry:build` checks what they say. */
const LINKED = ["AGENTS.md", "REVIEW.md", ...PACKAGE_DOCS, ...RULES, ...SKILLS];

const read = (file: string): string => readFileSync(join(ROOT, file), "utf-8");
const lineCount = (file: string): number => read(file).trimEnd().split("\n").length;

function frontmatter(file: string): Record<string, unknown> {
	const match = /^---\n([\s\S]*?)\n---\n/.exec(read(file));
	return match?.[1] === undefined ? {} : (Bun.YAML.parse(match[1]) as Record<string, unknown>);
}

/** A document's prose, with fenced blocks and inline code blanked so an example is not read as a link. */
function prose(text: string): string {
	return text.replace(/^\s*(```|~~~)[\s\S]*?^\s*\1/gm, "").replace(/`[^`\n]*`/g, "");
}

/** GitHub's heading slugs, with its `-1` suffix for a repeat. */
function anchors(text: string): Set<string> {
	const slugs = new Set<string>();
	for (const [, title = ""] of text.replace(/^\s*(```|~~~)[\s\S]*?^\s*\1/gm, "").matchAll(/^#{1,6} (.+)$/gm)) {
		const base = title
			.toLowerCase()
			.replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
			.replace(/[^\p{L}\p{N}\s_-]/gu, "")
			.trim()
			.replace(/\s/g, "-");
		let slug = base;
		for (let n = 1; slugs.has(slug); n++) slug = `${base}-${n}`;
		slugs.add(slug);
	}
	return slugs;
}

function brokenLinks(file: string): string[] {
	const broken: string[] = [];
	for (const [, href = ""] of prose(read(file)).matchAll(/\]\(([^)\s]+)\)/g)) {
		if (/^[a-z]+:/i.test(href)) continue;
		const [path = "", anchor] = href.split("#");
		const target = path === "" ? join(ROOT, file) : resolve(ROOT, dirname(file), decodeURIComponent(path));
		if (!existsSync(target)) broken.push(`${file} → ${href}`);
		else if (anchor && statSync(target).isFile() && !anchors(readFileSync(target, "utf-8")).has(anchor)) {
			broken.push(`${file} → ${href} (no such heading)`);
		}
	}
	return broken;
}

describe("agent docs", () => {
	test("every rule names paths, and each glob matches a file in the repository", () => {
		const problems = RULES.flatMap((file) => {
			const { paths } = frontmatter(file);
			if (!Array.isArray(paths) || paths.length === 0) return [`${file} has no paths`];
			return (paths as string[])
				.filter((pattern) => !FILES.some((candidate) => new Bun.Glob(pattern).match(candidate)))
				.map((pattern) => `${file}: ${pattern}`);
		});
		expect(problems).toEqual([]);
	});

	test("every link and heading anchor resolves", () => {
		expect(LINKED.flatMap(brokenLinks)).toEqual([]);
	});

	test("the always-loaded files stay short enough to be followed", () => {
		const over = [
			...["AGENTS.md"].map((file) => ({ file, budget: ROOT_BUDGET })),
			...PACKAGE_DOCS.map((file) => ({ file, budget: PACKAGE_BUDGET })),
			...SKILLS.map((file) => ({ file, budget: SKILL_BUDGET })),
		]
			.filter(({ file, budget }) => lineCount(file) > budget)
			.map(({ file, budget }) => `${file}: ${lineCount(file)} lines, budget ${budget}`);
		expect(over).toEqual([]);
	});

	test("every rule is reachable from an AGENTS.md or another rule, for agents that do not load rules by path", () => {
		const linked = new Set(
			LINKED.flatMap((file) =>
				[...prose(read(file)).matchAll(/\]\(([^)\s#]+)/g)].map(([, href = ""]) =>
					relative(ROOT, resolve(ROOT, dirname(file), href))
				)
			)
		);
		expect(RULES.filter((file) => !linked.has(file))).toEqual([]);
	});

	test("a skill is named for its folder and says when to use it", () => {
		for (const file of SKILLS) {
			const { name, description } = frontmatter(file);
			expect(name).toBe(file.split("/")[2]);
			expect(typeof description === "string" ? description.length : 0).toBeWithin(1, 1537);
		}
	});

	test("each workspace's CLAUDE.md imports its AGENTS.md", () => {
		for (const file of ["AGENTS.md", ...PACKAGE_DOCS]) {
			expect(read(join(dirname(file), "CLAUDE.md"))).toContain("@AGENTS.md");
		}
	});

	test(".claude reads the shared rules and skills through symlinks", () => {
		for (const name of ["rules", "skills"]) expect(lstatSync(join(ROOT, ".claude", name)).isSymbolicLink()).toBe(true);
	});
});
