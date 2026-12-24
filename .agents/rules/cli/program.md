---
paths:
  - "packages/cli/src/{index,program,version}.ts"
  - "packages/cli/src/commands/**"
  - "packages/cli/src/telemetry/**"
  - "packages/cli/src/ui/output.ts"
  - "packages/cli/src/project/channel*"
  - "packages/cli/tsdown.config.ts"
---

# The program, its commands and its version

## `add` returns its result because `mcp` prints nothing

The MCP server runs `add` under `--silent` — its stdout is a JSON-RPC stream, so a log line would
corrupt the protocol. Without a return value the agent copies a component and never learns it needs
a package the project has not got. `AddResult` carries the plan, and `mcp` renders it into the tool
reply. `null` is a run that copied nothing.

## The program is a module, and the entry point is three lines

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

## `skills` bundles its content rather than fetching it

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

## Telemetry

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

## Errors go to stderr, always

`--json` writes to stdout, and so does the MCP server's JSON-RPC stream. A log line on stdout
corrupts both. `ui/output.ts` routes every error to stderr and drops everything else under
`--silent`.

## `doctor` is split in two

`runChecks()` returns the results and prints nothing; `doctor()` prints them. The MCP server calls
the first — writing a report to stdout would corrupt the protocol.

## `theme` exists because Uniwind cannot read a `.dark {}` block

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
and many components here paint their label with it.

**With no argument it converts `theme.css` where it sits.** The one-file contract is that a reader
pastes a shadcn `globals.css` over `theme.css` and runs `delacour theme`; `detectThemeShape` says
whether the file is already in Uniwind's shape (nothing to do), shadcn's (rewrite in place), or
neither (say so). `doctor` runs the same detector and fails on a shadcn-shaped file, so a forgotten
run is caught before a build renders its dark theme as a utility class.

## The registry ref is baked in at build time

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

## The install channel comes from the CLI's version

`src/project/channel.ts` reads `__CLI_VERSION__`: an `x.y.z-alpha.N` build is on the **alpha**
channel and installs `@delacour/react-native-ui` and the two engines (`@delacour/react-native-charts`,
`@delacour/react-native-bottom-sheet`) as `name@alpha`;
anything else — a stable version, or `0.0.0-dev` from an unbuilt tree — installs them untagged from
`latest`. An alpha CLI reads a registry that can use an API only the alpha packages have, so it has
to install those; a stable CLI must never pull a prerelease into an app. Nothing is baked in beyond
the version, so the snapshot bump in `alpha.yml` is what switches it.

## The CLI version is baked in too

`__CLI_VERSION__` comes from `package.json` through the same `define` block. It used to read
`process.env.npm_package_version`, which only exists under a package manager running a script —
`bunx delacour` is not that, so every published build reported the hardcoded fallback.
