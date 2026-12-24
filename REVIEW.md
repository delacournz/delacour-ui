# Reviewing a change here

Report what would break for someone, with the evidence. The author reads every comment, so a list of
maybes costs more than it finds.

- **Evidence.** Each finding names a `file:line` and the input or state that goes wrong. If you could not
  trace it through the code, say so or leave it out.
- **Order.** Bugs first, then broken rules from an `AGENTS.md` or `.agents/rules/**`, naming the rule.
- **Nits.** Five at most, and only when nothing larger was found. Biome owns formatting and import order.
- **Scope.** Review the diff. A problem that was there before goes in one line at the end.

## Look hardest at

- A worklet that calls a module-scope helper, or reads a shared value during render. `bun test` cannot
  see either fail.
- A component file importing its own folder's `index.ts` or its own root, or another folder's root: the
  import cycle in rule 3 of `packages/react-native-ui/AGENTS.md`.
- Text colour set on a `View`, a raw palette colour, a `dark:` prefix, `tv` imported from
  `tailwind-variants`.
- Visible pixels changed with no recaptured previews and no note saying who still has to do it.
- A changed export, prop or default in a published package with no changeset.
- Registry source changed with no rebuilt `registry/`.
- A task reading a file outside its package that `turbo.jsonc` does not list as an input.
- A check, test or ruleset made weaker.

## Skip

`bun.lock`, `registry/**`, `apps/web/public/previews/**`, `CHANGELOG.md` files, and the other outputs in
the root `AGENTS.md` table "Generated, do not edit". Review the generator instead.
