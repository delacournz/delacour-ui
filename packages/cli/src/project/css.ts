import { dirname, relative, resolve, sep } from "node:path";
import { NAMESPACES, type Namespace } from "../registry/namespaces";

/**
 * Wires the copied styles into the app's Tailwind entry.
 *
 * Two things have to happen and only one of them is obvious. The `@import`
 * pulls in the tokens and the theme. The `@source` lines are what make the
 * classes inside the copied components survive a production build: Tailwind
 * scans source text, and a class it never saw is a class it never compiled.
 *
 * The paths are computed from where the files actually landed, which resolves
 * the symlink trap on its own. In a monorepo the components live in a package
 * that Bun links into `node_modules`, and Tailwind's scanner does not follow
 * symlinks — a `@source` pointing at the linked copy silently contributes
 * nothing, and the components render unstyled in release and fine in dev. The
 * comment in `apps/playground/src/styles/global.css` is this bug, already paid
 * for once.
 */

const START = "/* delacour:start — managed by `delacour init`, edit outside this block */";
const END = "/* delacour:end */";

export type StylesBlockContext = {
	/** Absolute path to the app's Tailwind entry. */
	cssPath: string;
	/** Absolute destination directory per namespace. */
	directories: Record<Namespace, string>;
};

/**
 * The managed block: one import for the theme, one source glob per directory
 * holding copied code.
 */
export function buildStylesBlock(context: StylesBlockContext): string {
	const from = dirname(context.cssPath);
	const lines = [START, `@import "${toSpecifier(from, `${context.directories.styles}/index.css`)}";`, ""];

	// Deduplicated because `icons` sits inside `lib` by default, and a nested
	// glob adds nothing but noise to the file.
	const scanned = new Set(
		NAMESPACES.filter((namespace) => namespace !== "styles").map((namespace) => context.directories[namespace])
	);

	for (const directory of [...scanned].sort()) {
		if ([...scanned].some((other) => other !== directory && isInside(directory, other))) continue;
		lines.push(`@source "${toSpecifier(from, directory)}";`);
	}

	lines.push(END);
	return lines.join("\n");
}

export type PatchResult = {
	content: string;
	changed: boolean;
};

/**
 * Writes the block into an existing entry, or creates one.
 *
 * The block opens with an `@import`, and CSS takes one only above the rules —
 * so it goes straight after the last import the entry already has, rather than
 * at the end of the file.
 *
 * Bounded by markers so a second `init` replaces the block rather than
 * appending a second copy, and so everything a developer adds around it is left
 * alone. It stays where it is unless something it may not follow is above it,
 * which is where an older version of this CLI put it.
 */
export function patchGlobalCss(existing: string | null, block: string): PatchResult {
	if (existing === null) return { content: insertBlock(DEFAULT_ENTRY, block), changed: true };

	const start = existing.indexOf(START);
	const end = existing.indexOf(END);

	if (start !== -1 && end > start) {
		const before = existing.slice(0, start);
		const after = existing.slice(end + END.length);
		const content = canFollow(before)
			? `${before}${block}${after}`
			: insertBlock(`${before.trimEnd()}\n${after.trim() === "" ? "" : `\n${after.trimStart()}`}`, block);
		return { content, changed: content !== existing };
	}

	return { content: insertBlock(existing, block), changed: true };
}

function insertBlock(css: string, block: string): string {
	const at = afterImports(css);
	const head = css.slice(0, at);
	const tail = css.slice(at).trimStart();
	// An import may close the file without its semicolon, and nothing may follow it then.
	const closed = head === "" || /[;/]\s*$/.test(head) ? head : `${head.trimEnd()};`;

	return `${closed === "" ? "" : `${closed}\n\n`}${block}\n${tail === "" ? "" : `\n${tail}`}`;
}

/** Whether an `@import` is still valid after `css`: nothing past its imports but comments and `@layer` order. */
function canFollow(css: string): boolean {
	let index = afterImports(css);

	while (true) {
		index = skipTrivia(css, index);
		if (index >= css.length) return true;

		const statement = readStatement(css, index);
		if (statement.block || statement.keyword !== "layer") return false;
		index = statement.end;
	}
}

/**
 * The offset past the last `@import` above the first rule — or past `@charset`,
 * which nothing may precede, or `0`.
 *
 * Read statement by statement rather than searched for, because an import
 * inside a comment, a string or a rule is not one. `@source` and the other
 * bodiless at-rules are stepped over: `@import "uniwind"` is as often below an
 * `@source` as above it.
 */
function afterImports(css: string): number {
	let last = 0;
	let index = skipTrivia(css, 0);

	while (index < css.length) {
		const statement = readStatement(css, index);
		if (statement.block) break;
		if (statement.keyword === "import" || statement.keyword === "charset") last = statement.end;
		index = skipTrivia(css, statement.end);
	}

	// A comment on the import's own line is about the import, so it stays with it.
	const trailing = last === 0 ? null : /^(?:[ \t]*\/\*[^\n]*?\*\/)+(?=[ \t]*(?:\r?\n|$))/.exec(css.slice(last));
	return last + (trailing?.[0].length ?? 0);
}

type Statement = {
	/** `import` for `@import`, or `null` for a statement that is not an at-rule. */
	keyword: string | null;
	/** It opens a `{`, so it is a rule. `end` is then the brace. */
	block: boolean;
	end: number;
};

function readStatement(css: string, start: number): Statement {
	const keyword = /^@([\w-]+)/.exec(css.slice(start, start + 64))?.[1]?.toLowerCase() ?? null;
	let parens = 0;
	let index = start;

	while (index < css.length) {
		const character = css[index] as string;

		if (character === '"' || character === "'") {
			index = endOfString(css, index);
			continue;
		}
		// `//` inside `url(https://…)` is not a comment, and neither is `/*` there.
		if (parens === 0 && css.startsWith("/*", index)) {
			index = endOfComment(css, index);
			continue;
		}
		if (character === "(") parens += 1;
		if (character === ")") parens = Math.max(0, parens - 1);
		if (parens === 0 && character === ";") return { keyword, block: false, end: index + 1 };
		if (parens === 0 && character === "{") return { keyword, block: true, end: index };
		index += 1;
	}

	return { keyword, block: false, end: css.length };
}

function skipTrivia(css: string, start: number): number {
	let index = start;

	while (index < css.length) {
		if (css.startsWith("/*", index)) index = endOfComment(css, index);
		else if (/\s/.test(css[index] as string)) index += 1;
		else break;
	}

	return index;
}

function endOfComment(css: string, start: number): number {
	const close = css.indexOf("*/", start + 2);
	return close === -1 ? css.length : close + 2;
}

function endOfString(css: string, start: number): number {
	const quote = css[start];
	let index = start + 1;

	while (index < css.length && css[index] !== quote) index += css[index] === "\\" ? 2 : 1;
	return Math.min(index + 1, css.length);
}

const DEFAULT_ENTRY = `@import "tailwindcss";
@import "uniwind";

@source "../**/*.{ts,tsx}";
`;

/**
 * The directories a Tailwind entry actually scans.
 *
 * Read back rather than assumed, because this is the check that matters: a
 * `@source` that does not cover where the components landed produces a build
 * with no error and no styles. Only directory sources are returned — a glob
 * like `../**\/*.{ts,tsx}` is reduced to the directory it starts from, which is
 * what decides coverage.
 */
export function parseSources(css: string, cssPath: string): string[] {
	const from = dirname(cssPath);
	const sources: string[] = [];

	for (const match of css.matchAll(/@source\s+(?:not\s+)?["']([^"']+)["']/g)) {
		const value = match[1] as string;
		if (value.startsWith("inline(")) continue;

		const wildcard = value.search(/[*?[]/);
		const directory = wildcard === -1 ? value : value.slice(0, wildcard);
		sources.push(resolve(from, directory));
	}

	return sources;
}

/** Whether any source directory contains `directory`. */
export function isCovered(directory: string, sources: readonly string[]): boolean {
	return sources.some((source) => {
		const suffix = relative(source, directory);
		return suffix === "" || !suffix.startsWith("..");
	});
}

/** A path Tailwind can resolve from the entry file, always POSIX and always relative. */
function toSpecifier(from: string, target: string): string {
	const path = toPosix(relative(from, target));
	return path.startsWith(".") ? path : `./${path}`;
}

function isInside(directory: string, parent: string): boolean {
	const suffix = relative(parent, directory);
	return suffix !== "" && !suffix.startsWith("..");
}

function toPosix(path: string): string {
	return sep === "/" ? path : path.split(sep).join("/");
}
