---
paths:
  - "apps/playground/src/design-system/**"
  - "apps/playground/src/app/theme/**"
  - "apps/playground/src/components/theme/**"
---

# The playground's customizer: strips, sheets and tabs

## Five axes are strips, not sheets

Style, Radius, Base Color, Theme and Chart Color sit inline as horizontal
scrollers (`axis-strip.tsx` is the shared shell), and the preset strip above
them is a sixth built on the same shell. The split is not arbitrary:
these five are the axes whose options are judged **against each other**, and a
sheet is the wrong instrument for a comparison — it shows one screenful at a
time with the app it is restyling hidden behind its own scrim, so every
comparison costs an open and a close. Inline, a tap repaints everything under
the strip, including the preview, and the axis can be walked end to end with
nothing opening.

**Radius sits directly under Style** because its `default` has no number of its
own and resolves to whatever Style chose. The first tile of that strip only
means anything against the row above it.

**A named radius reaches the buttons too.** `--radius-button-*` sits outside the generic ramp, so
`resolveTokens` writes it from the named radius as well, capped at half the button's height. Without that,
picking Small under Sera rounded every surface and left the buttons square.

**Each strip's tile draws what its axis actually varies**, which is why no two
share a specimen:

| Axis | Tile | Why not the others' |
| --- | --- | --- |
| Presets | a miniature of the app: a `card` surface at the preset's corner, `Aa` in its heading face, a `primary` pill and a `muted-foreground` bar | a preset writes all seven axes, so nothing smaller than a whole surface says what it changes. Its options are `PRESET_SHORTCUTS`, shared with the documentation site's presets row |
| Style | the surface corner at its `radius`, and a control at its `spacing-button-sm` / `radius-button-sm`, **at life size** | the styles differ in geometry alone, so a swatch would say nothing |
| Radius | an outlined box at the candidate corner, and nothing inside it | the axis is one number and the corner is all it varies; anything else in the tile would describe another axis's work |
| Base Color | a `card` surface edged in `border`, carrying a `foreground` bar and a `muted-foreground` one | the neutrals are all near-blacks in dark; a row of discs would be one disc repeated. Tint needs area, and two foreground weights to be comparable |
| Theme | one disc of `primary` | an accent writes one hue; drawing a surface for it would be drawing the base ramp underneath, which this axis does not touch |
| Chart Color | five bars at `chart-1`…`chart-5`, on a fixed silhouette | it offers Theme's identical list but writes only the five chart slots. A disc would show a colour it does not set, hide the four it does, and make the two strips indistinguishable stacked |

Chart Color's bar heights are **fixed across palettes**. Varying them would read
as data and invite a comparison between two things that carry none.

**A strip opens scrolled to the applied option**, aligned once on
`onContentSizeChange` — the offset is meaningless before the content is measured
— and never again, since re-aligning on every tap would yank the row out from
under the finger that just chose something. A sheet always showed you the
current row; a strip starting at zero hides it behind eighteen accents, which is
strictly worse than the control it replaced.

Style is the only strip with a caption, because it is the only axis whose
options carry a description. A caption each at the size a strip affords is a
wall of type, and only one is ever being read.

**A selected tile's border is painted inline wherever the tile's other edges
are.** A `border-primary` class beside an inline `borderColor` loses: the inline
value wins even when it is `undefined`, and the ring silently never appears.
Style and Radius have no inline border and use the class; Base Color and Chart
Color paint both states inline. One writer per property.

Heading, Font and Icon Library keep their sheets. They are lists rather than
comparisons — twenty-six families read by name, and one library that exists to
state an omission.

## One sheet per axis

The axis list is a screen, and three of the eight axes open a `BottomSheet` of
their own — `heading.bottom-sheet.tsx`, `font.bottom-sheet.tsx` and
`icon-library.bottom-sheet.tsx`, all built on `AxisSheet`. The five strips above
are the rest. That
shape is what the route buys. While the list lived *in* a sheet the options had
to be a second pane of the same sheet, because nesting a second `BottomSheet`
inside the first stacks two scrims and two gesture handlers over the same
content and the inner one's dismissal races the outer's. With the list behind
them, the sheets are plain siblings.

Two seams are shared and neither is an axis-shaped `if`, which is what the
single `theme || chartColor` pane had to be:

| Shared | By | What it shares |
| --- | --- | --- |
| `usePaletteOptions` | Theme, Chart Color | the computation — every offered palette, each fully resolved |
| `FontOptionList` | Font, Heading | the layout — grouped families, `System` and `Inherit` each behind a flag |

**Which sheet is open is one nullable key on `/theme`, not a boolean per sheet**, so
"only one at a time" is structural rather than something every handler has to
agree about. **All three stay mounted**, with `isOpen` deciding which presents:
rendering only the open one unmounts the sheet the instant the key goes
`null`, and it vanishes instead of sliding down. It is affordable because a
closed sheet renders nothing until presented, because the two font lists resolve no
tokens at all, and because `useAxisPreview` memoises on `[config, mode]` — an
identity that only changes when `setAxis` or `resetConfig` replaces it.

**Choosing dismisses**, where the old sheet returned to its axis list. That rule
existed because the list was the sheet's other pane; it is a screen now, sitting
permanently behind, so the next axis is one tap away either way — and dismissing
is what lets you watch the summary row you just changed repaint.

## The preview is the answer, the axes are only the question

`/theme` is two tabs, and the second one is the whole point: buttons in every
variant, two card surfaces, a `ListGroup` of switch rows, a checkbox group, a
radio group, and a short form carrying one field in its invalid state.
`app/theme/preview.tsx`.

It is there because seven summary rows and a swatch cannot answer the question
this screen exists to ask. A palette is a list of names until something is drawn
with it, and the states a palette actually falls over on — a pressed button, a
focused field, `destructive` on type rather than on a filled button — are states
no summary row ever enters. Every control in it is live for that reason rather
than a static mock.

One thing in it is set rather than defaulted: `color="primary"` on the switches
and the checkbox group. Both default to a neutral, which is right for a real
settings screen and useless here — a preview whose selection controls never take
the accent is a preview of the base ramp. `Radio` already defaults to `primary`.

## Two tabs, on `expo-router/js-top-tabs`

`app/theme/_layout.tsx` is a top-tab navigator: the axes are `index`, the
preview is `preview`, and a swipe crosses between them. The axes alone fill a
viewport and a half, so the preview used to sit below the fold — never beside
the control that changed it, and reachable only by scrolling past every decision
to get to the consequence.

**`expo-router/js-top-tabs`, not `@react-navigation/material-top-tabs`.** SDK 56
vendored the navigator into expo-router and pre-wrapped it in
`withLayoutContext`, so the files beside the layout become the tabs and each
keeps a real URL. Installing the React Navigation package instead is not merely
redundant, it **breaks the bundler**: expo-router refuses to build when
`@react-navigation/*` resolves, and `bun remove` leaves the directories on disk
for Metro to keep finding — they have to be deleted.

It is not, however, dependency-free. The vendored navigator still reaches
`react-native-tab-view`, which on iOS and Android reaches
`react-native-pager-view` — a **native module**, so it is pinned in
`metro.config.js` with the others and adding it cost a `prebuild` and a native
rebuild. Only the navigator is vendored; the pager is not.

The bar is the library's own `Tabs`, passed as `tabBar`, so what is on screen is
the component this app exists to show off while the navigator keeps the pager,
the routes and the URL. It takes `isSwipeable={false}` because the pager already
owns the horizontal gesture — left on, two things claim the same drag.

**The capsule is the one part that is not the library's, and it cannot be.**
`Tabs.Indicator` moves off a Reanimated shared value; the only thing that knows
where this pager is *mid-drag* is the navigator's `position`, a React Native
`AnimatedAddition` driven by the native driver. `addListener` on a derived
native node never fires on Fabric — verified on device, from both the tab bar's
`position` and `useTabAnimation()`'s, with an attach log firing and not one value
callback through a full swipe — so no hook can bridge it into Reanimated. There
is no callback to wrap.

What the value *can* still do is drive a style natively, so the capsule is a
React Native `Animated.View` interpolated from it, painting the same
`absolute inset-y-0 rounded-full bg-elevated` the `primary` variant does. Its
width is measured from the first trigger rather than divided out of the row, so
it stays correct if the tabs are ever not equal.

The trigger labels still crossfade on the settle rather than through the drag:
that colour is animated off `Tabs`' own internal position, which only a
Reanimated value could track.

**The bar floats over the pager rather than sitting above it.** It is
absolutely positioned, so a page scrolls *under* it and the only opaque part is
the pill's own track. In the flow it took a band off the top of every page and
read as a second toolbar bolted under the first; over the content it reads as a
control belonging to the screen. What that costs is the room it occupies, so it
measures its own height — a token-driven control plus its padding, all of which
moves with the Style axis — and each tab opens with a `ThemeTabBarSpacer` that
gives the room back. `ThemeTabBarProvider` carries that height between two
things the navigator renders as siblings, since the bar cannot wrap the screens.

The spacer is a view at the head of the scroll content rather than padding on
the container, which is how `Screen.ScrollArea` already reserves the navbar —
and necessary, because that container's padding is a class, so a
`contentContainerStyle` passed alongside would be a second writer on one property.

Both tabs fade at either end, and the two ends are drawn in different places.
The bottom is a `Screen.ScrollShadow` sibling of the navigator. The top is one
the **bar itself renders**, as its first child, anchored to the bar rather than
the screen: paint order is source order, and nothing outside the navigator can
slot between the pages it renders and the bar it renders over them, so a sibling
fade washed over the pill instead of sliding under it.

Its `coverTop` is the bar's measured height, so the band is solid across the bar
and only begins dissolving below it — the bar is a pill on an otherwise
transparent row, so a fade that started beneath it left rows crisp as they slid
past either side and then cut them.

**The bar is mounted as an element, never passed as the callback.** The
navigator *calls* `tabBar(props)` rather than rendering `<TabBar />`, so a
function handed straight to it runs its hooks inside the caller's render — they
join that component's hook list, and the first render where the caller's count
differs throws "rendered more hooks than during the previous render" from
somewhere in the pager, with a stack that never mentions the file.

The navigator's own `MaterialTopTabBarProps` is declared `any & { … }`, and an
intersection with `any` collapses to `any`, so the layout restates the three
fields it reads. That local type is narrower than the exported one and the only
version of it that checks.

## The trigger floats, on every screen

`ThemeTrigger` is a `Button size="icon-lg" variant="secondary"` floating in the
bottom-right corner, mounted once in `_layout.tsx` above the `Stack` so every
route carries it without each one remembering to.

It was briefly a navbar action on the home screen and the six folder indexes
instead. That is the wrong trade: reaching the customiser from the screen you
are looking at is the whole point of this app, and confining the action to the
screens that navigate put it two taps and a context switch away from the
galleries where a look actually gets judged. Floating, it is one tap
from anywhere.

**The cost is real and accepted.** The bottom-right corner is where a `screen/*`
demo draws its footer, so on those eight routes the trigger sits over the thing
being demonstrated. Every screen reaching the customiser is worth eight screens
being partly covered while it does.

**Two routes are gated off by pathname, and one of them is not cosmetic.**
`/preview` is where `bun run previews` deep-links for every demo in both themes:
anything floating at capture time is baked into every published media file
and shipped on the documentation site, so dropping that check silently poisons
`apps/web/public/previews/**`. `/theme` is gated because pushing the screen you
are already on stacks duplicate cards behind you. The check is a `usePathname`
read rather than a prop precisely because the button mounts above the `Stack`
that owns the route.

`ThemeToggle` stays in the navbar at `icon-md` — 44pt, the platform's minimum
target, where `icon-sm` is 36. Light and dark is a one-tap flip that belongs in
the chrome; the customiser is a screen, and its way in is the floating button.

`preview.tsx` forces `HOUSE_CONFIG` in the same layout effect that sets
the theme — a configuration survives a restart, so without that a capture run
would publish whichever look was last selected. It calls `applyConfig`, not
`setAxis`, so the stored choice is untouched.
