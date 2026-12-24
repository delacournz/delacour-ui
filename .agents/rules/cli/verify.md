---
paths:
  - "packages/cli/scripts/verify*"
  - "packages/cli/scripts/verify/**"
  - "packages/cli/test/**"
  - "packages/cli/src/**/*.test.ts"
---

# Testing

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
[Render tests](copied-tests.md#render-tests-are-jests-alone)) has to add them, and that is what the leg proves. Under it `doctor`'s **Test runner** and **Jest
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
