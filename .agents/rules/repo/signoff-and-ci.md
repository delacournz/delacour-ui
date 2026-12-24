---
paths:
  - ".github/workflows/**"
  - ".github/workflows.test.ts"
  - ".github/rulesets/develop.json"
  - "scripts/signoff*"
---

# Signoff and CI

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
| push to `release/playground/*` | Advisory — see [apps/playground/AGENTS.md](../../../apps/playground/AGENTS.md#eas) |

It does not run on push to `develop` or `main`. A commit on `develop` is the squash of a pull request
signed off at its head; the merged tree can differ from that head when `develop` moved in between
(see [Branches](branches.md#branches)), and the next pull request's signoff covers it. `main` only
fast-forwards to a release commit, whose pull request `ci.yml` signs off on its own head. Railway does not wait on check suites, so no deploy depends on
one either. `scripts/signoff.test.ts` fails if `ci.yml` regains a push to `develop`, drops one of the
four pull request types, or stops skipping drafts and forks.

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
| `.turbo/cache` | `turbo-<job>-<os>-<arch>-<sha>`, restoring the newest `turbo-<job>-<os>-<arch>-` | `ci.yml`'s `typecheck`, `check`, `test` and `build`: a second push to a pull request replays every task whose inputs did not change. A hit is as trustworthy as a local one — the cache key's `inputs` are the contract (see [the turbo cache](turbo-cache.md)) |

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
