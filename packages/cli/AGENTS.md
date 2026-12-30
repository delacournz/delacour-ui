# cli — The `delacour` CLI

Copies `@delacour/react-native-ui`'s source into a consumer's Expo project, the way shadcn/ui does for
the web. Published to npm as **`delacour`**; the registry it reads is committed at the repository
root and served from `raw.githubusercontent.com`, and what it serves is the library's own source
rather than a copy of it.

Human-facing docs are `README.md` here and `/docs/native/cli` on the site. This file is the part
an agent needs: what the pieces are, and which decisions are load-bearing.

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

## Directory structure

```
src/
├── index.ts              the shebang and the parse, and nothing else
├── program.ts            commander wiring, and the one place a failure becomes a message
├── version.ts            CLI_VERSION, baked in at build time — program.ts and telemetry/client.ts read it
├── commands/             init, add, update, browse (list/search/view/info), diff, doctor, theme, mcp, skills, telemetry
│   └── manifest.ts       the command surface as data — read at test time only
├── telemetry/            anonymous usage telemetry — see "Telemetry" below
│   ├── client.ts         the one instance: product, version, channel, TELEMETRY_HOST, TELEMETRY_DOCS_URL
│   ├── properties.ts     what a `command` event may say, as pure filters (flags, components, registry kind, error kind)
│   └── tracker.ts        begin (notice, snapshot) and finish (record, bounded flush) around one command
├── lock/                 native-components.lock.json — schema.ts (zod), lock.ts (read, write, amend), hash.ts
├── update/               what an update means, with no I/O of its own beyond reading
│   ├── classify.ts       three texts and a lock entry → what happened to one file (pure)
│   ├── decide.ts         that, plus the flags → what is done about it (pure)
│   ├── select.ts         which components an update changes, for the picker, and narrowing to a choice (pure)
│   └── plan.ts           every file in scope, classified; registry clients are injected
├── config/               native-components.json — schema.ts (zod, CONFIG_VERSION), resolve.ts (nearest-wins walk),
│                         upgrade.ts (which new fields an older config is asked about — pure)
├── project/              everything that reads or patches a consumer's project
│   ├── detect.ts         package manager, Expo SDK, workspace root, app root, tsconfig paths
│   ├── aliases.ts        tsconfig paths → an import prefix per namespace
│   ├── css.ts            the managed @source block, and reading it back for doctor
│   ├── metro.ts          wrapping the export with withUniwindConfig
│   ├── catalogs.ts       what a workspace's `catalog:` versions stand for
│   ├── package-manager.ts  the expo install / pm add split, and NPM_RANGES (plain packages at the library's range)
│   ├── jsonc.ts          tsconfig.json is JSONC and usually has comments
│   ├── css-entry.ts      the Tailwind entry an app already has
│   ├── root-layout.ts    where the app mounts everything, and what to put there
│   ├── write-files.ts    plan every file before writing any of it
│   ├── installed.ts      which registry items are on disk, from the index alone
│   ├── formatter.ts      find and run the project's own Biome or Prettier, over stdin
│   ├── biome.ts          what the project's own Biome says about the copied files, for doctor
│   ├── git.ts            whether a file has changes git has not got
│   ├── exports-map.ts, package-scaffold.ts, shared-package.ts   the shared-package layout
│   └── uniwind-env.ts    the type-shim constants
├── registry/             the registry, both halves
│   ├── classify.ts       a source path → which item, which namespace, which target
│   ├── canonicalise.ts   imports → @registry/* placeholders   (build time)
│   ├── scan-imports.ts   TypeScript's preProcessFile           (build time)
│   ├── build.ts, write.ts, cli.ts, config.ts                   (build time)
│   ├── rewrite.ts        the specifier list an item ships, and applying it
│   ├── ship.ts           what a copy leaves out, and the guard on what it keeps (both halves)
│   ├── transform.ts      @registry/* → the consumer's aliases  (add time)
│   ├── prefix.ts         DelacourUI / DelacourProvider → the config's `prefix` (add time)
│   ├── client.ts         fetch + ETag cache + zod validation   (add time)
│   │                     also holds the file-fetch concurrency cap
│   ├── resolve.ts        the dependency closure
│   ├── source.ts, namespaces.ts, schema.ts
└── ui/                   output.ts (all printing), diff.ts (the line diff), merge.ts (the three-way merge),
                          normalise.ts (is this difference only layout?)

The theme converter is NOT here. `@delacour/design-system/convert` owns it — see that package's
`AGENTS.md` — and `tsdown` bundles it into `dist/`.

scripts/
├── verify-expo.ts        the integration script
├── verify/               harness (scaffold, run), checks (the assertions), render (bundle, boot)
├── link.ts               cli:link / cli:unlink / cli:status — a source shim on PATH, reading this tree's registry
├── link/                 state.ts: the shim, and snapshotting / restoring what it replaced (tested)
└── check-bundle.ts       prepublish guard
```

## The eight rules

1. **`src/index.ts` must never reach `scan-imports.ts`.** It imports the whole of `typescript-6` (the TypeScript 6 compiler API, aliased because TypeScript 7 does not export one — see the root `AGENTS.md`, Dependency versions) —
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

`bun test` is unit tests plus an end-to-end pass over a fixture, all offline. It runs the real
builder against the real `packages/react-native-ui`, not a copy of the conventions — the point of
deriving the registry is that the two cannot diverge.

`bun run verify:expo` is the one that catches what a fixture cannot. A fixture has no
`node_modules`, so an import naming an uninstalled package looks exactly like one naming an
installed package. It scaffolds a real Expo app, installs Uniwind and Tailwind, runs `init` against
the stock Metro config so the *patch* path is exercised, adds every item, and typechecks.

One thing it does not take from npm: a workspace package a registry item depends on.
`chart` installs `@delacour/react-native-charts` and `bottom-sheet` installs
`@delacour/react-native-bottom-sheet`, and `scripts/verify/harness.ts` packs each of those with
`bun pm pack` and adds the tarball to the project between `init` and `add`, so `add` sees the
dependency declared and installs nothing for it. A tarball rather than a link, deliberately: the
pack is what a consumer receives — `files`, `exports`, no dev dependencies — so a type package
missing from `dependencies` fails this run instead of a reader's `tsc`. Add a package to
`WORKSPACE_PACKAGES` there when a new item takes a dependency on one.

The monorepo layout adds one rule to `mergePackageJson`: a package the shared manifest already
depends on is not recorded as a peer as well. bun resolves a peer against the registry even when
a dependency on the same name satisfies it, so a peer on an unpublished or tarball-installed
package fails every later install in the workspace — inside `expo install`, which never named it.
A peer on a Delacour package is written as `>=0.0.0-0` rather than `*`, since `*` admits no
prerelease and an alpha app installs `x.y.z-alpha.N`; the range admits a stable version too, so it
holds on either line.

| Level | Proves |
| --- | --- |
| `--no-install` | The right files land, with the right imports. Offline, seconds. |
| *(default)* | Every import resolves and every type lines up. |
| `--bundle` | Metro resolves every module and **Uniwind compiles every class**. |
| `--simulator` | The components render on a device. Needs a Mac with Xcode. |
| `--tests <runner>` | Every copied suite passes under `bun`, `jest` or `vitest`, set up the way the docs say. Combines with any level. |

`--tests` sets the package the tests land in up on the runner before `add` reads it — `jest-expo` at
the scaffold's SDK and nothing else, or a `vitest.config.ts` mapping the project's `tsconfig` paths —
then runs `add --all --tests`, runs the suites, and fails unless every suite the lock records ran and
none failed. A runner that matched no files passes everything it found, which is why the count is
checked as well. The expected suites are runner-aware (`copiedSuites(root, runner)`): the Jest leg
expects the `*.render.test.tsx` suites too, and fails if none were copied; the Bun and Vitest legs
expect none and fail if any were. The Jest leg's manifest deliberately carries **no** `setupFiles`,
`resolver` or `transformIgnorePatterns` — the CLI's Jest config writer (see
[Render tests](#render-tests-are-jests-alone)) has to add them, and that is what the leg proves. Under it `doctor`'s **Test runner** and **Jest
transforms** must pass, not merely warn. `signoff/tests` runs all three runners whenever the library, an engine, the CLI or the registry changes.

The scaffold's `typescript` follows Expo's template (`~6.0.3` on SDK 58). It is the consumer's
compiler, so it decides what "every type lines up" means — and its speed: on 5.9 the app's `tsc`
took six minutes, four of them in `input.variants.ts`'s compound variants; on 6.0 it takes seconds.

`--layout monorepo` runs the whole thing again with the components in a shared package the app
imports by name. That layout has wiring the standalone one does not — a workspace link, an
`exports` map, Metro's resolver — and none of it is exercised by the first, which is how the
shared-package path shipped broken.

<!-- Two traps the monorepo layout exists to catch. -->
Both were found by building it, and both are silent:

- **`uniwind-env.d.ts` must be loadable by the app.** It is one triple-slash reference, so it only
  works from inside the app's own `tsconfig` include — a copy beside the components in a package
  never joins the app's program, and every `className` becomes a type error naming neither cause.
  `init` writes a second copy into the app; `doctor` fails without it.
- **A Bun workspace needs `linker = "hoisted"`.** The default isolated layout puts packages under
  `node_modules/.bun/…`, so the package and the app resolve React Native at different realpaths and
  `ComponentRef<typeof Animated.View>` collapses to `never`. The harness writes a `bunfig.toml`;
  the repository root carries the same file for the same reason.

The app is built at `.verify/app` — gitignored and outside the workspace globs. The default run
removes it afterwards, `node_modules` and all; `--keep` retains it and makes the next run take
seconds rather than two minutes, and `--fresh` discards what a previous `--keep` left. `--dir <path>`
builds somewhere else instead, with the CLI bundle, the packed engines and Bun's install cache
beside it (`<path>.cli`, `<path>.packages`, `<path>.cache`) rather than in `dist`, a shared folder and
`~/.bun/install/cache` — so runs with different directories share nothing they write and can run at
once, which is how `signoff/tests` runs its three runners. The cache is the one that bites: two runs
adding the same engine tarball into Bun's shared cache at once both hung on its lock at no CPU. `--max-workers <n>` caps the Jest or Vitest pool under `--tests` — a count or a percentage — so those three, each defaulting to nearly every core, do not starve one another into Jest's 5 s timeout.

<!-- Cleaning up means all of it. -->
An earlier version kept `node_modules` through cleanup, on the theory that it was only a cache.
That left half a gigabyte inside a directory emptied of everything else — worse than either
cleaning up or not, and invisible because the directory looked bare. Living inside the monorepo costs
one thing: `doctor`'s duplicate-native-module check warns, because the repository root holds the
same packages. Do not "fix" that by contorting `doctor` for the harness's benefit — the warning is
accurate for where the app sits, and the guard that matters reads only the app's own
`node_modules`.

`--bundle` is the level worth understanding: `tsc` says nothing about `className`, because Uniwind
compiles it in a Metro transform, and a class the scanner never saw is dropped with nothing logged.

<!-- `--all` is components, not everything. -->
`add --all` adds `registry:ui` items and their closure, matching shadcn's convention. Items nothing
depends on — the `expo` navigation theme and its two helpers — are reachable only by name, which is
why `verify:expo` names them explicitly rather than trusting `--all` to cover the registry.

## Gotchas

### The lock records the registry's text, never what is on disk

`native-components.lock.json` holds one entry per copied file: the ref it came from and a hash of
the text **as the registry served it**, after the alias transform and before anyone's formatter or
edits. `add` writes it; `update` reads it, and it is the only thing that lets `update` tell a
user's edit from an upstream change.

This reverses a decision this package used to document — "a lockfile would be one more thing to
drift from reality". It still is not the list of what is installed: `installedItems` reads the disk
for that, and a project with no lock is a supported state, not a broken one. What the lock adds is
the one fact the disk cannot hold, which is where a file started.

Four things follow, and each is easy to undo by accident:

- **After a merge, the entry is the hash of the registry's new text, not of the merged file.** The
  hash names the base the *next* update starts from. Hash what was written and every merged or
  formatted file reads as "edited" forever, with a base nobody can fetch.
- **The hash is the fast path and the safety check at once.** A local file that still hashes to its
  entry was never touched, so most files are settled with no fetch. And a base re-fetched from
  `ref` is only used if *it* hashes to the entry — `--ref develop` records a branch, the branch
  moves, and merging from the wrong base would silently revert upstream work.
  `classify` returns `untracked: base-unavailable` instead, and the file is left alone.
- **A commit pins the library's text, not what the CLI did to it.** A CLI from before `shipContent`
  wrote each `AGENTS.md` whole, so the same commit served through today's CLI hashes differently and
  every doc such a project edited came back `base-unavailable`. `fetchBase` therefore also offers a
  Markdown file as an older CLI served it — rewrites applied, nothing stripped — and keeps whichever
  candidate matches the hash. The hash still decides, so a moved branch gains nothing. Change what a
  copy strips again and the same thing recurs: add that era's text as a candidate there.
- **No file content is stored.** Rule 6 is what makes that possible: an item names the library's
  source at a commit, so `ref` is enough to fetch the base again.

### `update` never picks a side

A file both sides changed is merged by line (`ui/merge.ts`, over `node-diff3`). Where they changed
the same lines the file is written with git's conflict markers and the command exits `1`. An edit is
never overwritten, a file is deleted only under `--prune` and only if it was never edited, and a
file that already holds markers is not merged into a second time. `--overwrite` on `add` remains the
one flag that takes the registry's copy wholesale, and it is the user who has to type it.

**A clean merge that adds one line twice is a conflict.** Line by line, the project adding
`accessibilityLabel,` to a destructure and the registry adding the same line three lines lower are
two unrelated insertions, so both were taken — a duplicate parameter, reported `merged`, that no
longer parsed. `merge3` now counts each line both sides added (a line with no word in it — `}`, `);`,
a blank — is not counted), and when the clean result holds one more often than either side, it
writes the span between their common prefix and suffix as a single conflict instead.

**The one question it asks is asked afterwards, and never answers itself.** A file copied before the
lock existed that differs from the registry has no base, so the run skips it. With a TTY, `update`
then asks about the files it skipped — leave, merge from a ref the reader types, or replace — and
the answer is a *second pass* (`runUpdate` again, with `base` or `replaceUntracked` filled in), not a
new code path: by then everything else is current, so only those files move. Three things keep that
from eroding the rule above:

- **`replaceUntracked` is not a flag and must not become one.** It is set only by a person choosing
  it from a list whose default is "leave". Under `--yes`, `--json`, a pipe and every MCP call
  `output.interactive` is false, nothing is asked, and the files stay skipped.
- **A replacement goes through `unsafeToMerge` like a merge does.** It drops an edit, so a file with
  uncommitted changes is confirmed separately, default no.
- **Escape means leave.** The first pass has already been applied and reported; there is nothing
  left to cancel, so the prompt does not throw `CancelledError`.

**Which components to take is asked before anything is written.** A bare `update` at a terminal
lists every component with a file to update, add, merge, conflict or delete (`update/select.ts`:
`componentChanges`, `describeChange`, with `+/−` counted from the base — or the file, if untouched —
to the new text) and offers a multiselect, all ticked. `onlySelected` turns every unchosen change
into `skipped: not selected`, which writes nothing and records nothing, so the next run offers it
again. Not asked when names are passed, under `--dry-run`, or when `output.interactive` is false —
those take every change, as before. Escape chooses none. The second, untracked pass reuses the
first pass's choice (`UpdateOptions.selected`) rather than asking again.

**`update` never adds an item the project does not hold, unless it is new.** `planUpdate` scopes
the walk to what the lock and the disk hold (`held`). A held item's dependency outside that set is
added only when the item did not have it at the ref its lock entry names (`dependenciesWhenCopied`)
— the registry introduced it, so the update needs it. One the item already had was removed on
purpose (a project that swapped the central icon set for Lucide deletes `icons`), so it lands in
`plan.missing`, is printed with the `add` command, and is offered **unticked** in the picker; ticking
one re-plans with `include`. Unknown — no lock entry, the ref gone — reads as "already had". Tests
are scoped the same way: `withTests(item, runner, parts)` folds an item's logic or render suites
only when every component they render is held (`test-kit` excepted), and the rest are reported as
`testsLeftOut`. Without this, turning tests on pulled `checkbox`, `slider` and `switch` in as whole
components because `field`'s render test renders them.

`UpdateClients.askUntracked` is the seam `test/update.test.ts` answers through, for the same reason
the registry clients are injected: a prompt cannot be driven offline.

Merging into a file with uncommitted changes is refused without `--force` when there is no one to
ask — that is every MCP call, so `update_components` takes `force` explicitly.

### The consumer's formatter runs on the registry's side, not on theirs

A project that formats its files has changed every line of every copy. `project/formatter.ts` finds
the Biome or Prettier the project configures, resolves the binary from **their** `node_modules`, and
pipes the registry's base and new text through it on stdin with the destination path as the file
name — so their config and overrides apply, and nothing is written to be formatted. `classify` then
compares and merges in the project's own style, and writes the update in it.

It never downloads a formatter: a different version formats differently, and that difference would
read as an edit in every file. With none installed, `ui/normalise.ts` decides "only layout
changed" instead. That function is allowed to be wrong in one direction only — the inside of a
string is compared exactly, so a changed class list is always an edit, and anything it is unsure of
is merged rather than replaced.

Biome has no Markdown formatter and exits non-zero when asked, and every component ships an
`AGENTS.md`. `HANDLES` is the list of extensions each formatter is handed; a file outside it is
compared as it is.

### `planUpdate` takes its registry clients as arguments

The base of a file lives at another ref, and a registry read from a local path has no refs — the
directory is the whole address. So `update(names, options, clients?)` accepts
`{ target, baseClient }`, the command builds real ones, and `test/update.test.ts` passes two
directories built on the fly as `v1` and `v2`. Do not "simplify" this by having `plan.ts` call
`createRegistryClient` itself: the merge path would then be untestable offline.

`diff` prints that same plan (`readPlan`), so the command that reports and the command that writes
cannot disagree.

### `--install` and `--no-install` are both declared, on purpose

Commander only applies a default to a `--no-` option declared **alone**. Declaring the pair leaves
the value `undefined` when neither is passed, and that third state is the whole design: unset means
ask when there is a TTY, and install nothing when there is not. Delete `--install` and the default
silently becomes `true` again — every script, CI job and MCP call starts running the user's package
manager unprompted. `src/index.ts` declares `--install` first for the same reason.

`add` therefore always prints what the components need and only sometimes installs it. The report
is `reportDependencies`, built from `planDependencies` in `project/package-manager.ts`, which is
pure and tested. The decision is `choosePackagesToInstall` in `commands/add.ts`: `--install` takes
every missing package, `--no-install` none, a TTY gets a multiselect (`packageChoices`, all ticked,
`required: false`) and anything else none. Only the chosen ones are installed —
`planDependencies(narrowRequest(request, chosen))` — and the declined ones are printed as commands.
`update` reuses it through `settleDependencies`, and `UpdateClients.choosePackages` is the test seam.

### An existing Tailwind entry is adopted, never duplicated

The entry is decided in one place, in this order:

1. **`cssEntryFile` off a wrapped `metro.config.js`** — `readUniwindPaths`. Metro compiles the file
   it names and no other.
2. **A Tailwind entry already on disk** — `findTailwindEntry`, a `.css` importing `tailwindcss`,
   shallowest first. This is every app that ran `bun add uniwind tailwindcss`, wrote a `global.css`
   and stopped.
3. The default, `<src>/styles/global.css`.

Writing a second entry is the failure all of this prevents, and it is silent: Tailwind compiles the
file holding the `@source` globs, the app imports the one without them, every component renders
unstyled, and `doctor` reports that nothing imports the entry it was told about. Both fixture apps
under `test/fixtures/` cover a branch of it.

The managed block opens with an `@import`, so `patchGlobalCss` puts it after the entry's last import
above the first rule, never at the end of the file: CSS allows no import below a rule, and Biome fails the
file for it. `afterImports` reads the entry statement by statement, because an `@import` in a comment, a
string or a rule is not one. A block an older CLI appended below a rule or an `@source` is moved on the next
`init --force`; one that is already valid stays put, so imports of the project's own below it keep their order.

### `init` plans before it writes, and stops at a file that is not its own

The inner `add` ran with `overwrite: true`, so `init` in a package that already had a `theme.css` or a hook
of the same name replaced it without a word. `add` is now two steps — `planCopy` (fetch, resolve, compare;
writes nothing) and `applyCopy` — and `init` takes the first against a config it has resolved in memory
(`resolveProjectConfig`), before the config, Metro or the CSS entry is touched. `settleExistingFiles` then
reads each differing file off the **lock**:

| On disk | `init` |
| --- | --- |
| not in the lock | the project's own: ask at a terminal, else throw `ExistingFilesError` with nothing written |
| in the lock, hash matches | an older copy: refreshed |
| in the lock, edited | kept, and listed — `init --force` used to reset an edited `theme.css` |

`--overwrite` replaces all three. It throws rather than returning `null` so a script exits non-zero and an
MCP reply carries the file names. Do not move a write above `planCopy`: a half-set-up package answers
the next `init` with "already exists".

### A shared package's `exports` are merged, and only generated entries are removed

`mergeExports` keeps everything the package had — conditions, patterns, `null`s, its own order — and adds the
generated entries. An entry counts as the CLI's when its key and target are exactly what `buildExportsMap`
gives for a file in a configured directory; one of those missing from the regenerated map is a deleted
component and goes. A name both want stays the package's, in `SyncResult.kept` → `AddResult.keptExports`.

### The root layout is printed, not described

Two of the three follow-ups are edits to one file, so `init` prints that file whole —
`renderRootLayout`, from `project/root-layout.ts`.

Expo Router is detected because its root layout is a **different file with a different shape**:
`app/_layout.tsx` rendering a `<Slot />`, not an `App.tsx` rendering the app. Sending a Router app
to `App.tsx` names a file that does not exist.

`layoutSpecifiers` in `doctor.ts` computes both imports, and `followUps` uses it too. A bullet and a
snippet disagreeing about one import path is worse than either alone — which is what shipped first,
`./src/components/ui/provider` in the bullet against `../components/ui/provider` in the file.

### A project that already has Uniwind keeps its own CSS entry

`readUniwindPaths` reads `cssEntryFile` and `dtsFile` off an already-wrapped `metro.config.js`, and
`buildConfig` records those rather than the `<src>/styles/global.css` this CLI would otherwise pick.

Metro compiles **that file and no other**. Writing the `@source` block into a path of our own
choosing left Tailwind scanning a file with no globs in it, so every class the components use was
dropped and every component rendered unstyled — with nothing logged, on Expo's own
`with-router-uniwind` example, which is the scaffold the Quick start sends people to.
`test/fixtures/uniwind-app` is that template, and the end-to-end block over it is what pins this.

`doctor`'s outermost-wrapper check had the same shape of bug: it required the *export expression* to
start with `withUniwindConfig`, and that template assigns the wrapped config to a variable first.
`isOutermostWrapper` follows one level of indirection and is exported so the table is testable. A
check that fails on the official scaffold is a check people learn to ignore.

`followUps` takes what the project already has, for the same reason — that template imports its CSS
entry on line one of the root layout, and an instruction to add it teaches the reader the list is
not about their project.

### `add --no-init` is declared alone, and that is the opposite decision

`add` sets an unconfigured project up rather than refusing it — `findConfig` misses, `init` runs
with the names it was given, and its `AddResult` is returned. So one verb takes a bare
`create-expo-app` to a rendered component, in a terminal, in CI and over MCP alike.

It used to be a *question*, and only behind `output.interactive`. That gate is
`!silent && !yes && isTTY`, so `--yes`, a pipe, a CI job and **every MCP call** (`mcp` passes
`yes: true, silent: true`) fell through to `MissingConfigError` while a human at a prompt sailed
past. An agent could not set a project up at all.

`--no-init` is therefore declared **alone**, which is the exact inverse of the rule above: a lone
`--no-` option *does* get a default, and `true` is the default wanted. Add an `--init` beside it
"for symmetry" and the value goes `undefined`, which nothing reads — the setup silently stops
happening for every caller that passes neither.

`init` returns `Promise<AddResult | null>` for the same reason `add` does: the caller that set the
project up still has to learn what the components need from npm.

### `add` returns its result because `mcp` prints nothing

The MCP server runs `add` under `--silent` — its stdout is a JSON-RPC stream, so a log line would
corrupt the protocol. Without a return value the agent copies a component and never learns it needs
a package the project has not got. `AddResult` carries the plan, and `mcp` renders it into the tool
reply. `null` is a run that copied nothing.

### The program is a module, and the entry point is three lines

`program.ts` builds the commander program; `index.ts` imports it and parses `process.argv`. Split
because the command surface has to be **readable** — `commandManifest` walks the program, and
`test/docs-commands.test.ts` holds every `delacour …` printed anywhere in this repository to it.
Importing the entry point to get at the program would parse argv as a side effect.

That test is the guard rule 1 is to the bundle: a flag that moves is caught here rather than in a
reader's terminal. It scans `apps/web/content/docs/**`, the site's two structured command carriers,
the agent skill and three READMEs, and checks the verb, every long flag, positional arity, and that
a component named in an example is in `registry/registry.json`.

It deliberately matches only what a reader can **copy** — a runner prefix, a shell-fence line, or a
string inside `packages:` / `command:` / `install:`. A quoted sentence reads like a command to a
regular expression (*"`delacour doctor` passes against the generated app"*), and a checker that
fails on an accurate sentence is a checker somebody turns off.

### `skills` bundles its content rather than fetching it

`@delacour/skills` is a workspace package and tsdown inlines it, so `delacour skills` works offline
and always writes the skill matching the CLI a project is pinned to. See that package's `AGENTS.md`
for why the markdown is a template-string module and not a `.md` file.

Two things in `commands/skills.ts` are load-bearing:

- **`Planned` carries `path` and `display` separately.** A relative path is resolved against
  `process.cwd()`, not against `--cwd`, so writing the displayed form put every file in the wrong
  directory the moment the two differed — which, in a test, was this repository.
- **Detection writes only for assistants the project already uses**, by directory presence. A skill
  in `.cursor/` in a repository that has never seen Cursor is a file in someone's diff they did not
  ask for. With none found it falls back to Claude Code and says so; writing nothing and exiting
  zero is the outcome nobody can debug.

### Telemetry

On by default, anonymous, opt-out. The client is `@delacournz/cli-telemetry` (delacour-monorepo,
GitHub Packages) — environment detection, opt-out precedence, the machine-local identity file, the
project id and the bounded send all live there, and tsdown **bundles** it, so it is a
`devDependency` like everything else and `check-bundle` stays green. Product `delacour-cli`, sent
to `telemetry.delacour.co.nz`. The wire contract is that package's `schema.ts`; read its `AGENTS.md`
before changing anything here.

- **One `command` event per run.** `program.ts`'s `preAction` hook calls `tracker.begin`; `run()`
  calls `tracker.finish` with the outcome. Properties are `CommandProperties` in
  `telemetry/properties.ts` and nothing else: `command`, `flags`, `registry`, `components`,
  `packageManager`, `expoSdk`, `errorKind`, `exitCode`. Adding one means adding it to that type,
  to `PROPERTY_DISCLOSURE` (a `Record` over its keys, so the compiler insists), to the CLI docs page
  and to `apps/web/src/lib/privacy.ts` — `privacy.test.ts` fails by phrase if the policy lags.
- **Filters, not trust.** `flags` are long names whose `getOptionValueSource` is `cli`, never values
  (`--install` and `--no-install` share an attribute, so the value says which). `components` only
  for `add`/`update`/`view`/`diff`/`init`, only when `registry` is `official`, only
  `/^[a-z0-9-]{1,40}$/`, at most 50. `errorKind` is the class name, never the message. A new
  property that could carry a path, a URL, a query or free text does not belong here.
- **`run()` exits once, after the flush.** `process.exit` abandons in-flight requests, so the
  failures — exactly the runs worth counting — would be dropped. The error is printed first, then
  `await flush({ timeoutMs: 1500 })`, then the exit. `execute()` returns an `Ending` instead of
  exiting. A new exit path goes through it.
- **`mcp` records and flushes at the start** (`begin`), because the server may never return. It is
  not awaited past the 1.5 s bound and `finish` does nothing for it.
- **`telemetry` is neither noticed nor counted**; it is how you inspect or turn this off.
- **The notice** goes to stderr, once, never under `--silent` (and then it is not marked shown, so
  the next run that is not silent shows it). stdout stays clean for `--json` and the MCP stream.
- **Off** under `DO_NOT_TRACK`, `DELACOUR_TELEMETRY_DISABLED`, `DELACOUR_CLI_TELEMETRY_DISABLED`,
  `delacour telemetry disable`, `NODE_ENV=test` and any `*-dev` build — a working tree reports
  `0.0.0-dev`, so none of the tests or `cli:link` sends anything. `DELACOUR_TELEMETRY_DEBUG=1`
  prints the request to stderr and sends nothing, in a dev build too.
- **Documented in four places that must agree:** the docs page's `## Telemetry`
  (`apps/web/content/docs/native/cli/index.mdx`, the anchor the notice links to), `commands.mdx`'s
  `telemetry` block (pasted `--help`), `README.md`, and `/privacy` (`apps/web/src/lib/privacy.ts`,
  held to this directory by `privacy.test.ts`).

### Errors go to stderr, always

`--json` writes to stdout, and so does the MCP server's JSON-RPC stream. A log line on stdout
corrupts both. `ui/output.ts` routes every error to stderr and drops everything else under
`--silent`.

### `doctor` is split in two

`runChecks()` returns the results and prints nothing; `doctor()` prints them. The MCP server calls
the first — writing a report to stdout would corrupt the protocol.

### The Biome check runs the project's Biome

`project/biome.ts` lints the copied directories with the project's own binary and keeps the errors on files
the lock records, instead of reading `biome.json`: `extends` hides settings, and a rule may be one only that
project turned on. It warns and never fails. `init.mdx`'s `biome.json` block is the documented answer,
and `test/init-add.test.ts` pastes that block over a stock config and lints everything `add --all` copies,
so a component that breaks another recommended rule fails there: fix the component, or add the rule to the
block and say why.

### `theme` exists because Uniwind cannot read a `.dark {}` block

The palette `react-native-ui` paints from is shadcn's, name for name, so almost everything in a web app's
`globals.css` carries across untouched. The wrapper does not: Uniwind reads a theme only from
`@variant light` / `@variant dark`, and a literal `.dark { … }` is registered as a **utility class
named `dark`** that contributes nothing — no error, no warning, and a dark theme that never arrives.
That single fact is the whole reason the command exists.

`packages/design-system/src/convert.ts` is pure — CSS text in, CSS text out — and
`commands/theme.ts` is only the I/O around it, the same split `registry/canonicalise.ts` has from
its command. It moved out of this package because `emit.ts` needs it to render the native shape
`/theme` shows, and `packages/cli` has no `exports` map for anyone to import from. The conversions
worth knowing about are in that file's own doc comment; three of them are load-bearing and easy to
undo: a font stack is cut to its first family (React Native takes one name, never a list), a
source's derived `--radius-*` steps are dropped, because every corner here is a multiple of one
`--radius`, and `--destructive-foreground` is filled in, because shadcn v4 stopped declaring it
and five components here paint their label with it.

**With no argument it converts `theme.css` where it sits.** The one-file contract is that a reader
pastes a shadcn `globals.css` over `theme.css` and runs `delacour theme`; `detectThemeShape` says
whether the file is already in Uniwind's shape (nothing to do), shadcn's (rewrite in place), or
neither (say so). `doctor` runs the same detector and fails on a shadcn-shaped file, so a forgotten
run is caught before a build renders its dark theme as a utility class.

### The registry ref is baked in at build time

`tsdown.config.ts` defines `__REGISTRY_REF__` from `DELACOUR_REGISTRY_REF`, and release CI passes
**the commit it is publishing**, not the tag — `alpha.yml` the pushed `develop` commit, `release.yml`
the commit the `vX.Y.Z` tag points at (the version pull request's squash). A published version therefore always
reads the registry it shipped against; `--ref develop` opts into what has landed since. `main`
is the last release — `promote.yml` fast-forwards it — so `--ref main` is only ever as new as the
newest published CLI.

A commit rather than a tag because a SHA is immutable: a tag can be deleted or moved by an admin,
and a published CLI pointing at it would follow. `raw.githubusercontent.com` serves a full SHA just
as happily.

`DELACOUR_REGISTRY_REF` is never set on the build step alone: `alpha.yml` and `release.yml`'s `build`
job both set it at job level. `alpha.yml`'s `npm publish` re-runs `prepublishOnly`, which rebuilds the
bundle — if the ref were unset for that rebuild it would silently bake `main` over the correct value.
`release.yml` packs with `--ignore-scripts` and publishes the packed tarball, so nothing rebuilds there.

### The install channel comes from the CLI's version

`src/project/channel.ts` reads `__CLI_VERSION__`: an `x.y.z-alpha.N` build is on the **alpha**
channel and installs `@delacour/react-native-ui` and `@delacour/react-native-charts` as `name@alpha`;
anything else — a stable version, or `0.0.0-dev` from an unbuilt tree — installs them untagged from
`latest`. An alpha CLI reads a registry that can use an API only the alpha packages have, so it has
to install those; a stable CLI must never pull a prerelease into an app. Nothing is baked in beyond
the version, so the snapshot bump in `alpha.yml` is what switches it.

### A plain npm package can be pinned to the library's range

`NPM_RANGES` in `project/package-manager.ts` installs each plain npm package the components use —
`tailwind-variants`, `tailwind-merge`, `cn`, `tailwindcss`, the icon set — at the range
`packages/react-native-ui/package.json` declares, instead of `latest`. An untagged `add` once fetched
`tailwind-variants` 4.0 the day it shipped, and its root entry throws on the
`createTV({ twMergeConfig })` every copied `tv.ts` then made. A test holds each range to the library's,
so bumping the library's range means bumping `NPM_RANGES` in the same change. Like the alpha
dist-tag, the range goes on the command's args, and `peerRange` declares a pinned package's peer at
the same range rather than `*`.

A pinned package already in `package.json` **below** its range counts as missing, and is planned
again at the range (`DependencyPlan.outdated` says which, and from what). A name alone was the test
once: a project on `tailwind-variants` 3 took an update whose `lib/tv.ts` imports
`tailwind-variants/config`, an entry only 4 has, and every suite reaching a `tv()` failed with
`Cannot find module`. `belowRange` reads an exact version, `^`, `~` or `>=`; a
`workspace:`, tag or URL is left alone, and so is a version **above** the range — moving someone's
dependency back a major is not the CLI's call.

**A `catalog:` is compared at the version it stands for.** `project/catalogs.ts` reads the workspace root's
catalogs — Bun's in `package.json`, pnpm's in `pnpm-workspace.yaml`, Yarn's in `.yarnrc.yml` — into
`ProjectInfo.catalogs`. One below the range is in `outdated` with its `catalog` spec but **not** in `missing`:
`bun add x@^4` replaces the app's `catalog:` with a range of its own and leaves the workspace on two
versions, so the report says to raise the catalog instead. The YAML is read line by line, because two levels of
`name: version` do not justify a parser in the bundle; a `catalog:` that resolves to nothing is left alone.

### `update` reads an old ref out of git when the registry is a directory

A local registry (`DELACOUR_REGISTRY`, which `cli:link` sets) has no refs of its own, so every ref
used to serve the working tree. The base `update` merges from — the file at the commit the lock
records — then came back as today's text, never hashed to the lock entry, and the file was skipped
as "no longer serves the text it was copied from" while its item's newer tests were still copied
beside it. The base client now passes `atRef`, which reads a local registry through
`git show <ref>:./<path>`; `baseFor` falls back to the target registry when that does not hash,
which covers a lock a linked CLI wrote under a branch name for working-tree text.

### The CLI version is baked in too

`__CLI_VERSION__` comes from `package.json` through the same `define` block. It used to read
`process.env.npm_package_version`, which only exists under a package manager running a script —
`bunx delacour` is not that, so every published build reported the hardcoded fallback.

### Tests ship in `tests`, not in `files`

A `*.test.ts` (and a `*.test-helpers.ts` / `*.fixtures.ts`) is classified like the file beside it,
marked `test: true`, and lands in its item's `tests` list with its own `testRegistryDependencies` and
`testDependencies` — what only the tests need. `add --tests` folds all three into the item with
`withTests` (in `registry/schema.ts`) before resolving or loading anything, so from there a test is
an ordinary file: planned, written, recorded in the lock, updated. Five things are load-bearing:

- **A separate list, not a flag on `files`.** zod strips the unknown key, so a CLI from before
  `tests` reads a new registry and copies exactly what it always did. A `test: true` on a file entry
  would have handed every old CLI the whole suite.
- **The lock is the record of the choice.** `planUpdate` takes an item's tests when `--tests` is
  passed or the lock already holds one of that item's tests (`isTest` on the key). A project that
  never asked is never handed them; one that did keeps them current without repeating the flag.
- **A test reads off disk only from its own folder.** `escapingReads` fails the build on
  `join(import.meta.dirname, "../…")` — that path is this repository's layout, not the consumer's.
  Suites import `THEME_CSS` / `TOKENS_CSS` from `styles/theme-tokens.test.ts` instead, which the
  canonicaliser rewrites like any import. Source that imports a test fails the build too: a plain
  `add` would not copy it.
- **A suite at the root of `src` belongs to no item.** `docs.test.ts`, `cn.parity.test.ts` and the
  rest check the library as a whole and never ship.
- **A shipped test keeps to what Bun, Jest and Vitest share.** `runnerSpecificUses` fails the build
  on an import from `bun:test` beyond `describe` / `test` / `it` / `expect` and the four hooks, the
  `Bun` global, `import.meta` beyond `dirname`, a matcher only Bun ships (`toStartWith`,
  `toInclude`, `toBeOneOf`, …) and a conditional modifier (`test.if`, `describe.skipIf`). A copy
  lands in a project on any runner, and kept to the shared API, porting it is a change of import
  line. Spy by swapping the function and restoring it in `afterEach`, not with `spyOn` / `mock`.

`bun:test` maps to `@types/bun` (classified `dev` in `PACKAGE_INSTALL`); `node:*` needs nothing.

### A copied test is written for the project's runner

`config.testRunner` is `tests.runner` from `native-components.json`, else what `detectTestRunner`
reads off the config's `package.json` and then the app's (the `test` script, then a `vitest`,
`jest` or `jest-expo` dependency, then a top-level `jest` key), else `bun`. `transformFile` passes a
test through `adaptTest` after the alias transform, and `withTests(item, runner)` swaps the
`@types/bun` the registry records for that runner's packages. Three things hold it together:

- **It is two substitutions because the guard keeps it two.** `runnerSpecificUses` (above) is what
  lets `adaptTest` be a string replace: the import's module, and for Jest `import.meta.dirname` →
  `__dirname`, since Jest evaluates CommonJS. A suite needing a third rewrite fails the build first.
- **Every copied suite names its own ambient types.** `adaptTest` prepends
  `/// <reference types="bun" />` (Bun) or `"node"` (Jest, Vitest). TypeScript 6 — what Expo SDK 58's
  template ships — defaults `types` to `[]`, Expo's base config names none, and `bun:test`, `node:*`,
  `__dirname` and `import.meta.dirname` are declared only in those packages. Without the reference every
  suite fails `tsc` in a fresh app; the CLI never writes a project's `tsconfig`, so the file carries it.
  `verify:expo` pinned TypeScript 5.9 until this was found, which is how it shipped unnoticed.
- **It happens in `transformFile`, so the lock agrees.** The lock hashes the text after the
  transform, and `add`, `update` and `diff` all go through `transformFile`, so the hash is of the
  runner's text. Switching runners reads as an upstream change on the next `update`, not an edit.
- **The runner's own setup is checked, and written only for render tests.** Vitest needs the project's `@/` alias in its own
  config, and on SDK 58 `esbuild: { tsconfigRaw: "{}" }` too, because `expo`'s `exports` map hides
  `tsconfig.base` from Vite's tsconfig loader (and from `vite-tsconfig-paths`), and Jest needs `@delacour/.*`, `d3-.*` and `internmap` in `transformIgnorePatterns` for
  `chart` and `bottom-sheet`. The CLI does not write Vitest's config or a plain Jest suite's — that file is the
  project's; the one exception is the keys the render tests need, below — so `project/test-setup.ts`
  checks it instead: `checkTestRunner` (packages installed, the `test`
  script on the same runner, a Jest config with `jest-expo` or a `moduleNameMapper` for the alias,
  a Vitest alias and `tsconfigRaw`) and `checkJestTransform`. `doctor` runs both as `testChecks`, and
  `add --tests` runs them after its install, warns, and returns them as `AddResult.testSetup` for
  the MCP reply. The config is read as text, so a setting built in code can be missed; both stay
  warnings, since only the tests break. Under `verify:expo --tests` both have to pass.
- **Copying tests adds the scripts that run them.** `project/test-scripts.ts` (`ensureTestScripts`,
  called through `settleTestScripts` from `add` and `update` whenever tests are on, never on a dry
  run) writes `test:ui`, `test:ui:unit` and, on Jest, `test:ui:render` into the config's
  `package.json` (else the app's), scoped to the component directories so the project's own `test`
  is left alone. A name the project already has is never overwritten — once it exists the script is
  theirs, so a second run writes nothing. Render scripts are Jest's alone for the reason in
  [Render tests](#render-tests-are-jests-alone). `AddResult.testScripts` carries the outcome for MCP.

`verify:expo --tests bun`, `--tests jest` and `--tests vitest` (see Testing) prove it end to end, and
`signoff/tests` runs all three.

### Markdown is canonicalised too, but differently

Each component folder's `AGENTS.md` travels with its source, so an agent in the consumer's
repository gets the design rules next to the code. It cannot go through `canonicaliseFile`, which
parses its input as TypeScript — `canonicaliseMarkdown` does the prose rewrite alone, so the copied
doc cites the consumer's paths rather than a package they never installed.

Its rewrites are the reason `applyRewrites` has two modes. A package subpath is cited in prose as
often as it is imported, so it is replaced everywhere; a relative specifier is anchored on its
surrounding quote, because `../icon` is a prefix of `../icon-set`.

### Render tests are Jest's alone

A `*.render.test.tsx` mounts the component under `@testing-library/react-native` (v14, where `render`
and `fireEvent` are async). Bun cannot load React Native's Flow source and Vitest has no preset for
it, so these are **Jest-only** and ship apart from the logic suites:

- **Own list, not a flag on the file.** `classifySource` marks them `renderTest: true` (still
  `test: true`), and the builder puts them in the item's `renderTests`, with
  `renderTestRegistryDependencies` (always `test-kit`, plus any item the suite renders) and
  `renderTestDependencies` (`@jest/globals`). A CLI from before the list existed ignores it and
  copies what it always did, instead of copying suites its runner cannot load. All three are omitted
  from an item's JSON when empty, like the `tests` fields.
- **`withTests(item, runner)` folds them in only for `jest`.** `bun` and `vitest` get the logic
  suites and none of the render tests, test kit or packages. `skipsRenderTests(item, runner)` says
  when something was left out, so `add` and `update` print **one** notice per run
  (`render-tests.ts`: "Render tests need Jest — set tests.runner to \"jest\" …") and `AddResult.renderTests.skipped`
  carries it for the MCP server.
- **A jest-only suite may use `jest.fn` / `jest.mock` and `@jest/globals`.** `jestOnlyViolations`
  holds it to the rest: no `bun:test` import, no Bun-only matcher, no `expect(…, message)`, and the
  same "reads stay local" rule. `adaptTest` leaves it as written — it already imports from
  `@jest/globals`.
- **The test kit is an item: `test-kit`.** `src/test/setup.ts` and `src/test/render.tsx` classify to
  it, land in the `lib` namespace under `test/`, and depend on `provider`. Its devDependencies are
  `@jest/globals`, `@testing-library/react-native`, `test-renderer` and `jest-expo`; the native
  modules its `require()`s name come as `expoDependencies`. `src/test/AGENTS.md` is the library's
  own testing guide and is not shipped.
- **The CLI writes the Jest config.** `project/jest-config.ts` (`ensureJestConfig`) adds
  `setupFiles` (the kit's `setup.ts` as a `<rootDir>/…` path from the config's directory), the
  Reanimated `resolver`, the engines and ESM-only packages to `transformIgnorePatterns`, and a
  `transform` of `^.+\.mjs$` to `babel-jest` — d3-shape 3.2.1 ships only `.mjs`, and `jest-expo`'s
  own transform matches `.js`/`.ts` alone, so letting it through compiles nothing — in
  `package.json#jest` or an object-literal `jest.config.{js,ts,cjs,mjs}`. It is idempotent, keeps
  every existing entry, widens the project's own `node_modules/(?!…)` pattern rather than replacing
  it, and creates `package.json#jest` with the `jest-expo` preset when there is none. What it
  cannot edit safely — a config built by a function, a `resolver` already set to something else —
  is left alone and returned as `{ status: "manual", snippet, reasons }`, which `add` prints.
  It runs after the install whenever `test-kit` is in the run (`settleRenderTests`).
- **A native module only some components bring is mocked by an item of its own.** `test/mocks/<name>.ts`
  classifies to `test-mock-<name>`, not to `test-kit`, and `RENDER_TEST_MOCKS` in `registry/config.ts`
  maps each module to its mock. The builder puts that mock in the `renderTestRegistryDependencies` of
  every item that installs the module, so the mock is copied exactly when the module is — the kit's
  `setup.ts` never names one, because a `jest.mock` of a module that is not installed fails every
  suite at load, which is what a consumer without `chart` hit. `ensureJestConfig` lists every
  `lib/test/mocks/*.ts` on disk after the setup file, and `update` treats a mock like the kit
  (`isTestSupportItem`): never a reason to leave a suite out.
- **`doctor` checks it.** `checkTestRunner` asks for `@testing-library/react-native`,
  `test-renderer` and `jest-expo` once the lock records a render test, and warns, with the snippet,
  when the config lacks the setup file, the resolver or a transform (`renderSetupIssues`).

### `native-components.json` carries a `version`, and `update` brings it up

`CONFIG_VERSION` in `config/schema.ts` is the shape `init` writes; a config with no `version` reads
as `1`. `update` calls `upgradeConfig` (`commands/config-upgrade.ts`) **before** it plans, so an
answer applies to the same run. `config/upgrade.ts` is the pure half: `FIELDS` lists each askable
option with the version that introduced it, and `upgradeStatus` returns the questions for the ones
the file predates and lacks. Four rules:

- **Adding an option a project should be asked about is three edits:** bump `CONFIG_VERSION`, add a
  `FIELDS` entry with `since` set to the new number, and a `ConfigQuestion` variant. `applyUpgrade`
  then records the answer, and `describeConfig` in `mcp.ts` needs a line naming the parameter that
  answers it (the `Record` is exhaustive, so `tsc` asks for it).
- **The version is recorded whether or not each question was answered.** Skipping is an answer;
  asking on every run is noise. That is also why it is **not** recorded with no one to ask and no
  `--yes`: a pipe, `--json`, CI and the MCP server (`leaveConfig: true`) leave the file alone and
  return `config: { kind: "pending", fields }`, so the question reaches a person later rather than
  never. `--yes` means "take the defaults", so it records.
- **A `prefix` answered over copied files is a rename, not damage.** Every lock entry hashes the old
  name, so `update` passes `renamedFrom` to `planUpdate` and `fetchBase` re-derives a base under it
  (`previousConfig`; for a prefix set by hand it tries the library's own name). The new name then
  reads as an upstream change: an untouched copy is replaced, an edited one merged. The app's own
  imports of the old provider are listed (`project/provider-references.ts`, `UpdateResult.renamed`),
  never edited. `init` asks it at a terminal and takes `--prefix`, and `add` forwards it to the
  `init` it runs. A `--tests` / `--no-tests` flag answers `tests.enabled`, so that is not asked.
- **A config from a newer CLI is never rewritten** — `newer`, a warning, nothing written. `doctor`'s
  `checkConfigVersion` warns on both directions.

`UpdateClients.askConfig` is the test seam, beside `askUntracked`, `chooseComponents` and `choosePackages`.

### `tests.enabled` is remembered

`native-components.json` carries `tests.enabled` beside `tests.runner`: the project's standing answer
to "Also install component tests?". `init` asks it on a TTY (`--tests` / `--no-tests` answer it
without asking; with no terminal and no flag nothing is written) and `add` and `update` follow it
when no flag is passed. `--tests` / `--no-tests` override it for the run **and** persist it
(`chooseTests` → `persistTestsEnabled`; an `update --dry-run` persists nothing). The MCP `add_components` and
`update_components` tools pass `tests` through unset, so they honour the config the same way.
Unset reads as `false`: a project that never answered gets no tests, as before.
