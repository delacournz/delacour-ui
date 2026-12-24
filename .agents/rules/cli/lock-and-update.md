---
paths:
  - "packages/cli/src/lock/**"
  - "packages/cli/src/update/**"
  - "packages/cli/src/ui/{merge,diff,normalise}*"
  - "packages/cli/src/commands/{update,diff}*"
  - "packages/cli/src/project/{formatter,git}*"
---

# The lock file and `update`

## The lock records the registry's text, never what is on disk

`native-components.lock.json` holds one entry per copied file: the ref it came from and a hash of
the text **as the registry served it**, after the alias transform and before anyone's formatter or
edits. `add` writes it; `update` reads it, and it is the only thing that lets `update` tell a
user's edit from an upstream change.

This reverses a decision this package used to document — "a lockfile would be one more thing to
drift from reality". It still is not the list of what is installed: `installedItems` reads the disk
for that, and a project with no lock is a supported state, not a broken one. What the lock adds is
the one fact the disk cannot hold, which is where a file started.

Four things follow, and each is easy to undo by accident:

- **After a merge, the entry is the hash of the registry's new text, not of the merged file.** The
  hash names the base the *next* update starts from. Hash what was written and every merged or
  formatted file reads as "edited" forever, with a base nobody can fetch.
- **The hash is the fast path and the safety check at once.** A local file that still hashes to its
  entry was never touched, so most files are settled with no fetch. And a base re-fetched from
  `ref` is only used if *it* hashes to the entry — `--ref develop` records a branch, the branch
  moves, and merging from the wrong base would silently revert upstream work.
  `classify` returns `untracked: base-unavailable` instead, and the file is left alone.
- **A commit pins the library's text, not what the CLI did to it.** A CLI from before `shipContent`
  wrote each `AGENTS.md` whole, so the same commit served through today's CLI hashes differently and
  every doc such a project edited came back `base-unavailable`. `fetchBase` therefore also offers a
  Markdown file as an older CLI served it — rewrites applied, nothing stripped — and keeps whichever
  candidate matches the hash. The hash still decides, so a moved branch gains nothing. Change what a
  copy strips again and the same thing recurs: add that era's text as a candidate there.
- **No file content is stored.** Rule 6 is what makes that possible: an item names the library's
  source at a commit, so `ref` is enough to fetch the base again.

## `update` never picks a side

A file both sides changed is merged by line (`ui/merge.ts`, over `node-diff3`). Where they changed
the same lines the file is written with git's conflict markers and the command exits `1`. An edit is
never overwritten, a file is deleted only under `--prune` and only if it was never edited, and a
file that already holds markers is not merged into a second time. `--overwrite` on `add` remains the
one flag that takes the registry's copy wholesale, and it is the user who has to type it.

**A clean merge that adds one line twice is a conflict.** Line by line, the project adding
`accessibilityLabel,` to a destructure and the registry adding the same line three lines lower are
two unrelated insertions, so both were taken — a duplicate parameter, reported `merged`, that no
longer parsed. `merge3` now counts each line both sides added (a line with no word in it — `}`, `);`,
a blank — is not counted), and when the clean result holds one more often than either side, it
writes the span between their common prefix and suffix as a single conflict instead.

**The one question it asks is asked afterwards, and never answers itself.** A file copied before the
lock existed that differs from the registry has no base, so the run skips it. With a TTY, `update`
then asks about the files it skipped — leave, merge from a ref the reader types, or replace — and
the answer is a *second pass* (`runUpdate` again, with `base` or `replaceUntracked` filled in), not a
new code path: by then everything else is current, so only those files move. Three things keep that
from eroding the rule above:

- **`replaceUntracked` is not a flag and must not become one.** It is set only by a person choosing
  it from a list whose default is "leave". Under `--yes`, `--json`, a pipe and every MCP call
  `output.interactive` is false, nothing is asked, and the files stay skipped.
- **A replacement goes through `unsafeToMerge` like a merge does.** It drops an edit, so a file with
  uncommitted changes is confirmed separately, default no.
- **Escape means leave.** The first pass has already been applied and reported; there is nothing
  left to cancel, so the prompt does not throw `CancelledError`.

**Which components to take is asked before anything is written.** A bare `update` at a terminal
lists every component with a file to update, add, merge, conflict or delete (`update/select.ts`:
`componentChanges`, `describeChange`, with `+/−` counted from the base — or the file, if untouched —
to the new text) and offers a multiselect, all ticked. `onlySelected` turns every unchosen change
into `skipped: not selected`, which writes nothing and records nothing, so the next run offers it
again. Not asked when names are passed, under `--dry-run`, or when `output.interactive` is false —
those take every change, as before. Escape chooses none. The second, untracked pass reuses the
first pass's choice (`UpdateOptions.selected`) rather than asking again.

**`update` never adds an item the project does not hold, unless it is new.** `planUpdate` scopes
the walk to what the lock and the disk hold (`held`). A held item's dependency outside that set is
added only when the item did not have it at the ref its lock entry names (`dependenciesWhenCopied`)
— the registry introduced it, so the update needs it. One the item already had was removed on
purpose (a project that swapped the central icon set for Lucide deletes `icons`), so it lands in
`plan.missing`, is printed with the `add` command, and is offered **unticked** in the picker; ticking
one re-plans with `include`. Unknown — no lock entry, the ref gone — reads as "already had". Tests
are scoped the same way: `withTests(item, runner, parts)` folds an item's logic or render suites
only when every component they render is held (`test-kit` excepted), and the rest are reported as
`testsLeftOut`. Without this, turning tests on pulled `checkbox`, `slider` and `switch` in as whole
components because `field`'s render test renders them.

`UpdateClients.askUntracked` is the seam `test/update.test.ts` answers through, for the same reason
the registry clients are injected: a prompt cannot be driven offline.

Merging into a file with uncommitted changes is refused without `--force` when there is no one to
ask — that is every MCP call, so `update_components` takes `force` explicitly.

## The consumer's formatter runs on the registry's side, not on theirs

A project that formats its files has changed every line of every copy. `project/formatter.ts` finds
the Biome or Prettier the project configures, resolves the binary from **their** `node_modules`, and
pipes the registry's base and new text through it on stdin with the destination path as the file
name — so their config and overrides apply, and nothing is written to be formatted. `classify` then
compares and merges in the project's own style, and writes the update in it.

It never downloads a formatter: a different version formats differently, and that difference would
read as an edit in every file. With none installed, `ui/normalise.ts` decides "only layout
changed" instead. That function is allowed to be wrong in one direction only — the inside of a
string is compared exactly, so a changed class list is always an edit, and anything it is unsure of
is merged rather than replaced.

Biome has no Markdown formatter and exits non-zero when asked, and every component ships an
`AGENTS.md`. `HANDLES` is the list of extensions each formatter is handed; a file outside it is
compared as it is.

## `planUpdate` takes its registry clients as arguments

The base of a file lives at another ref, and a registry read from a local path has no refs — the
directory is the whole address. So `update(names, options, clients?)` accepts
`{ target, baseClient }`, the command builds real ones, and `test/update.test.ts` passes two
directories built on the fly as `v1` and `v2`. Do not "simplify" this by having `plan.ts` call
`createRegistryClient` itself: the merge path would then be untestable offline.

`diff` prints that same plan (`readPlan`), so the command that reports and the command that writes
cannot disagree.

## `update` reads an old ref out of git when the registry is a directory

A local registry (`DELACOUR_REGISTRY`, which `cli:link` sets) has no refs of its own, so every ref
used to serve the working tree. The base `update` merges from — the file at the commit the lock
records — then came back as today's text, never hashed to the lock entry, and the file was skipped
as "no longer serves the text it was copied from" while its item's newer tests were still copied
beside it. The base client now passes `atRef`, which reads a local registry through
`git show <ref>:./<path>`; `baseFor` falls back to the target registry when that does not hash,
which covers a lock a linked CLI wrote under a branch name for working-tree text.
