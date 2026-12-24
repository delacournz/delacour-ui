---
paths:
  - ".changeset/**"
  - ".github/workflows/{version,promote,release,alpha}.yml"
  - ".github/*.ts"
  - ".github/rulesets/{main,release-tags}.json"
  - "packages/cli/src/project/channel*"
---

# Releases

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

## The flow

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

## Alpha: every merge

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

## Stable: merge the version pull request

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

## The CLI follows its own line

A CLI reads the registry at the commit it was built from, so an alpha CLI can hand over components
that use an API only the alpha packages have. `packages/cli/src/project/channel.ts` reads the CLI's
own version: an `-alpha` build installs Delacour packages as `@alpha`, a stable one installs them
untagged from `latest`. The documented commands are `bunx delacour@latest` and a bare
`bun add @delacour/react-native-ui`; `@alpha` is how a consumer opts into the snapshot line.

## npm authentication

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
SHA is immutable. See [the CLI rule](../cli/program.md#the-registry-ref-is-baked-in-at-build-time).
