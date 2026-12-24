---
paths:
  - "apps/playground/.eas/**"
  - "apps/playground/eas.json"
  - "apps/playground/eas-workflows.test.ts"
  - "apps/playground/scripts/eas-*"
  - "apps/playground/src/lib/observe*"
  - "apps/playground/app.config.ts"
---

# EAS builds, updates and metrics

## EAS

The EAS project is `@delacour/delacour-ui`, and `owner`, `slug` and
`extra.eas.projectId` in `app.config.ts` are what bind this app to it. The
project id is written by hand because `eas init` refuses to edit a dynamic
config, so losing it makes the next `eas` command offer to create a second
project — which is exactly how this app briefly ended up pointing at a stray
`delacour-ui-playground`. `slug` must keep matching the project on expo.dev.

Four workflows live in `.eas/workflows`, and `eas.json` carries the build
profiles they name. Do not rename a profile: the YAML matches them by string.

| Workflow | Trigger | Does |
| --- | --- | --- |
| `build:native:dev` | manual | Fingerprints, then builds only what has no matching binary — Android dev client, iOS dev client, iOS simulator (`cicd`) |
| `build:native:prod` | manual | Builds both platforms unconditionally, submits and tags both — the forced full rebuild |
| `release:prod` | push to `release/playground/x.y.z`, or manual | Parses the version, then reuses a matching binary and ships an OTA update; builds and submits when the fingerprint is new, or when the push is marked `[native]`. Tags every binary and update it ships |
| `submit:native:prod` | manual | Submits store binaries that already exist, builds nothing |

**A push to `release/playground/x.y.z` is usually not a build.** `release:prod`
fingerprints first: a push that changes no native dependency reuses the existing
production binary and ships an OTA update to the `production` channel. Only a
push that moves the fingerprint builds and submits. So pushing again to the same
release branch is cheap — it is the same economy
[Fingerprints are the whole economy](#fingerprints-are-the-whole-economy)
describes.

**The channel has to be linked, and the workflow checks.** A binary on channel
`production` only receives updates from a branch pointed at that channel, and
nothing links the two: the channel is created by the first build, `eas update`
publishes to the branch, and the server answers an unlinked channel with `There
are no branches linked to the channel for the current request`. That is why
TestFlight build 5 kept its embedded bundle on 2026-09-22 while the fix sat
published on the branch. `check_update_channel` runs
`scripts/eas-check-channel.ts` before either publish job, and fails the run with
the one-line fix — `eas channel:edit production --branch production` — rather
than publishing to nowhere.

**A custom job starts from nothing.** Unlike the pre-packaged `type:` jobs, a job
with only `steps` gets no source, no `node_modules` and no `eas` on the PATH. The
first version of `check_update_channel` had none of the three and failed on
`Module not found "scripts/eas-check-channel.ts"`. It now opens with
`uses: eas/checkout` and `uses: eas/install_node_modules` — the second because
`eas channel:view` evaluates `app.config.ts`, which imports
`@delacour/design-system` — and the script runs `bunx eas-cli@latest`, which is
what Expo's own `update` job does. `EXPO_TOKEN` *is* set in a custom job, to the
workflow's robot token, so nothing needs passing. Any custom job added later
needs `eas/checkout` at least, and `eas-workflows.test.ts` fails by job name
when one runs a `scripts/` file without it — `eas workflow:validate` passed the
broken job, so it cannot be the guard. `install_node_modules` is only for a
script that imports something or evaluates the config; the tag jobs below do
neither and skip it.

**To force a full native build anyway, put `[native]` in the head commit
message.** Under squash merge that is the pull request title. `release:prod`
reads `github.commit_message`, and a marked push skips the OTA jobs and runs
`Build` and `Submit` on both platforms even though the fingerprint already has a
binary — a fresh compile of everything, on TestFlight and the Play track in one
run. The manual form is `-F force_native=true`:

```bash
bun run eas:release:prod -F version=1.2.3 -F force_native=true
```

Prefer this over `build:native:prod` when the push is already happening: it is
one run, the version still comes from the branch, and the same fingerprint
economy resumes on the next unmarked push. The marker is case-sensitive and
lives only in the head commit — a `[native]` three commits back does nothing.

It is the only push trigger in this repo. `build:native:prod` used to carry one
on `release/app/*` and no longer does: two workflows triggering on one branch
double-build.

**`release/playground` must never exist as a branch itself.** Git refs are files,
so a branch at that exact name makes every `release/playground/*` ref
uncreatable — `cannot lock ref … 'refs/heads/release/playground' exists`. It did
exist briefly, and had to be deleted from origin before the first versioned
release branch could be cut.

### `NPM_TOKEN` is an EAS secret

EAS runs `bun install --frozen-lockfile` at the repository root, so the build installs every
workspace — including `apps/web`'s `@delacournz/otel-start`, which lives on GitHub Packages and
not npm. Without the token the build dies before anything native runs:

```
error: GET https://npm.pkg.github.com/download/@delacournz/otel-start/0.1.0/… - 401
```

`NPM_TOKEN` is therefore a project env var on expo.dev, visibility **secret**, in `development`,
`preview` **and** `production`. All three, because only the `production` profile names its
environment; the rest take EAS's default for their shape, and a profile that lands in an
environment without the token fails the same way. Installing only the playground's workspaces
was considered and rejected: EAS owns the install command, and a filtered install against a
hoisted, frozen lockfile breaks the single copies `metro.config.js` pins.

It is the same classic `read:packages` PAT, owned by a machine user, that Railway uses (GitHub Actions
uses its own `GITHUB_TOKEN`) — see `bunfig.toml`. Rotate it in both places at once:

```bash
cd apps/playground && bunx eas-cli@latest env:create --scope project --name NPM_TOKEN \
  --value <token> --visibility secret --environment development --environment preview \
  --environment production --force
```

### `working_directory` is deliberately absent

The skill this was scaffolded from tells monorepos to set
`defaults.run.working_directory` to the app's path. **That is wrong here**, and
the failure is not subtle:

```
Working directory "/home/expo/workingdir/build/apps/playground/apps/playground"
does not exist
```

`eas workflow:run` computes the app's path relative to the VCS root and uploads
it as the run's base directory, and the builder has already `cd`-ed there by the
time a step runs. A relative `working_directory` resolves *from* that base, so
naming the app path again nests it twice. Every job in every file therefore runs
from `apps/playground` with no `working_directory` at all — which is also why the
per-step `working_directory: .` overrides the skill ships were removed rather
than kept.

### Version comes from the branch, or from an input

`release:prod` reads the version out of the `release/playground/x.y.z` branch name
and exports it as `APP_VERSION`, which `app.config.ts` reads into `expo.version`.
A manual `eas workflow:run` has no `github.ref_name`, so both production
workflows also accept a `version` input and prefer it:

```bash
bun run eas:release:prod -F version=1.2.3
```

A release is therefore a **new branch**, and pushing again to an existing one
ships another OTA update at that same version — `appVersionSource: "remote"`
gives each push a distinct, incrementing build number, which is what TestFlight
actually distinguishes them by.

`extract_version` fails the run when neither source yields an `x.y.z`, before
anything builds, so a typo'd `-F version=1.2` or a push from the wrong branch
costs thirty seconds rather than two native builds and two store submissions.

**An absent EAS context renders as the literal string `undefined`.** This is the
one that will cost you an hour: `${{ inputs.version }}` on a push event and
`${{ github.ref_name }}` on an `eas workflow:run` are not empty — they are those
nine characters, which `[ -n "$VAR" ]` reads as a value. Both are normalised with
a `case` before anything tests them. The first real triggered run died on exactly
this, with `Invalid version format: 'undefined'`.

That is also why **`app.config.ts` checks the version's shape rather than its
presence**: `??` alone would let `undefined` through and stamp a binary with
`version: "undefined"`. The regex there is the same one the workflow uses.

Neither path sets the build *number*. `appVersionSource: "remote"` keeps that on
EAS, so run `bun run eas:sync-build-numbers` once before the first production
build — otherwise `autoIncrement` starts from nothing and the two platforms
drift. That script drives the interactive CLI through `expect`; macOS ships it,
a Linux runner needs `apt-get install -y expect`.

### Fingerprints are the whole economy

`runtimeVersion.policy` is `fingerprint`, which is the same hash the `get-build`
jobs match on. A commit that touches no native dependency reuses its existing
binary and ships as an OTA update instead of rebuilding; a commit that adds a
native module gets a new hash and a real build. Pinning a literal
`runtimeVersion` would decouple the two and serve updates to binaries that
cannot run them.

### Git tags

Every production binary and every OTA update is tagged on GitHub, on the commit
it came from, by `scripts/eas-tag.ts`:

| Tag | Is |
| --- | --- |
| `playground/build/ios/1.0.0+5` | the iOS binary 1.0.0, build 5 |
| `playground/update/ios/1.0.0+5/acfbadee` | an OTA update landing on that binary — the first eight characters of its update group |

Each is annotated with the expo.dev page for the build or the update group and
its runtime version, so `git show` on a tag answers "what is on TestFlight, and
from where". `git tag -l 'playground/update/ios/1.0.0+5/*'` lists every update a
binary has received.

`release:prod` runs four tag jobs and `build:native:prod` two, and each is gated
by `needs` alone: a skipped build or publish skips its tag, so a `[native]` run
tags only builds and an ordinary push only updates. Tag jobs run after the build
or the publish, never after the submit — `Submit Android Build` is red until the
service account key exists, and the Android binary is no less built for it.

**An update is named for the binary it lands on.** It has no version of its own —
it runs on whatever binary shares its fingerprint — so the version and build
number come from `get_*_build`, and the update group is what keeps two pushes to
one release branch apart. The jobs this replaced keyed update tags on the
*build* id, and the second OTA onto a binary would have collided with the first.
Those jobs were scaffolded commented out, called a `tag-build.ts` and a
`tag-update.ts` that never existed, and pushed nothing: `PUSH_GIT_TAG` was read
by nobody.

**It writes through the GitHub API, not `git push`.** The checkout has a `.git`
but no credentials for it, and a manual `eas workflow:run` uploads a local tree
whose remote is not GitHub at all. The API needs only a token and a commit GitHub
already has. The job's outputs reach the script as `env`, never spliced into
`run`, so `updates_json` — a commit message and all — never meets a shell parser.

**A tag is never moved.** One that already exists on the same commit is success,
so re-running a job cannot turn a finished release red; one on a different
commit fails the job. A manual run from a commit that was never pushed fails
too, with GitHub's `422` and the fix — push first.

`eas-workflows.test.ts` holds the YAML to the script: every production build job
and every publish job has exactly one tag job, each sets every variable
`REQUIRED_ENV` names for its kind, and none reads the other platform's outputs.

### Insights

`expo-insights` reports each cold start to EAS Insights — expo.dev → the project → **Insights →
App usage**. There is no config plugin and nothing to import: autolinking registers the native
module, and its `OnCreate` sends one `GET https://i.expo.dev/v1/c/<projectId>` per process. The
query carries the EAS client id, the app version, the platform and the OS version, and nothing
else — no screens, no events, no user. The client id is the per-install UUID `expo-eas-client`
generates, the same one `expo-updates` already sends as `EAS-Client-ID`.

It is a preview feature: free while it lasts, and Expo reserves the right to break it.

**Only a native build carries it.** Adding the package moved the fingerprint, so the next
`release:prod` push builds and submits by itself — no `[native]` needed. An OTA update cannot
deliver a native module, so a binary built before it reports nothing, however current its bundle.

**It reads `extra.eas.projectId`, and fails silently without it.** The module logs `Unable to get
the project ID` and sends nothing — no build error, no crash, an Insights tab that simply stays
empty. `app.config.test.ts` asserts the id is there and matches `updates.url`.

**Every build reports, dev client included.** The payload has no channel and no build profile, so
simulator sessions, warden runs and `bun run previews` land on the same chart as TestFlight and
the stores. The app version is the only field that separates them, and a local build stamps
`1.0.0` — read small numbers with that in mind.

**There is no consent prompt, by decision rather than omission.** The ping leaves from native code
before any JavaScript runs, and the module has no API to hold or cancel it, so an opt-in cannot gate
it. The app discloses it instead — on the privacy policy and on both stores' privacy forms, below.
[Observe](#observe) is disclosed the same way, though it is not in the same position: its
`dispatchingEnabled` option stops it at runtime, so an in-app switch or an opt-in could gate it.
None is wired today. Anything that needs consent later — custom events, identified users, replay —
needs its own SDK and a prompt.

**The privacy manifest says what the three Expo modules send.** `ios.privacyManifests` in
`app.config.ts` declares Product Interaction, Device ID, Crash Data, Performance Data and Other
Diagnostic Data — the launch ping and the screens Observe records, the install id all three modules
share, the crash message the update check carries and Observe's error reports, Observe's startup and
render timings, and the battery, thermal, network and frame readings it attaches — none linked,
none tracking. `app.config.test.ts` holds those declarations, and
`apps/web/src/lib/privacy.test.ts` holds the public policy to the same modules, down to the fields
the launch ping sends.

**An empty `NSPrivacyAccessedAPITypes` after prebuild is not a bug.** Expo's plugin writes the
collected types into `ios/DelacourUI/PrivacyInfo.xcprivacy`; the required-reason API entries
(UserDefaults, FileTimestamp, SystemBootTime) are aggregated from every pod's own manifest by React
Native's `pod install`. `expo prebuild --no-install` therefore shows the array empty. EAS always
installs pods, so a release build carries both — check the file after `pod install`, not before.

### What is not wired

- **`EXPO_TOKEN`.** `.env.example` is committed, `.env` is gitignored, and the
  `eas` script loads it. Generate a token per account under Expo → access
  tokens; without one the CLI falls back to whatever `eas login` session is on
  the machine.
- **The GitHub trigger.** `release:prod`'s `on.push` only fires once the EAS
  GitHub app is installed against `delacournz/delacour-ui`. Set that project's
  base directory to `apps/playground` so a triggered run resolves the same way
  `eas workflow:run` does. **Both are done** — the app is installed and the
  trigger has fired on a real push. The `eas:*` scripts remain the way to run
  anything by hand.
- **Android submission.** `submit.base.android` targets the `internal` track as
  a `draft`, and needs a Google Service Account key on the EAS project before it
  can push anything. iOS is ready: `ascAppId` and `appleTeamId` are set. Until
  the key exists, the first push that moves the fingerprint goes green on iOS and
  red on `Submit Android Build` — the build itself still succeeds.
- **`GITHUB_TAG_TOKEN`.** The tag jobs need a fine-grained GitHub token on
  `delacournz/delacour-ui` with **Contents** read and write, stored as an EAS
  secret in the `production` environment — the one a custom job loads by
  default, and each tag job names it explicitly:

  ```bash
  bun run eas -- env:create production --name GITHUB_TAG_TOKEN --value <token> --visibility secret
  ```

  Until it exists every tag job fails with that command in its log. The build,
  submit and publish jobs do not depend on a tag job, so the release itself
  still ships — the run is red only because it went untagged. A fine-grained
  token expires; a `401` in a tag job is usually that.
- **Store privacy declarations.** Both stores ask outside the code, and their answers have to
  agree with `ios.privacyManifests` and with [`/privacy`](https://ui.delacour.co.nz/privacy). App
  Store Connect → App Privacy: **Usage Data → Product Interaction** (Analytics), **Identifiers →
  Device ID** (Analytics, App Functionality), **Diagnostics → Crash Data** (Analytics, App
  Functionality), **Diagnostics → Performance Data** (Analytics) and **Diagnostics → Other
  Diagnostic Data** (Analytics), none linked to the user and none used for tracking, with the
  privacy policy URL set to `https://ui.delacour.co.nz/privacy`. Play Console → Data safety: **App
  activity → App interactions** (Analytics), **Device or other IDs** (Analytics, App
  functionality), and **App info and performance → Crash logs, Diagnostics and Other app
  performance data** (Analytics, App functionality), encrypted in transit, with the same URL.
- **CI on the release branch.** `.github/workflows/ci.yml` runs on a push to
  `release/playground/*`, so a push to a release branch is
  typechecked, linted, tested and built. Those checks are advisory here: GitHub
  and EAS run independently, so a red check does not hold the release back. It
  only tells you a push shipped something broken.

## Observe

`expo-observe` reports to the **Observe** tab of the EAS project: cold and warm
launch, time to first render, time to interactive, bundle load, update download
times, a render time per route (`cold_ttr` on first visit, `warm_ttr` after),
and JavaScript errors and native crashes. With `expo-insights`' launch ping (see
[Insights](#insights)) it is one of the app's two telemetry sources, and nothing
either sends identifies a person — installs are anonymous ids. Both are disclosed
on [`/privacy`](https://ui.delacour.co.nz/privacy), and `apps/web`'s
`privacy.test.ts` fails if either is installed without a disclosure naming it.

Three pieces, all in [`src/app/_layout.tsx`](../../../apps/playground/src/app/_layout.tsx):

- **`Observe.configure(observeConfig(…))` at module scope.** The expo-router
  integration is read once, when `ObserveRoot` first renders, and changing it
  after mount throws — so it cannot be an effect. The config itself is
  [`src/lib/observe.ts`](../../../apps/playground/src/lib/observe.ts), kept pure so `bun test` can reach
  it.
- **`export default ObserveRoot.wrap(RootLayout)`.** Marks time to first render.
  It renders a bare fragment, so it moves no layout.
- **`Observe.markInteractive()` in `RootLayout`'s effect.** It runs after every
  descendant's effect, so after the first screen has mounted — and nothing in
  this app loads after that, so it is the app's time to interactive. It is the
  raw call, not `useObserve()`'s, and deliberately not per screen: the hook
  attributes TTI to the route it is called in and has to be rendered inside
  that screen. A marker in the root `Stack`'s `screenLayout` was tried and
  recorded every screen's TTI against `/`, because a `screenLayout` renders
  outside the `SceneView` that provides a screen's own route path. With nothing
  to load, a per-route TTI would only have been the render time plus ~10 ms.

**The expo-router integration is opt-in**, and it is the part that answers
"what gets opened" — without it there are launch metrics and nothing per route.
Each metric is keyed by the route's segments, groups included —
`/(components)/chart/line` — with its params: `/preview`'s `component`, `demo`
and `theme` are the only ones any route reads, so nothing is filtered.

**Debug builds dispatch nothing.** A dev client's numbers are Metro and
unoptimised JS, and would drag the release percentiles. To prove the wiring from
a dev client, set `EXPO_PUBLIC_OBSERVE_IN_DEBUG=1` in `.env` and restart Metro;
it has no effect on a release build. Only the `production` profile builds
release binaries on EAS, so in practice the dashboard is TestFlight and store
installs — and any local `expo run:ios --configuration Release`, which is
indistinguishable from them.

**Source maps upload with every production build** (`uploadSourceMaps` in
`eas.json`), which is what turns a minified JS stack into file and line on the
dashboard. That key needs EAS CLI 22 or newer — older CLIs reject `eas.json`
outright — hence the `cli.version` floor. Two gaps, both upstream: an OTA
update's source maps are not uploaded, so an error from an update-delivered
bundle shows minified positions; and native crashes are not symbolicated.

**Adding it moved the fingerprint.** `expo-observe` is a native module, so the
first release push after it builds and submits rather than shipping an OTA
update — no `[native]` needed.

```bash
bun run eas -- observe:metrics-summary   # startup percentiles
bun run eas -- observe:routes            # per-route render and TTI
bun run eas -- observe:session           # one session's full timeline
```

Ingestion can be paused per project from the dashboard with no app change.
