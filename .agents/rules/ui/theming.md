---
paths:
  - "packages/react-native-ui/src/styles/**"
  - "packages/react-native-ui/src/hooks/{use-theme-color,use-navigation-theme}*"
  - "packages/react-native-ui/src/lib/navigation-theme*"
  - "packages/react-native-ui/src/expo/navigation-theme.tsx"
  - "packages/design-system/src/**"
---

# Theming

`src/styles/theme.css` holds the palette in **two layers**, which is shadcn's
shape rather than an invention:

```css
@layer theme {
	:root {
		@variant light { --primary: oklch(0.205 0 0); }
		@variant dark  { --primary: oklch(0.922 0 0); }
	}
}

@theme inline {
	--color-primary: var(--primary);
}
```

The raw name is what a theme declares; the `@theme inline` alias is what mints
`bg-primary`. Adding a token means editing **both** — a name declared in the
variants and forgotten in the alias block is unreachable, and no `bg-*` exists
for it. `styles/theme-tokens.test.ts` fails on the gap, and is also the reader
every suite that checks a token against `theme.css` shares.

**The typeface is four tokens, not three.** `theme.css` names `--font-sans`,
`--font-serif`, `--font-mono` and `--font-heading` per platform, because React
Native's `fontFamily` takes a single family name with no fallback list.
`TEXT_BASE_CLASS` emits `font-sans`, which is what puts every piece of text on
that variable; `Text.Code`'s `font-mono` and `Text.Display`/`.Title`/`.Header`'s
`font-heading` are emitted later in the same tailwind-merge group and still win.
`Input`'s `field` slot restates `font-sans` because it styles a raw `TextInput`
— the one text surface here that is not a `Text` and inherits nothing.
`--font-heading` defaults to the same family as `--font-sans`, so pairing a
display face with body text is something an app opts into rather than something
this package decides.

Two rules the tooling enforces rather than suggests:

- **Both variants declare the same names.** Uniwind refuses to build otherwise
  ("All themes must have the same variables").
- **`@theme inline` emits no `--color-*` variable at all.** It substitutes the
  raw value into each utility, so `--color-primary` does not exist at runtime.
  Anything reading a colour from JavaScript reads the **raw** name —
  `useThemeColor("destructive")` looks up `--destructive`. The same is true of
  the corner scale: only `--radius` survives, and a component computing a corner
  applies the multiplier itself (see `resolveCheckboxFillRadius`).

Components reference semantic names — `bg-background`, `text-muted-foreground` —
and never a raw palette colour or a `dark:` prefix; the variable swap handles the
theme. For a prop that needs a colour *value* rather than a class (an icon's
`color`, a gradient stop), use `useThemeColor`.

**An icon's size is a class; an icon's colour is a token.** The asymmetry is
deliberate. Tailwind's spacing scale genuinely owns 14/16/18/20/22/24/32, so a
class is the better name for them. A colour class cannot express a literal
(`#EC4899`) or reach an SVG paint prop like a gradient's `stopColor`, and
`useThemeColor` already covers both — so a colour-class path would leave two
colour systems in the package rather than replacing one.

**A navigator paints its own chrome from its own theme**, and nothing connects
that to these tokens. `expo-router` mounts its `NavigationContainer` with no
`theme`, so React Navigation's light default stands however dark the app is —
and on iOS the native stack hands `colors.background` to the
`UINavigationController`'s view, which is the slab visible between the cards
during a push and at their rounded corners. That layer is set from the theme
with no escape hatch, so a `contentStyle` in `screenOptions` cannot reach it;
only a theme fixes it.

A theme also goes the other way now. `apps/playground`'s `/theme` screen composes one and its
footer opens `ui.delacour.co.nz/theme?preset=<code>`, which renders it as a `theme.css` in the
shape above, ready to paste over the file — and as a `globals.css` for the web. Both halves are
`@delacour/design-system`, which owns the axes, the resolver and — since it is the only consumer
that is not the CLI — `convert.ts` itself.

`useNavigationTheme()` returns the six colours React Navigation's theme has,
resolved from these tokens, plus whether the active theme is dark. It returns
**plain values, not a `Theme`**, and imports nothing from a navigation library —
this package takes no navigation dependency, the same reason
`Screen.Navbar.BackButton` takes an `onPress` rather than calling a router. The
app spreads them over the framework's own base theme, which also supplies
`fonts`, whose shape is platform-specific and would drift if restated here.

`NavigationTheme` in `src/expo/` does the wiring — it is the one place
`expo-router` is imported, behind an optional peer (rule 4), so an app on a
different navigator uses the hook directly and skips it.

`dark` comes from Uniwind's active theme, never React Native's `useColorScheme`:
an app that lets the user force light or dark against the system setting would
otherwise theme its navigator the wrong way round. A slot resolving to nothing
is omitted rather than returned as `undefined`, so spreading the result cannot
punch a hole in the base theme.

The mapping lives in `lib/navigation-theme.ts`, free of React Native imports,
and a test asserts every token it names is declared in **both** variants of
`theme.css`. A slot pointing at a token no theme emits would resolve to
`undefined`, be dropped, and silently leave the light default in place — the
exact failure the hook exists to fix.

## The page sits below the card, in both themes

shadcn ships `--background` and `--card` as the same white in light, and steps
them apart only in dark. That works on the web because a card is separated by a
shadow. Nothing here casts one, so a `ListGroup` on a `Screen` was white on
white — a hairline border around nothing — while the same component in dark read
as a raised surface. One component, two different ideas of what a card is.

Light's `--background` is therefore the near-white step the ramp already carries
for `--sidebar` (`oklch(0.985 0 0)`), leaving `--card` the white above it. It
invents no colour and collides with nothing: `secondary` and `muted` sit lower
at `0.97`. **Light elevation is deliberately a fraction of dark's** — on a light
ground a surface lifts by a percent or two, where in dark it lifts by seven.

Two consequences worth knowing:

- `--elevated` follows `--card` in light, not `--background`. It is the surface
  that must sit ABOVE `muted` — `Tabs`' selected capsule — and following the
  page would now sink it to a hair above the track it has to rise out of.
- `apps/web` does not mirror this value. The site is painted from the house
  preset, not from `theme.css`; see its `AGENTS.md`, Styling.

A pasted palette that sets `background` and `card` to the same value gets
shadcn's flat light mode back, which is a choice a consumer is free to make.
