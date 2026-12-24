---
paths:
  - "**/package.json"
  - "bun.lock"
  - "bunfig.toml"
  - "scripts/toolchain.test.ts"
  - "apps/playground/metro.config.js"
---

# Dependency versions and the toolchain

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
fails at the linker rather than at install.

`react-native-skia` is the one exception. SDK 58 bundles `@shopify/react-native-skia` 2.14, the last
release under that name; v3 moved to `react-native-skia` and draws through Graphite, so `expo install`
and `expo-doctor` flag it — that is expected. v3 needs Android API 26 (Vulkan 1.1), which the
playground sets through `expo-build-properties`.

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
