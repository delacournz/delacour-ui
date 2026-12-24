# cli — The `delacour` CLI

Copies `@delacour/react-native-ui`'s source into a consumer's Expo project, the way shadcn/ui does for
the web. Published to npm as **`delacour`**; the registry it reads is committed at the repository
root and served from `raw.githubusercontent.com`, and what it serves is the library's own source
rather than a copy of it.

Human-facing docs are `README.md` here and `/docs/native/cli` on the site. This file is the part
an agent needs: what the pieces are, and which decisions are load-bearing.

## Where the detail lives

| Working on | Read |
| --- | --- |
| The program, a command, telemetry, the release channel | [program.md](../../.agents/rules/cli/program.md) |
| Detecting and patching a consumer's project (`init`, `add`) | [project-setup.md](../../.agents/rules/cli/project-setup.md) |
| The lock file, `update` and `diff` | [lock-and-update.md](../../.agents/rules/cli/lock-and-update.md) |
| How tests and Markdown are copied and rewritten | [copied-tests.md](../../.agents/rules/cli/copied-tests.md) |
| The test levels and `verify:expo` | [verify.md](../../.agents/rules/cli/verify.md) |

## Commands

```bash
bun run registry:build   # rebuild /registry from packages/react-native-ui
bun run verify:expo      # scaffold a real Expo app, add everything, typecheck it
bun run build            # bundle dist/index.js with tsdown
bun run build:check      # assert the bundle stayed small and executable
bun run typecheck        # bun check --no-script (src and scripts)
bun run check            # Biome
bun test                 # unit + end-to-end against the local registry
```

To try this tree's CLI in another app before pushing, link it from the repository root:

```bash
bun run cli:link      # <bun bin>/delacour becomes a shim running this tree's src/index.ts
bun run cli:status    # which `delacour` is on PATH, and whether it is this tree
bun run cli:unlink    # put back what was there
```

The link is a source shim, the way warden's is: `exec bun <tree>/packages/cli/src/index.ts`, so
nothing is built and an edit is live on the next run. It also exports `DELACOUR_REGISTRY` as this
tree's `registry/`, which `resolveRegistrySource` reads when neither `--registry` nor the config
names a registry — so a linked `add` copies **this branch's** components, as they will ship once it
merges, rather than `main`'s. Rebuild the registry (`bun run registry:build`) after changing a
component, or the linked CLI copies the last build. `DELACOUR_REGISTRY= delacour …` (empty) runs the
linked source against the published registry instead. The lock records the ref as `main` for a local
registry, so treat an app linked this way as a scratch app, not one to `update` later from npm.
A linked CLI reports `0.0.0-dev`, which installs Delacour packages from `latest`.

The shim goes where `bun add -g delacour` puts the published CLI (`$BUN_INSTALL_BIN`, else
`~/.bun/bin`), and `cli:link` prints a warning when another `delacour` comes first on PATH. The
entry it replaces — a published install, another worktree's shim, or nothing — is snapshotted first
into `.delacour-link.json` beside it, a real file moved aside rather than deleted, and `cli:unlink`
restores that. The snapshot is machine-wide, not per worktree, and a second `cli:link` keeps the
first one: what is on disk by then is a shim, not what the user had. `cli:link` used to be `bun link`
over a built `dist/`; both commands undo a link made that way first (`restoreBunLink`).

## The eight rules

1. **`src/index.ts` must never reach `scan-imports.ts`.** It imports the whole of `typescript-6` (the TypeScript 6 compiler API, aliased because TypeScript 7 does not export one — see [dependencies.md](../../.agents/rules/repo/dependencies.md)) —
   about ten megabytes — to read type-only imports out of the library's source. That runs at
   *registry build* time, in this repository. If an entry-point module ever imports it, every
   `bunx delacour` pays for it. `scripts/check-bundle.ts` asserts the compiler is absent from the
   bundle, and `prepublishOnly` runs it.

2. **`Bun.Transpiler` cannot scan these imports.** It reports what survives transpilation, so a
   type-only import is simply absent. Every component's `index.ts` re-exports its prop types with
   `export type { … } from "./x.types"`, and a scanner that cannot see those lines drops files
   from the item and ships a component that does not compile. Use `scanImports`.

3. **`paths` and `aliases` are different things.** `paths` is where a file lands; `aliases` is what
   other files import it as. They coincide only when the project has path aliases, and Metro reads
   `tsconfig` paths only with `experiments.tsconfigPaths` on. A namespace with no alias gets a
   relative import computed from the disk layout, which always resolves. **Aliases are read from
   `tsconfig.json` and never written to it.**

4. **`registry/` is build output and is excluded from Biome.** The pre-commit hook runs
   `biome check --write` on staged files and re-stages them, which would reformat the registry the
   builder had just written — permanent drift, and a CI check that could never pass. The exclusion
   is in the root `biome.jsonc`. It is JSON and nothing else: no `.tsx` lives under `registry/`, so
   the library's source is linted and formatted exactly once, where it is written.

5. **The builder throws rather than guesses.** A component with no `ITEM_META`, an npm import with
   no `PACKAGE_INSTALL` entry, a relative import resolving to nothing — each fails the build. The
   alternative for the second one is defaulting to the package manager, which is how a native
   module gets installed at a version the SDK cannot build. That failure surfaces at someone
   else's linker rather than here.

6. **An item references the library's own source; it does not carry a copy.** `r/button.json`
   names `packages/react-native-ui/src/components/button/button.tsx`, and the client fetches it — from
   the same ref the item came from, so the two can never disagree. shadcn inlines `content`
   instead, which is why their registry diffs are unreadable; copying the source into
   `registry/files/**`, which this used to do, was readable but duplicated the library two hundred
   files at a time. `registryFileSchema` *rejects* an inlined `content` rather than ignoring it, so
   a shadcn-shaped item fails with a message instead of 404ing halfway through a copy. `LoadedItem`
   is the hydrated shape — `client.loadItem()` produces it, and `planFiles` takes nothing else.

7. **What a copy used to carry, `rewrites` carries.** The library imports its neighbours by
   relative path and the consumer picks their own layout, so each file entry lists the specifiers
   to swap — `{ "from": "../icon", "to": "@registry/ui/icon" }` — and `client.loadItem()` applies
   them before `transform.ts` resolves the placeholder to the consumer's alias. The builder
   computes the list *and asserts that applying it reproduces, byte for byte, the file it
   canonicalised*; a specifier quoted somewhere other than an import fails the build rather than
   reaching a stranger's repository. `rewrites[].to` must parse as a placeholder, so the one field
   that edits a fetched file cannot be used to splice arbitrary source into someone's project.

8. **Nothing a consumer receives cites Bun or a file the registry does not ship.** A copy lands in
   a project on npm, pnpm, yarn or bun, and a plain `add` copies no `*.test.ts`,
   `*.test-helpers.ts` or `*.fixtures.ts` — they reach a project only under `add --tests` — so
   `bun test`, `bunx`, `tokens.test.ts` or a playground `*.e2e.ts` in a copied file names a toolchain and a file that are not there, and an agent reading
   the copy takes it at its word. `registry/ship.ts` holds both halves:

   - **`shipContent`** strips a component `AGENTS.md` at add time, in `client.loadItem` after the
     rewrites — so `add`, `update`, `view` and the MCP server receive the same text and the lock
     hashes it. It removes every `<!-- registry:omit -->` … `<!-- /registry:omit -->` span (whole
     lines when the markers sit alone on theirs, an exact cut otherwise; unbalanced or nested markers
     throw), and every table row whose first cell is a backticked file a plain `add` does not copy.
     The Files tables therefore keep listing tests in this repository, where `src/docs.test.ts` wants them, and
     list the folder as it lands in the copy.
   - **`findUnshippableReferences`** is run by the builder over the shipped text of every file —
     Markdown, `.ts`, `.tsx`, `.css`, every test excepted — and any hit fails `registry:build` with
     every offence listed at once. `build.test.ts` holds the same guard over what `loadItem` delivers.

   The fix for a hit is to state the invariant rather than what checks it — "pure, so it is
   unit-testable", not "reachable from `bun test`". A pointer that is genuinely maintainer-only (which
   test pins a rule, a `bun run previews` capture command) goes inside an omit span in the
   `AGENTS.md`; source comments have no omit span, so they are rewritten. The rule is about shipped
   text only: this file, the package `AGENTS.md` and every script keep using Bun.

   The same rule holds for what the CLI prints: a command is spelled for the detected package
   manager (`installCommands`, `expoCommand` in `project/package-manager.ts`), never as a bare `npx`
   or `bunx`.

## Adding a component to the registry

Nothing to write by hand except metadata. See the **The registry** section of
`packages/react-native-ui/AGENTS.md`: add an `ITEM_META` entry, classify any new npm import in
`PACKAGE_INSTALL`, then `bun run registry:build` and commit `registry/`. The rebuild touches item
JSON only — the component's `.tsx` appears in the diff once, where you wrote it.

**`ITEM_META.registryDependencies` is for a pairing no import records.** The graph is derived from
imports, so it misses an item every documented use needs but no file imports — `section-rail` is
driven by `useScrollSections` from the caller's side and never imports it. Naming the edge there
adds it to the derived ones, so `add section-rail` brings the hook. Anything an import already
records stays out of it.

## Testing

`bun test` runs the unit suites and an end-to-end pass over a fixture, offline. `bun run verify:expo`
scaffolds a real Expo app and catches what a fixture cannot; run it after a change to `init`, `add`, the
registry builder or a copied file. Levels, flags and the harness: [verify.md](../../.agents/rules/cli/verify.md).
