---
paths:
  - "packages/react-native-ui/src/**/*.test.ts"
  - "packages/react-native-ui/src/**/*.test.tsx"
  - "packages/react-native-ui/src/test/**"
  - "packages/react-native-ui/jest.config.js"
---

# Testing

Two runners, split by file name, because one cannot do the other's job:

| Suite | Runner | Covers |
| --- | --- | --- |
| `*.test.ts` | `bun run test` | Pure logic — `cn`, `mergeProps`, `composeRefs`, the `tv()` variant functions, every `*.logic.ts` / `*.utils.ts` |
| `*.render.test.tsx` | Jest (`bun run test:render`, jest-expo) | A mounted component — role, name, accessibility state, callbacks, controlled and uncontrolled state, compound parts |

`bun test` cannot render anything: React Native ships Flow-typed source that Bun's
transpiler cannot parse. So the package's `test` script passes
`--path-ignore-patterns` for `*.render.test.tsx` — bare `bun test` does not, and
fails on every one — and Jest's `testMatch` takes only those. This is still
why a slotted variant definition lives in a `*.variants.ts` file free of React
Native imports — the class matrix is asserted in milliseconds by Bun, and a render
suite never asserts a class string.

**Every component has a render suite.** How to write one — the provider wrapper,
driving a control through accessibility actions because Jest has no touch system,
what each suite covers, how to add a native mock — is
[`src/test/AGENTS.md`](../../../packages/react-native-ui/src/test/AGENTS.md). `src/render-tests.test.ts` fails by
name for a component folder without `{name}.render.test.tsx`, so a new component
ships with one.

A render suite that finds a bug fixes the component in the same change. The
first one did: a disabled `Switch` still flipped on a screen reader's activation,
because only the pan was gated.

`separatorVariants` is the deliberate exception. It sits in `separator.tsx`, so
`bun test` cannot reach it and its class strings are asserted nowhere — the
reasoning lives in its doc comment and the behaviour is checked on a simulator.
A new single-element component that colocates its `tv()` takes the same trade.
A component with parts, or with a pure resolver, does not get to make it.

`src/display-name.test.ts` is the one test that reaches a `.tsx` at all, and it
does it by reading the file as **text** — walking `src/` with `node:fs`, matching
component declarations against `displayName` assignments, and importing nothing.
That is the move available whenever a convention is real but no renderer can
check it: assert against the source. `styles/tokens.test.ts` reads `tokens.css`
the same way, and `src/docs.test.ts` reads the folder tree.

`src/docs.test.ts` is why every component folder carries an `AGENTS.md`. It fails
by name for a folder with no doc, for a doc that is only a heading, and for a
component missing from the **Components** table in the package `AGENTS.md` — because a doc nobody can
find is the same failure one step later. It exists because `Radio` shipped
exported, tested and rendered in the playground and stayed undocumented for
fifteen commits, while nine bullets in other components already pointed at rules
nobody had written down. Documentation belongs in the commit that changes the
code, and this is what holds that.

`src/variant-axes.test.ts` is why every variant axis reaches its component's
`index.ts`. An axis is a `const` array and the union read off it —
`export type BadgeMaterial = (typeof BADGE_MATERIALS)[number]` — and the test
fails by name for either half missing from the folder's export lists. Declaring a
union that way is declaring it public; a union nothing outside the folder may
name is written as a plain string-literal type instead. It exists because
`Badge`, `Button` and `Surface` each grew a public `material` prop whose type and
values stayed behind the index, so a caller could pass the prop but not name it.

What a render suite cannot see — layout, animation, a real gesture, the native
modules `src/test/setup.ts` stubs — is still verified in `apps/playground` on a
simulator.

This is also why a component's pure decisions belong in its `*.variants.ts`
rather than inline in the `.tsx` — `resolveButtonLayout`, `resolveIconSizeClass`
and `resolveSpinnerRootClass` live there so the whole matrix is reachable from
`bun test`.

## Tests ship to consumers

A `*.test.ts` — and a `*.test-helpers.ts` or
`*.fixtures.ts` — goes into its item's `tests` list, and `delacour add --tests`
copies it beside the source. Two rules follow from a test landing in someone
else's layout:

- **A test reads off disk only from its own folder.** `join(import.meta.dirname,
  "../../styles/theme.css")` resolves here and nowhere else; the builder fails on
  it. Import `THEME_CSS` / `TOKENS_CSS` from `styles/theme-tokens.test.ts`
  instead — an import is rewritten with the copy.
- **A suite about the whole library lives at the root of `src`.** `docs.test.ts`,
  `display-name.test.ts`, `cn.parity.test.ts` scan every folder, belong to no
  item, and never ship.
