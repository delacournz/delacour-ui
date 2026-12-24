---
paths:
  - "packages/cli/src/registry/{ship,build,canonicalise,rewrite,test-runner,classify}*"
  - "packages/cli/src/project/{jest-config,test-setup,test-scripts}*"
  - "packages/cli/src/commands/{render-tests,tests-choice}*"
---

# What a copied test and its Markdown need

## Tests ship in `tests`, not in `files`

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

## A copied test is written for the project's runner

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

## Markdown is canonicalised too, but differently

Each component folder's `AGENTS.md` travels with its source, so an agent in the consumer's
repository gets the design rules next to the code. It cannot go through `canonicaliseFile`, which
parses its input as TypeScript — `canonicaliseMarkdown` does the prose rewrite alone, so the copied
doc cites the consumer's paths rather than a package they never installed.

Its rewrites are the reason `applyRewrites` has two modes. A package subpath is cited in prose as
often as it is imported, so it is replaced everywhere; a relative specifier is anchored on its
surrounding quote, because `../icon` is a prefix of `../icon-set`.

## Render tests are Jest's alone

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
- **The test kit is an item: `test-kit`.** `src/test/setup.ts`, `render.tsx` and `mock-stub.ts` classify to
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

## `tests.enabled` is remembered

`native-components.json` carries `tests.enabled` beside `tests.runner`: the project's standing answer
to "Also install component tests?". `init` asks it on a TTY (`--tests` / `--no-tests` answer it
without asking; with no terminal and no flag nothing is written) and `add` and `update` follow it
when no flag is passed. `--tests` / `--no-tests` override it for the run **and** persist it
(`chooseTests` → `persistTestsEnabled`; an `update --dry-run` persists nothing). The MCP `add_components` and
`update_components` tools pass `tests` through unset, so they honour the config the same way.
Unset reads as `false`: a project that never answered gets no tests, as before.
