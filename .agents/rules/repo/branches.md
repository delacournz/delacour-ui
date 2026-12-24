---
paths:
  - ".github/rulesets/**"
  - ".github/workflows/{promote,retarget-pr}.yml"
---

# Branches

Two long-lived branches, and they move differently:

| Branch | Holds | Moves by |
| --- | --- | --- |
| `develop` | Everything merged — where work lands | A squash-merged pull request — the version pull request `version.yml` opens included |
| `main` | The last release — the repository's default branch and front page | `promote.yml` fast-forwarding it to the version commit |

`main` is the default branch so that anyone reaching the repository sees what was last published.
GitHub also offers the default branch as the base of every new pull request, and it has no setting
to offer a different one, so `.github/workflows/retarget-pr.yml` moves any pull request opened
against `main` to `develop` — from a branch in this repository; a fork's runs no workflow without a
maintainer's approval, so a maintainer retargets it by hand. Open against `develop` in the first place — `gh pr create --base develop`,
or `git config branch.<name>.gh-merge-base develop` once per branch — and branch off `origin/develop`,
not `main`.

`.github/rulesets/develop.json` (`develop-protected`) is the merge gate: it blocks force-pushes and
deletion, requires linear history, and requires a pull request whose `signoff` statuses are green
(see [Signoff](signoff-and-ci.md#signoff)) and whose review threads are resolved. Squash is the only merge method.

`.github/rulesets/main.json` (`main-protected`) is release-only: it blocks deletion and non-fast-forward
pushes, requires linear history, and restricts updates to its bypass list — repository admins and
the release app. There is no pull request rule on it, because nothing reaches `main` by pull
request. The one routine update is `promote.yml`'s fast-forward, made with the release app's
token, which is why the app is on that list. Because `develop` only takes squash merges and `main` only fast-forwards,
`main` is always an ancestor of `develop`; a hand-made commit on `main` breaks that, and the next
release then fails at the push.

Approvals are **not** required — a sole maintainer cannot approve their own pull request — so the
gate is signoff plus resolved conversations. A worktree is therefore a feature branch: opening a pull
request is the only way in. Repository admins can bypass in an emergency, and the audit log records
it when they do.

The branch does **not** have to be up to date with `develop` (`strict_required_status_checks_policy`
is off). With it on, every merge staled every other open pull request's signoff, and a batch of
pull requests became a serial train of rebase, re-sign-off, merge. The cost is that a squash lands a
tree nobody signed off — the head plus whatever `develop` gained meanwhile. Git conflicts still block
the merge; a semantic conflict between two independently green pull requests does not. When two
pull requests touch the same code, rebase the second and let CI sign it off again before merging it.

GitHub does not apply the rulesets from those files; the files are the reproducible copy of what was
applied. To change protection, edit the JSON, apply it, and commit both in the same change:

```bash
REPO=delacournz/delacour-ui
for FILE in main develop release-tags; do
  NAME=$(jq -r .name ".github/rulesets/$FILE.json")
  ID=$(gh api "repos/$REPO/rulesets" --jq ".[] | select(.name==\"$NAME\") | .id")
  if [ -n "$ID" ]; then
    gh api --method PUT "repos/$REPO/rulesets/$ID" --input ".github/rulesets/$FILE.json"
  else
    gh api --method POST "repos/$REPO/rulesets" --input ".github/rulesets/$FILE.json"
  fi
done
```

The `POST` branch is not decoration: the files were once committed and never applied, `develop` ran
with no ruleset at all, and the loop as first written could only update one that already existed.
Check `gh api "repos/$REPO/rulesets"` after applying.
