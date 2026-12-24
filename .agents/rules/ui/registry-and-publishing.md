---
paths:
  - "packages/react-native-ui/package.json"
  - "packages/react-native-ui/scripts/gen-exports.ts"
  - "packages/cli/src/registry/**"
  - "registry/**"
---

# How the library reaches a consumer

## Consuming from an app

```css
/* app global.css — use the real workspace path, not a node_modules path:
   Bun symlinks workspace packages and Tailwind's scanner cannot follow
   symlinks, so classes would be silently dropped from production builds. */
@import '@delacour/react-native-ui/styles';
@source '../../../../packages/react-native-ui/src';
```

Wrap the app's root in `DelacourProvider` — the gesture root every `Pressable`
needs above it, the safe-area provider and the keyboard provider `Screen` reads,
and the keyboard state sync that keeps them honest. An app that uses
an overlay mounts `OverlayProvider` inside it, and an app that uses `BottomSheet`
mounts the engine's `BottomSheetProvider` inside that — `DelacourProvider` cannot
mount either, because teleport and the engine are optional peers. The two share
one teleport host; see [Overlay](../../../packages/react-native-ui/src/components/overlay/AGENTS.md):

```tsx
import { BottomSheetProvider } from "@delacour/react-native-ui/bottom-sheet";
import { OverlayProvider } from "@delacour/react-native-ui/overlay";
import { DelacourProvider } from "@delacour/react-native-ui/provider";

<DelacourProvider>
  <OverlayProvider>
    <BottomSheetProvider>{children}</BottomSheetProvider>
  </OverlayProvider>
</DelacourProvider>;
```

Compose the four by hand only in an app that already has a root stack of its
own — and then `<KeyboardStateSync />` is required, not optional polish, and must
be a child of `KeyboardProvider`:

```tsx
import { KeyboardStateSync } from "@delacour/react-native-ui/hooks/use-keyboard-state-sync";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { KeyboardProvider } from "react-native-keyboard-controller";
import { initialWindowMetrics, SafeAreaProvider } from "react-native-safe-area-context";

<GestureHandlerRootView>
  <SafeAreaProvider initialMetrics={initialWindowMetrics}>
    <KeyboardProvider>
      <KeyboardStateSync />
      {children}
    </KeyboardProvider>
  </SafeAreaProvider>
</GestureHandlerRootView>;
```

See [Screen](../../../packages/react-native-ui/src/components/screen/AGENTS.md) for what breaks without the state
sync, and [DelacourProvider](../../../packages/react-native-ui/src/components/provider/AGENTS.md) for why the
safe-area provider is seeded and why the gesture root takes no `style`.

```tsx
import { Button } from "@delacour/react-native-ui/button";
import { Icon } from "@delacour/react-native-ui/icon";
import { IconArrowRight } from "@delacour/react-native-ui/icons/central";

// The icon inherits the button's size and its variant's colour.
<Button haptic="selection" onPress={next}>
  <Button.Label>Continue</Button.Label>
  <Icon icon={IconArrowRight} />
</Button>;

<Button accessibilityLabel="Favourite" size="icon-md" variant="ghost">
  <Icon icon={IconHeart} />
</Button>;
```

The package ships raw `.tsx`; there is no build step. Uniwind's transform runs
in the consuming app's Metro pipeline, so a precompiled build would arrive after
that transform with its classNames already dead.

## The registry

`packages/cli` derives a registry from this package's source — one item per
component folder — so the `delacour` CLI can copy components into someone
else's repository rather than them taking a dependency on this package.
Both are supported; see [Publishing](#publishing). Nothing about that
is maintained by hand: the files come from the folder, the dependency graph
comes from the imports, and the CLI's `classifySource` restates the same
conventions `scripts/gen-exports.ts` reads.

The registry is metadata only. An item names the file **here** —
`packages/react-native-ui/src/components/button/button.tsx` — at the ref it was read
from, so there is no copy of this package anywhere in `registry/`. The import
rewrite a copy used to carry travels beside the file instead, as a list of
specifiers, and `add` applies it.

Two things follow for anyone adding to this package:

1. **A new component needs an entry in `packages/cli/src/registry/config.ts`.**
   `ITEM_META` holds its title and description. The builder throws without one
   rather than shipping an unnamed item.
2. **A new npm import needs classifying in the same file.** `PACKAGE_INSTALL`
   decides whether the CLI installs it with `expo install` (native modules and
   anything bound to the SDK) or with the project's package manager. An
   unclassified import fails the build — deliberately, because the default
   would be the one that installs a native module at a version the SDK cannot
   build.

Then run `bun --filter delacour run registry:build` and commit `registry/`. CI
fails if it is stale, since the registry is served straight out of the
repository. What changes is the item JSON — a component's `.tsx` appears in a
diff once, here.

`bun --filter delacour run verify:expo` is the check worth running before you
believe it: it scaffolds a real Expo app, adds every item, and typechecks the
result. A component whose imports only resolve inside this monorepo passes
`bun test` and fails there.

**What a copy carries is read by someone with neither Bun nor this package's tests.**
`add` copies every non-test file of a folder, `AGENTS.md` included, into a project on any
package manager, and drops each `*.test.ts`. So no shipped file — source comment, CSS
comment or `AGENTS.md` — may name Bun (`bun test`, `bun run …`, `bunx`) or a specific test,
fixture or `*.e2e.ts` file; `registry:build` fails on one, listing every offence. Write
the invariant instead of what checks it: "pure, so it is unit-testable", not "reachable
from `bun test`". In an `AGENTS.md`, a maintainer-only pointer — which test pins a rule,
a preview capture command — goes inside `<!-- registry:omit -->` … `<!-- /registry:omit -->`,
on its own lines or inline mid-sentence, and the copy leaves it out. A Files-table row
whose first cell names a test is dropped from the copy automatically, so keep listing
tests there. See rule 8 in `packages/cli/AGENTS.md`.

A component folder that follows the rules above needs nothing else. Relative
imports crossing a folder — `../icon`, `../../lib/cn` — are recorded as
placeholders at build time and resolved to the consumer's own aliases at `add`
time, so write them exactly as you would anyway.

Tests ship too, on request, and two rules follow: see [Testing](testing.md#tests-ship-to-consumers).

## Publishing

This package ships **two ways**, and both come off the same source:

| Channel | What the consumer gets |
| --- | --- |
| `delacour add button` | The component's source copied into their repo, imports rewritten to their aliases. They own it. |
| `bun add @delacour/react-native-ui` | The package from npm, imported by subpath — `@delacour/react-native-ui/button`. |

The registry is the primary channel and the reason this package exists in the shape it does; npm
is there for anyone who would rather take an upgradeable dependency than own the code.

**There is still no build step, and adding one would break both channels.** Uniwind's transform has
to run inside the consuming app's Metro pipeline, so a precompiled build would arrive with its
classNames already dead. `files` is `["src", "README.md"]` — the raw `.tsx` *is* the artefact, and
the per-component `AGENTS.md` files travel with it on purpose.

An npm consumer's Metro must therefore transpile this package out of `node_modules`, which the
registry path never has to do. `verify:expo` covers the copy path only; the npm path is verified by
installing a `npm pack` tarball into a scratch Expo app.

Releases are Changesets-driven — see the [releases.md](../repo/releases.md). A change here
that should reach npm needs `bun run changeset` committed with it.
