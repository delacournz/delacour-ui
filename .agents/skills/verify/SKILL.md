---
name: verify
description: Check a change to this repository before committing or opening a pull request — which suites to run for the files touched, which generated files have to be rebuilt, and what cannot be checked without a Mac. Use when asked to verify, test or validate a change, and before the final commit of any change to code.
---

# Verify a change

Run the row for what changed, once. Widen only when a check fails, or when the change is risky: the
release flow, the registry format, a native module, a shared token.

If `node_modules` is missing, run `bun install`. A 401 from `npm.pkg.github.com` means `NPM_TOKEN` is not
set in this environment. Report which checks that blocked; do not edit the lockfile or a manifest to get
past it.

## By area

| Changed | Run |
| --- | --- |
| Anything | `bun run check` and `bun run typecheck` |
| One module | `bun test <its test file>` while working, then its package's `bun run test` once |
| A component in `packages/react-native-ui` | `bun run test` and `bunx jest <name>` in that package, then the registry rebuild. Not bare `bun test`: it picks up the Jest suites and fails |
| A file added to or removed from a component folder, `hooks/`, `lib/`, `expo/` or `icons/` | `bun run gen-exports` in `packages/react-native-ui` first |
| `packages/cli`, or any copied source | the registry rebuild, then `bun test` in `packages/cli` |
| `init`, `add` or the shape of a copied file | `bun run verify:expo`, which scaffolds a real app and takes minutes |
| `apps/web` | `bun test` there, then `bunx turbo build --filter=@delacour/web` |
| A demo in `apps/playground` | `bun run gen-demos`, then `bun test` there |
| `scripts/` | `bun run test:scripts` from the root |
| `.github/` | `bun run test:release` from the root |
| `AGENTS.md`, `.agents/**` | `bun test ./scripts/agent-docs.test.ts` from the root, and `bun test test/docs-commands.test.ts` in `packages/cli` |

**The registry rebuild**, from the root. CI fails when the result differs from what is committed, so
commit it:

```bash
bunx turbo registry:build gen-install gen-skill --filter=delacour --filter=@delacour/web --filter=@delacour/skills
git status --short registry apps/web/src/registry/install.ts packages/skills/src/components.generated.ts
```

## See it work

A passing suite does not show that a screen looks right.

- **The site:** `bun run dev:web`, then open the page at 1440 and 390 pixels wide, in both themes.
- **A component:** `bun dev` in `apps/playground` on a Mac, then use the component's gallery.
- **The CLI:** `bun run cli:link`, then run the command in a scratch app.

Layout, animation, gestures, screen-reader speech and preview capture need a simulator. In a cloud or
Linux session, list the ones this change touches in the pull request as not checked.

## Before the pull request

- A change that should reach npm has a changeset.
- A decision that changed is changed in its `AGENTS.md` or rule, in the same commit.
- `bun run previews:affected` names nothing, or its media is recaptured (`recapture-previews`).
- The description says what was run and what was not.
