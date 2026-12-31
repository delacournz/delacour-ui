# Delacour UI — Monorepo

A Bun workspace holding `@delacour/react-native-ui`, a React Native component library,
and the Expo app that renders it. Nothing here ships to a user; the library is
the product.

## Workspaces

| Path | Package | What it is |
| --- | --- | --- |
| `packages/react-native-ui` | `@delacour/react-native-ui` | **The product.** A React Native component library. Ships raw `.tsx`, no build step |
| `packages/react-native-charts` | `@delacour/react-native-charts` | The headless charting engine `react-native-ui`'s `Chart` skins — Skia, no tokens, no `className` |
| `packages/react-native-bottom-sheet` | `@delacour/react-native-bottom-sheet` | The headless bottom sheet engine `react-native-ui`'s `BottomSheet` skins — Gesture Handler, Reanimated, keyboard-controller, teleport; no tokens, no `className` |
| `packages/design-system` | `@delacour/design-system` | The customizer's axes, the resolver, the preset codec and the CSS emitters |
| `packages/cli` | `delacour` | The CLI that copies the library's source into someone else's repo, and the builder for the `registry/` it reads |
| `apps/playground` | `@delacour/playground` | Expo app — the library's harness and gallery |
| `apps/web` | `@delacour/web` | The documentation site — TanStack Start + Fumadocs, deployed on Railway |
| `packages/biome-config` | `@delacour/biome-config` | Lint and format rules, for everything |
| `packages/brand` | `@delacour/brand` | The Delacour mark — master art plus the geometry every rendering reads |
| `packages/skills` | `@delacour/skills` | The agent skill the CLI installs and the docs site serves |
| `packages/tsconfig` | `@delacour/tsconfig` | Shared TypeScript configs |
| `packages/types` | `@delacour/types` | Shared utility types — `Result` and its constructors |

Each has its own `AGENTS.md`. **Read the one for the package you are editing** —
`packages/react-native-ui/AGENTS.md` is the substantial one, and it indexes a further
file per component.

## Commands

Run from the repo root; turbo fans each out across every workspace.

```bash
bun install                # postinstall wires the prek hooks
bun run dev                # turbo dev — the playground via `warden dev ios`, in practice
bun run typecheck          # bun check (TypeScript 7, built into Bun) everywhere
bun run check              # Biome lint + format
bun run lint               # lint only
bun run fmt                # format only
bun test                   # unit tests
bun run previews           # recapture component preview media from a simulator
bun run previews:verify    # recapture a selection, pixel-diff it against origin/develop, write a report
bun run previews:affected  # which components' preview media this branch made stale, and the command to recapture them
bun run previews:pr-table  # the before/after table of this branch's recaptured media, for the pull request body
bun run signoff            # optional: run the merge gate's checks locally and sign off the open pull request (CI does it on every push)
bun run cli:link           # `delacour` on PATH runs this tree's source and reads this tree's registry
bun run cli:unlink         # put back whatever `delacour` was before cli:link
bun run cli:status         # which `delacour` is on PATH, and whether it is this tree
bun run nuke               # delete every node_modules and reinstall from scratch
```

Two generators live in the apps rather than at the root, because each writes into its own
workspace. Both read `packages/brand` and both commit their output:

```bash
cd apps/playground && bun run icons   # launcher, adaptive and tinted app-icon PNGs
cd apps/web        && bun run icons   # favicons, PWA icons, apple-touch-icon
```

`previews` is the odd one out: it drives an iOS simulator through warden, so it needs a Mac with
Xcode and `warden` on the PATH, and it is deliberately **not** part of `build`. Its output — `apps/web/public/previews/**` and
`apps/web/src/previews/manifest.ts` — is committed, which is what lets the docs site deploy on a
machine with no simulator. See [apps/playground/AGENTS.md](apps/playground/AGENTS.md#capturing-preview-media).

`typecheck`, `check`, `test` and `@delacour/web#codegen` are **cached**; everything else is
`cache: false` in `turbo.jsonc`. A hit replays a run over byte-identical inputs, so a cached task still
reflects the tree as it is now — **provided its inputs are complete**. Turbo hashes a package's own
files and, through the `transit` node, its workspace dependencies'. A task that reads anything else —
`registry/`, another app's source, a sibling it does not depend on — must list it in that task's
`pkg#task` entry as `$TURBO_ROOT$/…`, or a change there replays a stale green. The existing entries
are that list: `delacour` reads the library, the engines, `registry/` and the docs content; `web` and
`playground` read each other (which is why it cannot be a `package.json` dependency — that would be a
cycle). Add the path in the same change as the read. `--force` (or `TURBO_FORCE=true`) reruns
everything.

Turbo's `--affected` is **not** used, deliberately: it decides by which package a changed file lives
in and ignores `inputs`, so a `registry/` change affects nothing although three packages' tests read
it. The cache key does include `inputs`, which makes the cache the correct form of "only what
changed". `bun run signoff` points `TURBO_CACHE_DIR` at the git common dir, so every worktree shares
one cache and a branch cut a minute ago starts warm.

## Branches

Two long-lived branches, and they move differently:

| Branch | Holds | Moves by |
| --- | --- | --- |
| `develop` | Everything merged — where work lands | A squash-merged pull request — the version pull request `version.yml` opens included |
| `main` | The last release — the repository's default branch and front page | `promote.yml` fast-forwarding it to the version commit |

`main` is the default branch so that anyone reaching the repository sees what was last published.
GitHub also offers the default branch as the base of every new pull request, and it has no setting
to offer a different one, so `.github/workflows/retarget-pr.yml` moves any pull request opened
against `main` to `develop` — from a branch in this repository; a fork's runs no workflow without a
maintainer's approval, so a maintainer retargets it by hand. Open against `develop` in the first place — `gh pr create --base develop`,
or `git config branch.<name>.gh-merge-base develop` once per branch — and branch off `origin/develop`,
not `main`.

`.github/rulesets/develop.json` (`develop-protected`) is the merge gate: it blocks force-pushes and
deletion, requires linear history, and requires a pull request whose `signoff` statuses are green
(see [Signoff](#signoff)) and whose review threads are resolved. Squash is the only merge method.

`.github/rulesets/main.json` (`main-protected`) is release-only: it blocks deletion and non-fast-forward
pushes, requires linear history, and restricts updates to its bypass list — repository admins and
the release app. There is no pull request rule on it, because nothing reaches `main` by pull
request. The one routine update is `promote.yml`'s fast-forward, made with the release app's
token, which is why the app is on that list. Because `develop` only takes squash merges and `main` only fast-forwards,
`main` is always an ancestor of `develop`; a hand-made commit on `main` breaks that, and the next
release then fails at the push.

Approvals are **not** required — a sole maintainer cannot approve their own pull request — so the
gate is signoff plus resolved conversations. A worktree is therefore a feature branch: opening a pull
request is the only way in. Repository admins can bypass in an emergency, and the audit log records
it when they do.

The branch does **not** have to be up to date with `develop` (`strict_required_status_checks_policy`
is off). With it on, every merge staled every other open pull request's signoff, and a batch of
pull requests became a serial train of rebase, re-sign-off, merge. The cost is that a squash lands a
tree nobody signed off — the head plus whatever `develop` gained meanwhile. Git conflicts still block
the merge; a semantic conflict between two independently green pull requests does not. When two
pull requests touch the same code, rebase the second and let CI sign it off again before merging it.

GitHub does not apply the rulesets from those files; the files are the reproducible copy of what was
applied. To change protection, edit the JSON, apply it, and commit both in the same change:

```bash
REPO=delacournz/delacour-ui
for FILE in main develop release-tags; do
  NAME=$(jq -r .name ".github/rulesets/$FILE.json")
  ID=$(gh api "repos/$REPO/rulesets" --jq ".[] | select(.name==\"$NAME\") | .id")
  if [ -n "$ID" ]; then
    gh api --method PUT "repos/$REPO/rulesets/$ID" --input ".github/rulesets/$FILE.json"
  else
    gh api --method POST "repos/$REPO/rulesets" --input ".github/rulesets/$FILE.json"
  fi
done
```

The `POST` branch is not decoration: the files were once committed and never applied, `develop` ran
with no ruleset at all, and the loop as first written could only update one that already existed.
Check `gh api "repos/$REPO/rulesets"` after applying.

## Signoff

Pull requests into `develop` are gated on the `signoff` commit statuses `develop-protected` requires.
**CI writes them on its own**: every push to a non-draft pull request from a branch in this
repository — and marking a draft ready for review — runs `ci.yml`, whose `signoff` job writes the
statuses when every check passed (see [CI](#ci)). The repository is public, so GitHub-hosted runners
cost nothing. Open a pull request as a draft to push work in progress without running it.

**Running signoff locally is no longer needed or required.** Push, and CI signs off the head. A
local run is optional: it writes the same statuses from the machine that authored the change,
through [`basecamp/gh-signoff`](https://github.com/basecamp/gh-signoff), which is faster than waiting
on CI when the checks have just run locally anyway, and `--dry-run` shows which path-gated checks a
diff touches:

```bash
gh extension install basecamp/gh-signoff   # once per machine (the wrapper does it if missing)
bun run signoff -- --dry-run               # the plan for this branch's diff; runs and writes nothing
bun run signoff                            # run the checks, write the statuses, post the report
bun run signoff -- --only typecheck,test --skip registry --no-comment --concurrency 1
```

`scripts/signoff.ts` refuses a dirty tree, an unpushed `HEAD` and a branch with no open pull request,
plans the checks from the diff against the pull request's base, runs each one through turbo, and
writes `signoff/<check>` for every check that passed, then the bare `signoff` umbrella **last** —
and only when something ran and nothing failed. It posts (or edits in place) one comment on the
pull request naming the `gh` user, the runner — **Claude Code** when an agent ran it — and every
check's duration and skip reason.

The checks are defined once, in `scripts/signoff-checks.ts`:

| Context | Required | Runs | Command |
| --- | --- | --- | --- |
| `signoff/typecheck` | yes | always | `turbo typecheck` |
| `signoff/check` | yes | always | `turbo check` |
| `signoff/test` | yes | always | `turbo test test:render test:release test:scripts` |
| `signoff/build` | yes | always | `turbo build --filter=@delacour/web` |
| `signoff/registry` | no | the library, CLI, skills, registry or a manifest changed | `turbo registry:build gen-install gen-skill`, `git diff --exit-code`, `turbo verify:expo -- --no-install` (both layouts) |
| `signoff/tests` | no | the library, an engine, the CLI, design system, skills, types, registry or a manifest changed | `verify:expo --tests <runner> --dir .verify/tests-<runner> --keep --max-workers 25%` for `bun`, `jest` and `vitest`, at once — every component's suites copied into an installed app and run by that runner |
| `signoff` | yes | — | the umbrella, written only when every applicable check passed |

`registry`'s two runs share `packages/cli/.verify/app` and hold its pool lock. `typecheck` and `build` hold a lock of their own on `apps/web/.output`: `build`'s `vite build` writes there, and so does `typecheck`'s `@delacour/web#codegen` on a cache miss, and two at once failed with `ENOTEMPTY`. `tests` runs its three
runners at the same time, each in its own `--dir` with its own CLI build and packed engines beside
it, so it shares nothing with `registry` or with itself and needs no lock. Each runner takes a quarter of the cores (`--max-workers 25%`) and `react-native-ui`'s own Jest run half (`maxWorkers: "50%"`): at their defaults each takes nearly every core, and a 100 ms render starved that way blew Jest's 5 s test timeout. `tests` installs from npm. It used to take 8–16 minutes,
nearly all of it the scaffolded app's `tsc` under TypeScript 5.9, which spends four minutes on
`input.variants.ts`'s compound variants alone; the scaffold now pins the TypeScript Expo's template
ships (6.0), which checks the whole app in seconds. `--keep` leaves each app's `node_modules` for the
next signoff. It is path-gated on what a copied app is built from rather than `always`, which keeps the ruleset's required list unchanged — it gates through
the umbrella like `registry` does, and `ci.yml`'s `copied-tests` job runs it for the release pull
request and a dispatched signoff.

Only always-on checks are required. A ruleset's required list is static, so a required context
that never arrives leaves a pull request unmergeable forever; `registry` gates **transitively**
instead, because the umbrella is withheld when a check the diff needed did not pass.
`scripts/signoff.test.ts` pins `REQUIRED_CONTEXTS` against `.github/rulesets/develop.json`, so the
two cannot drift.

**A status binds to a SHA.** Push again — or press **Update branch** — and the signoff drops; CI
signs off the new head on its own. Never write a status for a check that did not
run, and never weaken a check to get one: bare `gh signoff` writes green without running anything,
and is break-glass only, by a maintainer, said so in the pull request.

To re-run CI's signoff without pushing — a flaky run, or a fork's pull request after reading its
diff — dispatch the workflow. It runs the real
checks and, with `mode: signoff`, writes the same statuses from CI. In the Actions tab, **Run
workflow** shows a `mode` dropdown (`report` / `signoff`) and two optional fields: `pr` tests that
pull request's head, `signoff-sha` tests that commit, both pins the pull request to that exact head
(the run fails if it has moved), and neither tests the tip of the ref the workflow was dispatched
from. Every job checks out the commit `resolve` picked, so the statuses land on the tree that ran.
A fork's pull request is refused — the run carries secrets.

```bash
gh workflow run ci.yml --ref develop -f mode=signoff -f pr=123
gh workflow run ci.yml --ref develop -f mode=signoff -f signoff-sha="$(git rev-parse HEAD)"
gh workflow run ci.yml --ref "$(git branch --show-current)" -f mode=signoff
```

## CI

`.github/workflows/ci.yml` is the gate for every pull request. It runs the signoff checks —
`typecheck`, `check (lint + format)`, `test`, `build`, `registry` and `copied tests` (bun, jest,
vitest), plus `verify-expo` where noted — and its final `signoff` job writes `signoff/<check>` for
each and the `signoff` umbrella last, on the head SHA it tested:

| Trigger | Why |
| --- | --- |
| `pull_request` — `opened`, `synchronize`, `reopened`, `ready_for_review` | Every push to a pull request. `resolve` skips a draft and a fork's pull request, and every other job needs it, so neither runs anything; `ready_for_review` starts the run a draft skipped. A fork's token can neither install `@delacournz/*` nor write a status, so a maintainer dispatches it after reading the diff. The version pull request (`changeset-release/develop`) also runs `verify-expo` |
| `workflow_dispatch` | The escape hatch above. `mode: signoff` makes a green run write the statuses for the optional `pr`'s head or `signoff-sha` (else the dispatched ref's tip); `mode: report` writes nothing |
| push to `release/playground/*` | Advisory — see [apps/playground/AGENTS.md](apps/playground/AGENTS.md#eas) |

It does not run on push to `develop` or `main`. A commit on `develop` is the squash of a pull request
signed off at its head; the merged tree can differ from that head when `develop` moved in between
(see [Branches](#branches)), and the next pull request's signoff covers it. `main` only
fast-forwards to a release commit, whose pull request `ci.yml` signs off on its own head. Railway does not wait on check suites, so no deploy depends on
one either. `scripts/signoff.test.ts` fails if `ci.yml` regains a push to `develop`, drops one of the
four pull request types, or stops skipping drafts and forks.

**The render suites run in shards.** `ci.yml`'s `test` job runs every `bun test` suite; the Jest
render suites (`*.render.test.tsx`, about 670 worker-seconds) run in the `render (i/4)` matrix
through `scripts/test-shards.ts`. Each shard computes the same longest-first partition of
`jest --listTests`, weighted by the per-file times `seed.yml` records on every push to `develop`.
Before running, it checks that the partition covers every file exactly once. It runs its slice with
one worker per core in random order (`--randomize`), then fails unless Jest's own JSON report shows
that slice ran, passed and skipped nothing. Together the shards provably ran every file, and no
shard waits on another.

`seed.yml` (push to `develop`) is the one workflow that runs on `develop` for CI's sake. It runs
every render suite once, records the times and saves them as a cache along with Jest's transform
cache. Pull requests restore both from their base branch; `resolve` picks the timings cache's key
once per run, so every shard, a re-run one included, partitions from the same file. It writes no
status and gates nothing.
A missing or stale timings file still yields a complete partition, just a less even one.

`seed.yml` also runs `copied tests (jest)` once and saves the copied app's Jest transform cache
(`verify:expo --cache-dir`, which passes `--cacheDirectory` to Jest; Vitest has no equivalent).
`ci.yml`'s Jest leg restores it. A cold cache was most of that leg, because every worker
transforms React Native at once before the first suite runs. The legs keep `verify:expo`'s default
worker count: `--max-workers 100%` was measured and gained nothing (133–148s with it, runs 45036902128 and
45036909720; 120–156s without, runs 45035258347 and 45035261132).

Unlike a local signoff, CI ignores the path gates: `registry` and `copied tests` run on every pull
request, and their statuses are written beside the required ones. `verify-expo` — the CLI against a
real, npm-installed Expo app — is not part of signoff at all: it installs from the registry and takes
minutes. It runs on the version pull request, before anything reaches npm, on dispatch and on a
`release/playground/*` push; on an ordinary pull request it is skipped, and `signoff` accepts that skip
there only.

Every job runs on a GitHub-hosted `ubuntu-latest` runner — free, because the repository is public.
Namespace profiles are not to be reintroduced; `.github/workflows.test.ts` fails on a
`namespace-profile-*` label or any `namespacelabs/` / `namespace-actions/` action, and on any job not
on `ubuntu-latest`. Nothing needs macOS or Windows today (`previews` is deliberately kept out of CI).
`release.yml`'s `publish` and `alpha.yml` could not move off GitHub-hosted runners anyway: npm's
trusted publishing verifies a sigstore provenance attestation against the runner, and sigstore only
attests GitHub-hosted ones (`E422 … Unsupported GitHub Actions runner environment: "self-hosted"`).

Checkout and caches are GitHub's own actions:

| Cache | Key | For |
| --- | --- | --- |
| `~/.bun/install/cache` | `bun-<os>-<arch>-<hash of bun.lock>`, restoring the newest `bun-<os>-<arch>-` | Every job that installs, in `ci.yml` and `version.yml` |
| `.turbo/cache` | `turbo-<job>-<os>-<arch>-<sha>`, restoring the newest `turbo-<job>-<os>-<arch>-` | `ci.yml`'s `typecheck`, `check`, `test` and `build`: a second push to a pull request replays every task whose inputs did not change. A hit is as trustworthy as a local one — the cache key's `inputs` are the contract (see [Commands](#commands)) |

GitHub scopes a pull request's caches to that pull request, so one pull request never restores
another's. `release.yml` restores no cache at all: a tag run cannot share one, and a release never
replays a turbo green or installs from a cache a pull request wrote.

Every `bun install` in a workflow reads `@delacournz/*` from GitHub Packages with the job's own
`GITHUB_TOKEN`: the job grants `packages: read` and the install step alone sets
`NPM_TOKEN: ${{ github.token }}`, so no later step — an `npm publish` least of all — sees it. Each
package grants this repository read access under **Manage Actions access** on its settings page; a new
`@delacournz/*` dependency 401s in CI until it does. `.github/workflows.test.ts` fails on a
`secrets.NPM_TOKEN`, a workflow- or job-wide `NPM_TOKEN`, or an install without `packages: read`.

The required contexts carry no `integration_id` in the ruleset, on purpose: a local signoff is
written through the GitHub CLI's OAuth app and the version pull request's through GitHub Actions,
and both have to satisfy the same rule.

Socket Security posts two further checks. They stay advisory on purpose: requiring a third-party app
would couple the merge gate to a vendor's uptime.

## Dependency versions

Shared native and React versions are pinned once, in the root `package.json`
`workspaces.catalog`, and referenced as `catalog:` from each package:

```
@legendapp/list  react 19.3.0  react-native 0.88.0
react-native-gesture-handler ~3.3.0  react-native-keyboard-controller 1.22.7  react-native-reanimated 4.7.1
react-native-safe-area-context ~5.10.1  react-native-screens ~4.30.0  react-native-skia 3.9.0
react-native-svg 15.16.0  react-native-worklets 0.13.0
typescript ^7.0.2  typescript-6 npm:typescript@~6.0.3
```

Every version here is the one Expo SDK 58 bundles. That is the rule, not a coincidence: `expo
install` and `expo-doctor` both check against it, and a native module a minor ahead of the SDK
fails at the linker rather than at install. SDK 58 is the first to bundle Gesture Handler 3, whose
gesture hooks every gesture in `react-native-ui` and `react-native-charts` is built on.

`react-native-skia` is the one exception. SDK 58 bundles `@shopify/react-native-skia` 2.14, the last
release under that name; v3 moved to `react-native-skia` and draws through Graphite, so `expo install`
and `expo-doctor` flag it — that is expected. v3 needs Android API 26 (Vulkan 1.1), which the
playground sets through `expo-build-properties`.

**A style that reaches a `View` is typed as that component's own prop, never `StyleProp<ViewStyle>`.**
React Native 0.88's `View` takes its generated style type, and every Expo app's `expo-env.d.ts` loads
`expo/types`, which widens the public `ViewStyle` with web-only values (`position: "fixed"`, a string
`backgroundImage`) that the generated type refuses. Nothing in this repository loads `expo/types`, so
`bun run typecheck` passes and only `verify:expo` fails — write `ViewProps["style"]`, or
`ComponentProps<typeof X>["style"]` for a third-party view, and let `StyleSheet.flatten` infer.

A native module the SDK does not bundle is **not** catalogued, because the catalog is that list
and nothing else. `react-native-pulsar` (`^1.7.0`), `react-native-teleport` (`^1.2.2`) and
`@maplibre/maplibre-react-native` (`^11.5.0`) are the three today; each workspace that needs one
repeats the range verbatim, and a bump is a search for the range rather than a catalog edit.

`@types/react` is catalogued for the same reason a native module is, and it was added after the
proof: four packages declared three different ranges (`^19.2.0`, `~19.2.2`, `^19.2.18`), so two
copies were always installed and only bun's hoisting order decided which one landed at the root.
Rename a package and that order changes — `packages/react-native-ui` then compiled against a different
`@types/react` from the app, every `ComponentRef<typeof Animated.View>` collapsed to `never`, and
`tsc` blamed `pressable.tsx`.

`typescript` is catalogued for `@types/react`'s reason — eleven workspaces each pinned it — and is
the second exception to the SDK rule. It is the native **TypeScript 7** compiler — what an editor
and a bare `tsc` load. Expo SDK 58 expects `~6.0.3`, so
`apps/playground` lists `typescript` under `expo.install.exclude` — without it `expo install --check`
flags it and `--fix` would put 6 back.

**`typecheck` is `bun check`, not `tsc`.** Every workspace's `typecheck` script is
`bun check --no-script` ([docs](https://bun.com/docs/runtime/check)): TypeScript 7 compiled into Bun,
reading the same `tsconfig.json` and reporting the same errors as `tsc` 7. A forced
`turbo typecheck` spends about 6s type checking across the workspaces, where `tsc` 7 spent about 16s
and `tsc` 6 about 40s — the playground alone went 12.4s → 3.8s → 1.5s. The turbo wall time barely
moves, because `@delacour/web#codegen`'s `vite build` is its critical path.

- **`--no-script` is not optional.** `bun check` runs a `check` script when the package has one, and
  every workspace's `check` is Biome. Without the flag, `typecheck` would lint.
- **Bun ≥ 1.4.4.** 1.4.3 and earlier have no working builtin, pass `--no-script` through to Biome,
  and fail with `` `--no-script` is not expected in this context `` — run `bun upgrade`. That is
  also why one Bun version is pinned everywhere: `packageManager`, every workflow's `bun-version`,
  `apps/web/Dockerfile`, `apps/playground/eas.json` and the EAS workflows.
- **The checker's TypeScript is Bun's** (`bun -p process.versions.typescript`), not the catalog's.
  Bump Bun and `typescript` together, or the editor and the gate disagree.
  `scripts/toolchain.test.ts` fails on any of the three drifting: a Bun pin that differs from
  `packageManager`, a `typecheck` script that is not `bun check --no-script`, or Bun's TypeScript
  outside the catalog range.
- `bun check` loads no language service plugins and never writes a file.

TypeScript 7's npm package no longer exports the classic compiler API: `exports["."]` is only
`lib/version.cjs`, and `typescript/unstable/*` has no in-process parser — a `SourceFile` comes from a
`Program` on the Go server, over IPC. Three build-time scripts need `preProcessFile` and
`createSourceFile`, so they import **`typescript-6`**, an npm alias of `typescript@~6.0.3`, declared
only where they live:

| File | Uses |
| --- | --- |
| `packages/cli/src/registry/scan-imports.ts` | `preProcessFile` — type-only imports and `export type … from`, which `Bun.Transpiler` drops (cli rule 2) |
| `apps/playground/scripts/previews/demo-source.ts` | `createSourceFile` and the node guards, to read a demo's `meta` and imports |
| `apps/playground/scripts/previews/spec-source.ts` | the same, to read a spec's `capture` calls |

Write `from "typescript-6"` for the compiler API; `from "typescript"` type-checks as nothing but a
version string. Drop the alias when `typescript/unstable/ast` grows a synchronous parser.

The one TypeScript that does **not** follow the catalog is the `verify:expo` scaffold's
(`packages/cli/scripts/verify/harness.ts`): it models a consumer's freshly created Expo app, so it
pins whatever Expo's template ships.

**Bump a version in the catalog, never in a package.** Two versions of a native
module register twice and break at runtime — which is also why `react-native-ui`
declares every native module as a **peer** dependency rather than a dependency.

## `linker = "hoisted"` is load-bearing

`bunfig.toml` sets it, and Metro is the reason:

> Metro resolves modules by walking `node_modules` directories and cannot see
> through Bun's default isolated layout (packages hidden under
> `node_modules/.bun`). A hoisted, flat `node_modules` is what React Native
> tooling expects; without this, Metro fails to resolve `@expo/metro-runtime`
> and the bundle never builds.

Do not remove it, and do not switch a package to an isolated install. Even
hoisted, Bun materialises a second copy of some native modules under the app,
which is why `apps/playground`'s `metro.config.js` pins twelve of them — plus `react` and
`culori`, for a single copy of each — to the workspace-root copy and its `tsconfig.json` pins
`react-native` the same way. `react-native-teleport`, outside the catalog, is one of the twelve.

## `trustedDependencies`

None. `@shopify/react-native-skia` 2 needed one — its `postinstall` copied the prebuilt
`.xcframework`s into its own `libs/`, and blocked, the iOS build failed at link time. `react-native-skia`
3 ships its binaries as npm packages (`react-native-skia-graphite-apple-*`, `react-native-webgpu-dawn`)
and runs no install script, so the list went with it.

## Releases

Four packages reach npm — `delacour` (the CLI), `@delacour/react-native-ui`, `@delacour/react-native-charts`
and `@delacour/react-native-bottom-sheet`.
Everything else in the workspace is `private: true`, which is the only thing stopping
`changeset publish` from putting `@delacour/tsconfig` and friends on the registry the first time
it runs.

**Libraries are scoped; the CLI is not.** The `@delacour` org on npm is ours, so every library that
publishes lives under it, named for what a consumer installs rather than for its workspace folder —
`packages/react-native-ui` publishes as `@delacour/react-native-ui`, because the thing in the import is
React Native and the folder name is an internal detail nobody types. The CLI stays the bare `delacour` because it is typed, not imported:
`bunx delacour add button` is the whole point of it. Moving a private package to published needs no
rename, only `private: true` removed and the manual first publish below.

The two libraries were published as `delacour-react-native-ui` and `delacour-react-native-charts`
while the org belonged to someone else. Those names are deprecated on npm with a pointer here and
take no further versions — do not publish to them.

`@delacour/react-native-charts` is public because it has to be: `react-native-ui` ships raw `.tsx`, so the
`import … from "@delacour/react-native-charts"` in `chart.tsx` is in the published tarball and gets resolved by
a stranger's Metro. It is an **optional peer** of `react-native-ui` rather than a dependency — a
dependency may be nested, two copies mean two chart contexts, and a correctly-nested
`<Chart.Line>` then throws "must be used inside a `<Chart>`" from inside a `<Chart>`.
`@delacour/react-native-bottom-sheet` is public, and an optional peer, for exactly the same reasons:
`bottom-sheet.tsx` imports it, and two copies would be two sheet contexts.

Releases are driven by [Changesets](https://github.com/changesets/changesets). A change that
should ship adds one:

```bash
bun run changeset          # pick packages, pick a bump, describe it
```

Commit that markdown file alongside the change.

**The four published packages share one version.** They are a single `fixed` group in
`.changeset/config.json`, so a changeset naming any of them moves all four — the CLI included,
changed or not. `delacour@x.y.z` therefore always ships beside `@delacour/react-native-ui@x.y.z` and
the two engines at `x.y.z`, and a release is one tag, `vx.y.z`. `.github/changeset-config.test.ts`
fails if the group and the published set drift apart.

From there the packages ship on two lines:

| Line | npm dist-tag | Version | Published by | When |
| --- | --- | --- | --- | --- |
| alpha | `alpha` | `x.y.z-alpha.<datetime>` | `.github/workflows/alpha.yml` | Every push to `develop` that carries a pending changeset |
| stable | `latest` | `x.y.z` | `.github/workflows/release.yml` | The `vx.y.z` tag `promote.yml` pushes when the version pull request is merged |

### The flow

Three workflows, one hop each, copied from warden's:

```
 feature PR ─▶ develop ─▶ version.yml ─▶ "🔖 chore(release): vX.Y.Z" PR ─▶ develop
                                                                           │
                              promote.yml ◀────────── squash merge ────────┘
                              │ fast-forward main, push tag vX.Y.Z
                              ▼
                              release.yml (tag push)
                              │ build: tag on main? versions = tag? checks, registry, CLI, npm pack
                              │ publish: GitHub Release + npm publish (charts, bottom-sheet, ui, cli)
                              ▼
                              npm @latest      main ─▶ Railway production ui.delacour.co.nz

  every push to develop ─▶ alpha.yml (npm @alpha) and Railway staging ui.staging.delacour.co.nz
```

```mermaid
flowchart TD
    A[feature PR] -->|squash merge<br/>develop-protected| E[(develop)]
    E -->|push| S[Railway staging]
    E -->|push| F[alpha.yml<br/>snapshot → npm alpha]
    E -->|push| V{version.yml:<br/>pending changesets?}
    V -->|yes| N[open or update<br/>🔖 chore release: vX.Y.Z]
    N -->|ci.yml signs off,<br/>maintainer squash-merges| E
    E -->|push| P{promote.yml:<br/>version commit?}
    P -->|no| Z[exit green]
    P -->|yes| M[fast-forward main]
    M --> T[push tag vX.Y.Z]
    M --> PR[Railway production]
    T --> R[release.yml build<br/>tag on main, checks, pack]
    R --> Q[release.yml publish<br/>GitHub Release + npm latest]
```

| Workflow | Trigger | Does |
| --- | --- | --- |
| `version.yml` | push to `develop` | With pending changesets, runs `bun run version` (`changeset version` + `bun install --lockfile-only`) on `changeset-release/develop` and opens or updates the version pull request. Skips the version commit itself, and any commit that is no longer `develop`'s tip |
| `promote.yml` | push to `develop` | Finds the newest unreleased version commit in history, fast-forwards `main` to it and pushes the annotated tag `vX.Y.Z`. Runs no repo code |
| `release.yml` | push of a `v*` tag | `build` refuses a tag not on `main` or not matching every published `package.json`, runs typecheck/check/test, checks the registry, builds the CLI and `npm pack`s all four. `publish` cuts the GitHub Release and `npm publish`es each tarball not already on npm |

### Alpha: every merge

`alpha.yml` runs `.github/changeset-alpha.ts` on every push to `develop`. With no pending changeset
it exits green — a docs-only merge, or the version commit itself. Otherwise it runs
`changeset version --snapshot alpha`, which gives all four packages (they are `fixed`) the version
the next release would give them plus an `-alpha.<datetime>` suffix — `useCalculatedVersion` and
`prereleaseTemplate` in `.changeset/config.json` set that shape. The suffix is a 14-digit number, so
each snapshot sorts after the one before it. The bump is never committed: the runner's tree is
thrown away, and the changesets stay pending for the release.

Each unpublished snapshot then goes to npm with `npm publish --tag alpha`, directly. `latest` is
never touched. No git tag and no GitHub Release is cut: a snapshot is a build, not a release.

After a stable release `alpha` still names the last snapshot, which is older than the new
`latest`, until the next merge with a changeset publishes a new one.

### Stable: merge the version pull request

`version.yml` keeps one pull request open from `changeset-release/develop` into `develop`, titled
**🔖 chore(release): vX.Y.Z** — the version merging it will ship. `changeset status` names that
version before `changeset version` runs, so the title and the commit message carry it, and the
squash lands on `develop` as `🔖 chore(release): vX.Y.Z (#n)`. With nothing pending the title falls
back to `version packages`, which only ever names the run that closes the pull request.

It holds what `changeset version` produces — every pending changeset consumed into stable versions
and changelogs, and `bun.lock` regenerated to match. Each merge to `develop` rebuilds it on top of the
new tip, so it always describes the release that merging it would cut. It is an ordinary pull
request, except that `ci.yml` signs it off rather than a person: the app's push starts `ci.yml` on
`pull_request`, the checks plus `verify-expo` run, and its `signoff` job writes the statuses.

**Merging it is the release.** `promote.yml` does not trust the push it was started for to be the
version commit: a concurrency group keeps one pending run, so a later push to `develop` can evict the
version commit's queued run. Every run instead walks history for the newest commit that changed
`packages/cli/package.json`'s version, and promotes it when all four published packages agree on that
version there, no changeset was left at that commit, and tag `vX.Y.Z` does not exist yet. It
fast-forwards `main` to that commit — never forced; if `main` is not an ancestor it fails, because a
force would rewind what Railway serves — and pushes the tag, which starts `release.yml`. Anything
`develop` gained after the version commit waits for the next release.

`version.yml` has the matching guard the other way round: changesets/action force-pushes
`changeset-release/develop` from the commit its run started on, so a re-run of an old run would put
an older release plan back. It only versions from `develop`'s tip.
`.github/release-detect.test.ts` runs both `detect` scripts against throwaway repositories.

**Every step is safe to re-run.** `promote.yml` skips a version whose tag exists, finishes a run that
moved `main` but never pushed the tag, and its `main` push is a no-op once `main` is there. `release.yml`'s GitHub Release step replaces assets on a release that
already exists, and its npm step skips any `name@version` npm already serves, so
`gh run rerun --failed` finishes a partial publish.

Fast-forwarding `main` is also what deploys `ui.delacour.co.nz`, so the production docs move with
each release and not with each merge, and land with the npm publish the same tag starts.

### The CLI follows its own line

A CLI reads the registry at the commit it was built from, so an alpha CLI can hand over components
that use an API only the alpha packages have. `packages/cli/src/project/channel.ts` reads the CLI's
own version: an `-alpha` build installs Delacour packages as `@alpha`, a stable one installs them
untagged from `latest`. The documented commands are `bunx delacour@latest` and a bare
`bun add @delacour/react-native-ui`; `@alpha` is how a consumer opts into the snapshot line.

### npm authentication

**Both workflows authenticate with OIDC — there is no npm token.** Each package has two trusted
publishers on npmjs.com, bound to this repository and a workflow filename:

| Workflow | Environment | Allowed action |
| --- | --- | --- |
| `alpha.yml` | — | `npm publish` |
| `release.yml` | `release` | `npm publish` |

The binding is the filename (and, for `release.yml`, the environment): rename either and its
publishes are refused until the publisher is recreated. There is no staging and no 2FA approval —
merging the version pull request is the approval, as in warden. The `release` environment has no
required reviewer; its deployment branch policy limits it to `v*` tags.

`release.yml`'s `publish` job never installs or runs repo code: `build` packs the tarballs with a
read-only token and no registry secret, and `publish` uploads them byte for byte with
`--ignore-scripts`, engines before `@delacour/react-native-ui` (which peers on both) and the CLI last.
Both npm jobs run on `ubuntu-latest` because sigstore only attests GitHub-hosted runners.
`bun publish` cannot do any of this: it has no OIDC or provenance support, so the publish call is
npm's even though install and build are Bun's.

**Only the release app may create `v*` tags.** A tag push publishes, so `.github/rulesets/release-tags.json`
(`release-tags`) restricts creating, moving and deleting them to repository admins and the app, and
`release.yml` refuses a tag whose commit is not on `main`.

**The GitHub side is a GitHub App, not a PAT.** `version.yml` and `promote.yml` mint a short-lived
installation token from the `delacour-release` app with `actions/create-github-app-token`. That
token does what `GITHUB_TOKEN` cannot. It pushes the version pull request's branch: a push made with
`GITHUB_TOKEN` starts no workflows, so `ci.yml` would never run on that pull request, and its
required `signoff` statuses would never be written. It fast-forwards `main`, which `main-protected`
lets only its bypass list update — the app is on it, as an `Integration` actor whose `actor_id` is
the app id. And it pushes the tag, which has to start `release.yml`.

An app rather than a PAT because a fine-grained PAT expires within a year and belongs to one
person; the app does neither, and its token lasts an hour. There is deliberately no fallback to
`GITHUB_TOKEN`: the first release run under the old flow fell back to it silently, got as far as the
push to `main`, and was refused there with a ruleset error that named neither the missing secret
nor the token.

The app is owned by the `delacournz` organisation, installed on this repository only, with no
webhook and three repository permissions, all read/write:

| Permission | For |
| --- | --- |
| Contents | Pushing `changeset-release/develop`, `main` and the tags |
| Pull requests | Opening and updating the version pull request |
| Workflows | Either push, whenever the commits it carries touch `.github/workflows/**` — GitHub refuses those from a token without it |

Its id and key reach the workflow as a variable and a secret:

```bash
gh variable set RELEASE_APP_ID --repo delacournz/delacour-ui --body <app id>
gh secret set RELEASE_APP_PRIVATE_KEY --repo delacournz/delacour-ui < <downloaded>.private-key.pem
```

Rotating the key is generating a new one on the app's settings page, setting the secret again and
deleting the old key there. Uninstalling the app, or removing it from `main-protected`'s or
`release-tags`' bypass list, stops every release at `promote.yml`.

The first publish of a package has to be manual: npm can only bind a trusted publisher to a package
that already exists. Publish it by hand once (`npx npm@latest publish --access public --tag alpha`,
2FA), then on npmjs.com under **Settings → Trusted publishers** bind GitHub Actions to repository
`delacournz/delacour-ui` twice — workflow `alpha.yml`, and workflow `release.yml` with environment
`release` — and add it to the `fixed` group, `release.yml`'s pack and publish lists and
`.github/changeset-config.test.ts`.

`verify:expo` does not wait for that: it packs each
workspace package a registry item depends on (`@delacour/react-native-charts` for `chart`,
`@delacour/react-native-bottom-sheet` for `bottom-sheet`) and adds the tarball to the scaffolded app
before `add`, so the check covers this branch's engines rather than whatever npm last served — and
passes before a package exists there at all.

The registry the published CLI reads is pinned to the **commit** being released, not the tag — a
SHA is immutable. See `packages/cli/AGENTS.md`.

## Deployment

`apps/web` is deployed on Railway as a Docker image built from
[`apps/web/Dockerfile`](apps/web/Dockerfile) (repo-root context, trimmed by the root `.dockerignore`).
The service itself — builder, `dockerfilePath`, watch patterns, variables, domains — is declared in
`delacournz/delacour-monorepo`'s `apps/ui/infra/railway.ts`, not here: there is no `railway.json` or
`railpack.json` in this repo, and adding one would fight that config. Any variable the build reads
must be an `ARG` in the Dockerfile, or the build never sees it.

| Branch | Environment | Host |
| --- | --- | --- |
| `develop` | staging — every merge | `ui.staging.delacour.co.nz` |
| `main` | production — every release | `ui.delacour.co.nz` |

`bun run previews` must never run in CI or in a deploy — it drives an iOS simulator and needs a Mac
with Xcode. Its outputs are committed so the site builds on a simulator-less runner.

`apps/web` also serves the deep-link association files — `/.well-known/apple-app-site-association`
and `/.well-known/assetlinks.json` — for both hosts. iOS reads its copy when the app is installed
and caches it, so **the docs deploy has to land before a playground build is installed**, or that
binary intercepts nothing until it is reinstalled.

`apps/playground` ships through EAS instead, from `apps/playground/.eas/workflows` — dev clients on
demand, and a push to `release/playground/x.y.z` running `release:prod`, which takes its version
from the branch name, ships an OTA update when the fingerprint already has a binary, and only
builds and submits when it does not, tagging every binary and update it ships on GitHub. It is a separate
pipeline from the docs site and shares nothing with it; the details, including why none of those
workflows set a `working_directory`, are in
[apps/playground/AGENTS.md](apps/playground/AGENTS.md#eas).

## Hooks

`prek` installs on `postinstall`. Two stages, configured in
`.pre-commit-config.yaml`:

| Stage | Runs |
| --- | --- |
| pre-commit | `scripts/pre-commit-biome.ts` — Biome `check --write` on staged files, re-staging anything it fixed |
| pre-push | `bun run typecheck` across every workspace |

`@delacour/web#typecheck` depends on `@delacour/web#codegen` in `turbo.jsonc`, which is what
makes the pre-push hook usable at all: TanStack Router generates the gitignored
`apps/web/src/routeTree.gen.ts` during `vite build`, so on a fresh clone `tsc` used to fail with a
wall of `Property '_splat' does not exist on type 'never'` before anything had been built. The edge
is scoped to `apps/web` on purpose — no other workspace needs a build to typecheck.

A commit can therefore rewrite its own staged files. If a commit fails, the fix
is usually already applied and staged — re-read the diff before changing
anything.

## Patches

None. There was one — `patches/expo-modules-jsi@57.0.5.patch`, which declared
`retainRuntimeScheduler` / `releaseRuntimeScheduler` for Swift bridging — and
`expo-modules-jsi@57.1.0` ships those declarations itself, so it was removed
along with the `patchedDependencies` entry that applied it.

**A patch keyed to an exact version silently stops applying when the version
moves, and the lockfile is the only thing holding it still.** That is what
happened here: something already required `~57.1.0` while `bun.lock` still
pinned `57.0.5`, so every install reproduced the patched tree and no install
ever said the patch had become unnecessary. It surfaced only when a new
workspace package forced a re-resolve and `--frozen-lockfile` began failing.

If a patch comes back, pin the patched package explicitly rather than relying
on the lockfile to do it, and re-check the patch whenever the Expo SDK moves.

## Conventions

**TypeScript.** No `any` — type everything. Discriminated unions for type-based
shapes; `@delacour/types`' `Result` is the house example.

**Tests.** Write them first. Colocate as `{name}.test.ts` beside the source. Run
`bun test <path>` after each change and the related suites before committing.
`react-native-ui` has two kinds: `*.test.ts` pure-logic suites under `bun test`, and a
`{name}.render.test.tsx` per component under Jest (`bun run test:render`) — React Native ships
Flow-typed source Bun's transpiler cannot parse, so mounting a component needs jest-expo. See
`packages/react-native-ui/src/test/AGENTS.md`. Layout, animation and real gestures are still
verified in the playground on a simulator.

**Files.** Kebab-case, enforced by Biome. The exception is `apps/playground/src/app`,
where Expo Router derives route names from filenames.

**JSX.** No comments inside markup — no `{/* … */}` in a render tree. The
explanation goes in the component's doc comment or above the `return`.

**Commits.** Gitmoji prefix, conventional type, package scope:

```
✨ feat(react-native-ui): add Tabs with a swipeable pager and a measured indicator
🐛 fix(react-native-ui): fade a Tabs separator only while the pager crosses it
🎨 style(react-native-ui): adjust Switch content text sizes
```

`✨ feat` · `🐛 fix` · `🔧 chore` · `📝 docs` · `🎨 style` · `♻️ refactor` ·
`✅ test` · `🚧 wip` · `👽️ types`. Commit messages end at their last real line —
no trailers. Pull requests target `develop`; `main` moves only on a release — see [Branches](#branches).

**Documentation is part of the change.** `react-native-ui`'s docs are updated in the
same commit as the code, and `bun test` fails by name for a component folder with
no `AGENTS.md`. That test exists because `Radio` shipped undocumented and nothing
caught it for fifteen commits.

**Screenshots are part of the change too.** A pull request that alters what
anyone sees carries them, and recaptures them in the same push that moves the
pixels — a body showing a control the branch no longer has is worse than a body
showing none, because nobody reads a pull request twice. For the docs site,
`cd apps/web && bun run screenshots` shoots the set; where the images go, and why
they are keyed to a commit rather than overwritten, is in
[apps/web/AGENTS.md](apps/web/AGENTS.md#pull-request-screenshots).

**A component that looks different is recaptured in the same branch, before the pull request
opens.** A demo's capture hash covers the demo, not the component it renders, so an incremental
`bun run previews` after a change to `button.variants.ts` re-captures nothing: the docs site goes on
showing the old Button, and every Dialog that renders one, until someone asks. The rule:

- **What triggers it.** A change under `packages/react-native-ui/src/components/<name>/`, its demos
  (`apps/playground/src/demos/<name>/`) or its spec (`apps/playground/e2e/previews/<name>.e2e.ts`),
  under `lib/`, `styles/` or `hooks/` that a component renders through, or in an engine
  (`packages/react-native-charts`, `packages/react-native-bottom-sheet`). `bun run previews:affected`
  walks the import graph from the diff and prints the components and the command.
- **What is exempt.** A change that cannot move a pixel: tests and fixtures, `AGENTS.md` and other
  markdown, types-only edits, comments, and logic no capture exercises (a callback's arguments, an
  accessibility label, an error message). The test is whether any captured demo would render
  differently; when unsure, recapture — an unchanged picture costs one run, a stale one ships.
- **The command.** `bun run previews -- -- --only <name>[,<other>] --force --headless`, then commit
  `apps/web/public/previews/**` and `apps/web/src/previews/manifest.ts`. `--force` because the
  component's source is not in the hash; drop it only when the demo or spec itself changed. A
  harness change (`src/app/preview.tsx`, the spec helpers, a stylesheet) is a full `--force` run,
  with the user's approval — see [apps/playground/AGENTS.md](apps/playground/AGENTS.md#capturing-preview-media).
- **The pull request embeds them when it is created**, not in a follow-up: push, then put
  `bun run previews:pr-table`'s before/after table in the Screenshots section. The images are
  `raw.githubusercontent.com` URLs pinned to the base and head SHAs — the same commit-keyed rule as
  the screenshots above, with no `assets/` branch, because previews are committed. Whatever creates
  the pull request — `gh pr create` or the `dlc-pr` skill — does this before it submits.

The `recapture-previews` skill (`.agents/skills/recapture-previews/`) walks the whole loop.

**Agent rules and skills live in `.agents/`, and `.claude/` only links to them.** `.agents/rules/` and
`.agents/skills/` are the source; `.claude/rules` and `.claude/skills` are symlinks to them, which is
where Claude Code looks. Add or edit under `.agents/` — a file written through the link lands there
anyway, but a new directory made beside the link in `.claude/` would split the set in two.

## Generated, do not edit

`apps/*/ios`, `apps/*/android` (`expo prebuild`), `.expo`, `.turbo`,
`apps/playground/src/uniwind-types.d.ts` (Uniwind's Metro plugin),
`apps/playground/assets/{icon*,splash-icon*}.png` and `apps/web/public/{favicon*,icon-*,apple-touch-icon}.*`
(`bun run icons`, in each app — the source is `packages/brand`),
`apps/web/src/og/heroes.ts` and `apps/web/src/og/frames/**` (`bun run og-assets`, in `apps/web`),
`apps/playground/src/demos/registry.ts` (`bun run gen-demos`), and `react-native-ui`'s
`package.json` `exports` map (`bun run gen-exports`).
