---
paths:
  - "packages/react-native-ui/src/components/**"
---

# Read the component's own doc first

Each folder under `packages/react-native-ui/src/components/` has an `AGENTS.md` with its axes, what
it refuses to do and the failure each rule prevents. Claude Code does not load those files by itself,
because the repository has a `CLAUDE.md` above them.

- Before changing a component, read `packages/react-native-ui/src/components/<name>/AGENTS.md`, and
  the doc of any component it renders.
- Update that file in the same commit when a decision in it changes. `src/docs.test.ts` fails for a
  folder without one.
- These files ship to consumers with the source. Do not mention Bun, a test file or a
  repository-only path outside a `registry:omit` span; `registry:build` fails on one.
