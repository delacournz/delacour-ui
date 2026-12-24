---
name: pr-screenshots
description: Capture the documentation site's screenshot set from the current head, push it to an assets branch and embed it in the pull request. Use before opening a pull request that changes what the site in apps/web looks like, and again on any later push that changes it. Component preview media is a different set — use recapture-previews for that.
---

# Pull request screenshots

A pull request that changes what a reader of the site sees shows its own head. **Recapture in the same
push that changes the visuals**: a body whose pictures show an older commit has the reviewer reviewing a
branch that no longer exists, and a note apologising for them does not help, because nobody reads a body
twice.

## Capture

```bash
bun run start          # or bun run dev, in another shell
bun run screenshots    # → apps/web/screenshots/, gitignored
```

`scripts/screenshots.ts` holds the shot list — the landing page, a component page and its install
block, the docs pages of recently added components, the components index, the installation pages,
the customiser, the 404, the comparison page, `/privacy` and the cookie banner, in both themes, at
1440×878 and 390×844@2. A frame's `path` may carry a fragment (`/compare/heroui#matrix`), which is
how a shot lands on one section without scripting a scroll.
Add a frame there rather than photographing one by hand, so the next person's set is comparable to
yours. Give it the next unused number: the number orders the output files, and two frames sharing one
means two branches each took it. Two details in it are load-bearing:

- **Reduced motion is emulated.** `app.css` collapses `.reveal` to `opacity: 1` under
  `prefers-reduced-motion: reduce`, so a full-page shot cannot catch a section mid-entrance. This is
  the site's own accessibility path, not a capture hack, which is why nothing scripts a scroll to
  trip the observers.
- **`document.fonts.ready` is awaited.** The house faces are webfonts. Shooting before they land
  photographs the fallback stack, and nobody notices until two runs are compared side by side.

## The images go on an `assets/` branch, under the SHA they photograph

They are review evidence, not product, so they are never committed to the source tree —
`screenshots/` is gitignored. Push them to `assets/<branch>` in this repository and link the
`raw.githubusercontent.com` URLs from the body; delete the branch when the pull request merges.

| | Previews (`public/previews/**`) | PR screenshots |
| --- | --- | --- |
| What they are | the product — what a reader of the docs sees | evidence for one review |
| Where they live | committed, in this workspace | an `assets/<branch>` branch |
| Captured by | `bun run previews` (a simulator, needs a Mac) | `bun run screenshots` (headless Chromium) |
| Lifetime | forever | deleted with the pull request |

**Each recapture goes in a new directory named for the short SHA it photographs**, never over the
last one. GitHub serves a body's images through camo, which caches by URL: overwrite a path and
readers keep seeing the picture it used to hold, which is the failure this whole section exists to
prevent. The SHA in the URL also answers the only question a reviewer has about a screenshot —
which commit is this?

## Recaptured previews are embedded from the branch itself

A branch that recaptured preview media shows it in the body when the pull request is opened, before
and after. Those files are committed, so there is nothing to push to `assets/`: the head commit
already serves them. The SHA rule is the same one — link
`raw.githubusercontent.com/<repo>/<full sha>/apps/web/public/previews/<id>/<theme>.png`, the merge
base's copy beside the head's, never a branch name. `bun run previews:pr-table` (from the root) writes
that table after the push. A clip is its poster plus a link to the `.mp4`, because a body renders an
image from a raw URL but does not play a video from one.

Playwright is a devDependency of this workspace and downloads its own browser once
(`bunx playwright install chromium`). It is not in `bun run build` and never runs in CI, for the
same reason `bun run previews` does not.
