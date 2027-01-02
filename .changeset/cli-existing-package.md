---
"delacour": patch
---

Make `init` and `add` safe in a package that already has files of its own.

- `init` compares everything before it writes, and stops at a theme, hook or helper that was there first. `--overwrite` replaces them.
- A shared package's `exports` are merged rather than replaced.
- The styles block goes after the last `@import` in an existing CSS entry, not below its rules.
- A `catalog:` dependency is compared at the version the workspace catalog gives it, and one too old is reported.
- `doctor` runs the project's own Biome over the copied files and names the settings they need. The docs have the block to paste.
