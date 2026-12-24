---
paths:
  - "packages/react-native-ui/src/styles/**"
  - "packages/react-native-ui/src/components/**/*.variants.ts"
  - "packages/react-native-ui/src/components/{icon,spinner}/**"
---

# Sizing

**An icon's size is a class, and it drives the glyph's `size` prop — not a
style.** That indirection is forced, not stylistic. `CentralIconBase` spreads
its props onto `<Svg>` *before* setting its own `width`/`height` from `size`,
and `react-native-svg`'s `Svg.render()` then merges `{...style, ...props}` (props
win) and pushes the width/height-derived styles onto the root **last**. A
`size-4` that resolved to `style.width` is overridden every single time.

So `icon.tsx` runs the class through `withUniwind` in manual mode to recover the
width and hands that number to the glyph:

```tsx
const StyledIconGlyph = withUniwind(IconGlyph, {
	size: { fromClassName: "className", styleProperty: "width" },
});
```

`withUniwind` is called at **module scope**. In render it would mint a new
component type every frame and remount the icon.

**Precedence, weakest source first.** The first four are one `cn()` chain, so the
last `size-*` wins; the fifth is a different mechanism entirely, which is what
makes "inherited class plus caller-supplied number" resolve correctly.

| Source | How it wins |
| --- | --- |
| `ICON_FALLBACK_SIZE_CLASS` | first in the chain |
| the enclosing `IconDefaultsProvider`'s `className` | second |
| a named `size="lg"` | third |
| the caller's `className` | last in the chain |
| a numeric `size={18}` | **bypasses the chain** — `withManualUniwind` skips its mapping when the target prop is already defined |

`resolveIconSizeClass` builds that chain, and `resolveSpinnerRootClass` does the
same for a spinner's root. Both are pure, so the whole ladder is reachable from
`bun test`.

**A numeric size can never become a class.** Tailwind's scanner is static, so a
runtime `` `size-[${n}px]` `` is never compiled and Uniwind's store has nothing to
look up — it would silently draw nothing. Named sizes are classes; the numeric
escape hatch stays a prop (`Icon`) or an inline `style` (a `Spinner` root, which
drops its size class entirely in that case rather than leaving a loser behind).

**Overriding through `className` uses `size-*`, not `w-*` with `h-*`.**
tailwind-merge conflicts `size` into `w`/`h` but not the reverse, so a trailing
`w-6` will not clear a leading `size-5`.

**Sizes are semantic tokens, not raw utilities.** `tokens.css` owns the values
in Tailwind's own namespaces, so they compile to ordinary utilities:

| Token | Utility | What it sizes |
| --- | --- | --- |
| `--spacing-button-*` | `h-button-md`, `w-button-md` | a button's height, and its square footprint at an `icon-*` size |
| `--spacing-icon-*` | `size-icon-md` | any glyph — `Icon`, `Spinner`, a row's chevron |
| `--text-button-*` | `text-button-md` | a button's label, paired with its height |
| `--radius-button-*` | `rounded-button-md` | a button's corner, half its height — a capsule, and a circle at an `icon-*` size |
| `--spacing-input-*` | `h-input-md`, `min-h-input-md` | a field's height — fixed on one line, a floor when multiline |
| `--text-input-*` | `text-input-md` | a field's value, paired with its height |
| `--spacing-navbar-row` | `h-navbar-row` | the navbar's control row, without its safe-area band |
| `--spacing-screen-gutter` | `px-screen-gutter` | the gutter `Screen.Header`, `Screen.Navbar` and content share |
| `--spacing-fab-*` | `size-fab-md`, `h-fab-md` | a floating action button's circle, and an extended one's height |

**The generic corner scale is derived, not enumerated.** `rounded-xs` through
`rounded-4xl` are multiples of one `--radius` — shadcn's own scale — declared
`@theme inline` in `tokens.css`, so a `--radius` copied out of a web app retunes
every rounded edge in the package at once. `--radius-button-*` is deliberately
outside it: a button's corner is half its own height, a shape rather than a step,
and it must not move when a consumer retunes `--radius`.

**`Surface`, `ListGroup` and `Accordion` share one root corner: `rounded-md`.**
That is the 0.8 step of the ramp, at every size. A card or an `Alert` (both
drawn on a `Surface`) stacked above a grouped list is the most common screen in
the library, and two different radii one above the other read as two design
languages. Before they were pinned together the corner was set in two places
that had drifted apart — the surface at `rounded-lg`, the groups at `rounded-md`.
Change one and change all three. The tray rules sit outside this: a
`material="tray"` surface is `rounded-2xl` and a panel in it `rounded-xl`.
`--radius` itself is the 1.0 step, `rounded-lg`.

The pair used to sit two steps up the ramp, at `rounded-2xl`, which is roughly
twice the corner shadcn gives a card in the styles this library ports: measured
off shadcn's own Mira and Rhea, a card is ~7px and ~17px, against the 8 and 16
those styles set `--radius` to. A group was visibly rounder than the card beside
it in every one of the eight.

Only `--radius` survives to runtime — `inline` means each step is substituted
into its utilities and no `--radius-md` variable is emitted. A component that has
to compute a corner in JavaScript reads `--radius` and applies its own
multiplier, restated in TypeScript and pinned against `tokens.css` by a test.
`resolveCheckboxFillRadius` is the one case: the fill has to track a border whose
radius a consumer is allowed to change. It deliberately does *not* sit concentric
inside that border — two coincident antialiased curves leave a seam at every
corner, so the fill overlaps the ring instead. See
[Checkbox](../../../packages/react-native-ui/src/components/checkbox/AGENTS.md).

**`Icon` and `Spinner` share one scale.** `SPINNER_SIZES` *is* `ICON_SIZES`, so
`size="md"` is the same edge length in both and one can stand in for the other
with nothing moving. A component indexes that scale at its own step name rather
than restating a number: a button's `sm`/`md`/`lg` icon is
`icon-sm`/`icon-md`/`icon-lg`. That is what makes the button's loading swap
free — see [Button](../../../packages/react-native-ui/src/components/button/AGENTS.md).

**It sizes more than glyphs.** A `Checkbox`'s square reads the same scale two
steps above its own tick, rather than minting `--spacing-checkbox-*`. The test
for that pins the *offset*, not the points — which is the difference between a
coupling that survives a retune and one that quietly stops holding.

A token is named for what it sizes, not for an abstract category, and a control
that shares another's heights gets its own namespace rather than borrowing one.
`Input` is the case this rule was written for: `--spacing-input-*` names the same
36/44/52 as `--spacing-button-*` rather than reading `h-button-md`, so a field
and the button beside it can be retuned independently. They are meant to stay
level, so `tokens.test.ts` asserts that outright — which is the difference
between a coupling that is checked and one that is merely hoped for.

**A geometry token is declared twice, and that is not an accident.**
`tokens.css` holds the value `apps/web` reads — the docs site imports only that
file. `theme.css`'s `@variant native` block holds the copy React Native reads.
The reason is how Uniwind compiles a variable: one declared in a plain `@theme`
block is resolved and INLINED at build time, so `h-button-md` would carry a
literal 44 and no runtime override could reach it; one declared inside a
`@variant` compiles to a getter against the live store. That is the whole
difference between a kit whose density an app can retune and one whose density
is a build artefact. `native` rather than `light`/`dark` because it is a
registered platform variant merged into the base variables every theme
inherits, so one block covers both — and none of these numbers change at dusk.
`styles/geometry.test.ts` asserts the two copies agree.

**Adding a token means editing three files.** Put the value in `tokens.css` and in
`theme.css`'s `@variant native` block, and the name in `src/styles/tokens.ts`. Miss the last and tailwind-merge stops
recognising the utility, so a caller's override quietly stops working;
`tokens.test.ts` asserts the two lists match, and reads the CSS to check the
scale still ascends.
