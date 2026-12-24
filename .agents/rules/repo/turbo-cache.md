---
paths:
  - "turbo.jsonc"
---

# The turbo cache

`typecheck`, `check`, `test` and `@delacour/web#codegen` are cached; everything else is `cache: false`.
A hit replays a run over byte-identical inputs, so it still reflects the tree **provided its inputs are
complete**. Turbo hashes a package's own files and, through the `transit` node, its workspace
dependencies'.

A task that reads anything else (`registry/`, another app's source, a sibling it does not depend on) must
list it in that task's `pkg#task` entry as `$TURBO_ROOT$/…`, in the same change as the read, or a change
there replays a stale green. The existing entries are that list: `delacour` reads the library, the
engines, `registry/` and the docs content; `web` and `playground` read each other, which is why neither
is the other's `package.json` dependency — that would be a cycle.

`--force`, or `TURBO_FORCE=true`, reruns everything.

`--affected` is not used, deliberately. It decides by which package a changed file lives in and ignores
`inputs`, so a `registry/` change affects nothing although three packages' tests read it. The cache key
includes `inputs`, which makes the cache the correct form of "only what changed".

`bun run signoff` points `TURBO_CACHE_DIR` at the git common dir, so every worktree shares one cache.
