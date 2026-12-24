---
paths:
  - "packages/cli/src/project/**"
  - "packages/cli/src/config/**"
  - "packages/cli/src/commands/{init,add,config-upgrade,placement}*"
---

# Reading and patching a consumer's project

## `--install` and `--no-install` are both declared, on purpose

Commander only applies a default to a `--no-` option declared **alone**. Declaring the pair leaves
the value `undefined` when neither is passed, and that third state is the whole design: unset means
ask when there is a TTY, and install nothing when there is not. Delete `--install` and the default
silently becomes `true` again — every script, CI job and MCP call starts running the user's package
manager unprompted. `src/program.ts` declares `--install` first for the same reason.

`add` therefore always prints what the components need and only sometimes installs it. The report
is `reportDependencies`, built from `planDependencies` in `project/package-manager.ts`, which is
pure and tested. The decision is `choosePackagesToInstall` in `commands/add.ts`: `--install` takes
every missing package, `--no-install` none, a TTY gets a multiselect (`packageChoices`, all ticked,
`required: false`) and anything else none. Only the chosen ones are installed —
`planDependencies(narrowRequest(request, chosen))` — and the declined ones are printed as commands.
`update` reuses it through `settleDependencies`, and `UpdateClients.choosePackages` is the test seam.

## An existing Tailwind entry is adopted, never duplicated

The entry is decided in one place, in this order:

1. **`cssEntryFile` off a wrapped `metro.config.js`** — `readUniwindPaths`. Metro compiles the file
   it names and no other.
2. **A Tailwind entry already on disk** — `findTailwindEntry`, a `.css` importing `tailwindcss`,
   shallowest first. This is every app that ran `bun add uniwind tailwindcss`, wrote a `global.css`
   and stopped.
3. The default, `<src>/styles/global.css`.

Writing a second entry is the failure all of this prevents, and it is silent: Tailwind compiles the
file holding the `@source` globs, the app imports the one without them, every component renders
unstyled, and `doctor` reports that nothing imports the entry it was told about. The fixture apps
under `test/fixtures/` cover its branches.

## The root layout is printed, not described

Two of the three follow-ups are edits to one file, so `init` prints that file whole —
`renderRootLayout`, from `project/root-layout.ts`.

Expo Router is detected because its root layout is a **different file with a different shape**:
`app/_layout.tsx` rendering a `<Slot />`, not an `App.tsx` rendering the app. Sending a Router app
to `App.tsx` names a file that does not exist.

`layoutSpecifiers` in `doctor.ts` computes both imports, and `followUps` uses it too. A bullet and a
snippet disagreeing about one import path is worse than either alone — which is what shipped first,
`./src/components/ui/provider` in the bullet against `../components/ui/provider` in the file.

## A project that already has Uniwind keeps its own CSS entry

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

## `add --no-init` is declared alone, and that is the opposite decision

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

## A plain npm package can be pinned to the library's range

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
`Cannot find module`. `belowRange` reads an exact version, `^`, `~` or `>=`; a `catalog:`,
`workspace:`, tag or URL is left alone, and so is a version **above** the range — moving someone's
dependency back a major is not the CLI's call.

## `native-components.json` carries a `version`, and `update` brings it up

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
