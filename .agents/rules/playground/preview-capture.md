---
paths:
  - "apps/playground/scripts/previews/**"
  - "apps/playground/scripts/capture-previews.ts"
  - "apps/playground/e2e/**"
  - "apps/playground/warden.config.ts"
  - "apps/playground/src/app/preview.tsx"
  - "apps/playground/src/preview-route.test.ts"
---

# Preview capture pipeline

## `src/app/preview.tsx`

The capture frame: one demo, centred, no navbar, no status bar, no safe-area
padding. Reached only by deep link, and never linked to from the app.

```
dlc-ui-playground://preview?component=switch&demo=colours&theme=dark
```

Three things in it are load-bearing, and each has a failure attached:

- **It is a flat route with search params, not a catch-all.** Re-opening the
  same route with different params makes React Navigation `navigate`, which
  merges them in place. A capture run visits every demo in both themes; a
  catch-all would push that many screens and play a card transition on each.
- **The one-pixel sentinel** publishes `preview-ready:<id>:<theme>` as an
  accessibility label, and only once the requested theme is the live one. It is
  the capture script's gate. Without it a deep link that silently failed to
  navigate photographs the *previous* demo under the next demo's filename, and
  the first place anyone notices is the published documentation.
- **The theme is set in a layout effect.** In render, `Uniwind.setTheme` updates
  a store the whole tree subscribes to and React reports "cannot update a
  component while rendering a different component" — which puts a LogBox banner
  along the bottom of every captured frame. In a plain effect it lands after the
  first paint, which is too late. A layout effect is between the two.

## Capturing preview media

`bun run previews` (from the repo root) drives a warden-leased simulator, photographs every demo
that opts into capture in both themes, and writes the media and manifest the documentation site
reads:

```bash
bun run previews                           # everything, incremental
bun run previews -- -- --only switch       # one component, or one demo (`switch/sizes`); comma-separated
bun run previews -- -- --force             # ignore the source hashes
bun run previews -- -- --count 3           # three simulators, the specs shared out between them
bun run previews -- -- --dry-run           # print the plan and the warden command, run nothing
bun run previews -- -- --headless          # no simulator windows
```

**Two `--`, and the second is not a typo.** The root script is `turbo previews --filter=…`, so the
first `--` gets the flags past `bun run` and the second gets them past turbo. With one, turbo reads
`--only switch` as its own and fails with `Could not find task "switch"`. From inside this workspace
`bun scripts/capture-previews.ts --only switch` takes them directly.

**Three pieces, and the script is only the first.**

| Piece | What it owns |
| --- | --- |
| `scripts/capture-previews.ts` | The plan, the `warden e2e` call, and the manifest — never a finger on the screen |
| `warden.config.ts` | The `previews` suite: the `playground` project warden builds and caches by native fingerprint, `specsDir: e2e/previews`, the `iphone-17-pro` profile, Metro with the dev-menu-off launch args, one device per spec, idle devices shut down |
| `e2e/previews/<component>.e2e.ts` | One spec per component. `capture("id")` is a still; `capture("id", async (f) => { … })` is a clip whose body runs while the screen records. `capture.ts` is the helper every spec shares; `geometry.ts` and `video.ts` are its pure arithmetic and the recorder |

A run goes: the script hashes every captured demo and writes the stale ones to `.previews/plan.json`;
`warden e2e previews --specs <components> --count N` claims the simulators, builds or reuses the app,
starts Metro and runs the specs; each `capture()` reads the plan and `test.skipIf`s a demo not in it;
per theme it opens the deep link, waits for the preview route's sentinel to attach, reads the
measured bounds off its label, settles, then screenshots or records, pads, crops and encodes, and
writes a fragment to `.previews/fragments/<id>.json`; the script reads the fragments back, merges
them with the unchanged entries, renders `manifest.ts`, prunes and checks the budget. A demo with no
fragment, or one whose hash no longer matches, fails the run by name and keeps its previous entry;
the evidence is in warden's batch directory, which the script prints.

**What the flow helper gives a body.** `f.tap(id)`, `f.tapText`, `f.tapAt(nx, ny)`,
`f.longPress(id, ms)`, `f.swipe(from, by, { durationMs, momentum })`, `f.type(id, text)`,
`f.press(id, key, times)`, `f.visible`, `f.hidden`, `f.containsText`, `f.gesture(events)` and
`f.wait(ms)` — plus the raw `screen`, `device` and `app` fixtures and the window size for anything
else. Coordinates are fractions of the screen, as the old flows wrote them. `momentum: false` is a
timed path that eases into its end point and rests there, so nothing flings; `gesture` replays a
down–move–up route with the flow's own pauses. Both are timed paths, and today warden's
`screen.gesture.path` cannot carry one: it attaches a `durationMs` of its own and the driver refuses
the pair. The helper offers the timed route once per process and, on that refusal, replays every
route untimed — the same span at constant speed, with the holds dropped. A momentum-free drag
survives that well enough; a chart's scrub does not, because the 500 ms hold is what arms it, and
without it the drag is a plain pan that the navigation stack reads as a back-swipe. So the tooltip
clips in `chart`, `charts` and `kpi` are wrong until warden passes a timed path (or `holdMs`) through
its screen API; the fallback retires itself the day it does, and `previews:verify`'s contact sheets
are where to see it happen. A demo that types passes `{ types: true }` and is relaunched after each
theme, because a process that has typed answers the next accessibility read late or not at all.

**A capture types on the on-screen keyboard, never through a hardware one.** warden's `type` and
`press` send USB HID key events, and iOS treats the first one as a hardware keyboard attached: from
then on it parks the software keyboard off screen for every focus, so clips showed fields with no
keyboard and sheets sized for one that never came. `f.type` and `f.press` therefore tap the keys
themselves — `keystrokes.ts` plans the taps (shift for a capital, the numbers plane for a digit or
symbol, `delete` for Backspace, the return key by whatever the field names it), and a key the soft
keyboard does not have (Tab, arrows, Escape) is an error rather than a silent HID press. The first
capture on a device also sets `com.apple.keyboard.preferences AutomaticMinimizationEnabled` to `NO`
and relaunches once, because a simulator typed into over HID before — by an older run, by hand —
remembers it (`HardwareKeyboardLastSeen`). A field that focuses with no keyboard on screen fails the
spec by name instead of recording.

**A key is tapped at its centre (`pressKey`), never with `locator.tap()`.** Before it taps, a locator
checks that the keyboard is not covering its target, and warden-e2e 0.20 exempts only the keyboard
element itself, not the keys inside it. So every key read as covered, the locator dismissed the
keyboard with a hardware key event, and the tap found nothing: every typing demo failed on its first
key with `matched no elements within 30000 ms`. `screen.tapAt` makes no such check. Go back to
`locator.tap()` once warden's `coverOf` exempts the keyboard's descendants.

**Rules for a body.** Target `testID`s, not coordinates — a tap that finds nothing now fails the spec
rather than passing with a warning. End where you began: the media loops, so a body that toggles a
switch on and stops jump-cuts at the seam. Keep it under about three seconds. `demos.test.ts` holds a
demo's `capture.flow: true` and its block's body together, so a still cannot grow a body by accident
and a clip cannot lose one.

**Running a spec by hand.** `cd apps/playground && warden e2e previews --specs switch` runs one
component's spec with no plan, which captures every demo in it; the fragments land in `.previews/`
and `bun run previews` picks them up on its next run only if their hashes still match. Never start
Metro or export `WARDEN_*` yourself — `warden e2e` is the only supported way in, and a bare
`bun test --preload @delacour/warden-e2e/preload` run without that environment refuses to start.

**`bun run previews:verify` is the whole check, with nobody at the keyboard.** It recaptures a
selection with `--force` (`accordion,chart,input/variants/at-rest,bottom-sheet` by default — a
still-heavy component, the gesture-heavy one, a typing demo and a portal), compares every PNG the
selection owns pixel for pixel against the copy on `--base` (`origin/develop`), reads every clip's
duration against its baseline's and tiles a contact sheet of it, then writes
`.previews/verify/report.md` and exits 1 on a failed capture, a missing or resized file, or a still
that moved more than `--max-diff` percent (2) of its pixels, counting a pixel only when it is more than
`--fuzz` percent (10) off — two renders differ by antialiasing on every glyph, and under 10% that noise
is a handful of pixels while a real change is thousands. `--no-capture` judges the tree as it is;
`--only`, `--count` and `--headless` pass through. Run it after any change to the capture pipeline
and read the report, not the terminal.

```bash
bun run previews:verify                                   # from the root, through turbo
bun run previews:verify -- -- --only switch --headless    # the same two -- as previews
```

Two things the first runs taught, both now built in: Pulsar plays every haptic as a sound on a
simulator and AudioToolbox aborts the process when the simulator has no audio output — a headless one
has none — so `preview.tsx` mutes it before a demo mounts; and a deep link that reaches
expo-dev-launcher while the bundle is still loading cancels the load and leaves the launcher's home
up, so the first capture in a process waits for the home screen's navbar before it opens a link.

**Waiting on warden.** Three things the helper works around, each behind a check that retires it
when warden ships the piece: a timed path through `screen.gesture.path` (above); a recorder, for
which the clip is `xcrun simctl io recordVideo` on the leased device and so shows no touch indicator;
and the `from`/`to` form of `screen.swipe` having no `momentum` switch, which is why a momentum-free
drag is written as a path at all. Check warden's log before blaming a clip.

**The converter stays.** `scripts/previews/convert-flows.ts` turned the retired YAML fragments into
these specs — `bun scripts/previews/convert-flows.ts --flows <dir> [--only switch] [--flip]` — and is
kept because the aggregate's flows are converted with it next.

**It writes into another workspace** — `apps/web/public/previews/**` and
`apps/web/src/previews/manifest.ts`. Both are generated; neither is edited by hand. The script
lives here because everything it reads lives here: the demos, the scheme, the bundle id, the
prebuild guard and the native project.

**A device frame is full-bleed, and no demo opts into that.** `src/app/preview.tsx` gives a
`capture.frame: "device"` demo the whole window with no gutter, because the script crops the whole
screen for one and a shrink-wrapped screen is never the intent. All three device demos had left
`align` unset and published a screen collapsed to the width of its narrowest row; the stage decides
from the frame now, so there is nothing left to forget.

**There are two long edges.** `MAX_EDGE` is 720 for a stage capture — roughly 2x the width the docs
draw it at — and `DEVICE_MAX_EDGE` is 1440 for a device one, because the landing hero draws a whole
phone 300 CSS px wide and 720 on the long edge left only 332 across it. A demo's hash carries its
own frame's edge, so moving one cap re-captures only the demos it governs.

**Captures are in the house, and the house is the Devl material.** `preview.tsx` applies
`HOUSE_CONFIG` before the sentinel can report ready, so every frame is graphite, JetBrains Mono, headings
included. The faces are embedded in the native build (see Fonts are embedded), so they are present at
first paint and there is nothing to await. Moving the captures off the library default changes every
demo's pixels, not its hash: rerun with `--force` once, with the user's approval.

**A run is incremental.** Each demo's source, meta, capture block and the encode settings hash
together, and an unchanged demo whose files are present is skipped. That is what keeps committed
media from becoming permanent churn in a repository that cannot delta-compress it — a run after
touching one component rewrites that component and nothing else.

**The media's `?v=` cache-buster is its own bytes, not that hash.** Vite copies `public/` with no
content hashing of its own and `/previews/**` is cached for a day, so the query string is the only
thing that tells a browser a file changed. It used to be the source hash, and a `--force` recapture
after a library change — the demo untouched, the pictures new — kept every URL, so a returning reader
was served the old picture. `mediaVersion` in `scripts/previews/config.ts` hashes every file a demo
publishes, both themes, and the spec writes it into the fragment once the files are on disk.

The script fails the run if the media directory passes its size budget, naming the largest files.
Raise `BUDGET_BYTES` in `scripts/previews/config.ts` deliberately or not at all.

The stage `src/app/preview.tsx` renders is **not** in a demo's hash — only its source, meta, block
and edge are. So a change to the harness alone re-captures nothing, and has to be published with
`--force`.

**Neither is the component.** A demo imports `@delacour/react-native-ui/button`; the hash reads the
demo's text, not what that import resolves to. Edit `button.variants.ts` and an incremental run
skips every Button demo — so a library or engine change is recaptured with
`--only <components> --force`, and `bun run previews:affected` (from the root) names the components,
importers included. The root `AGENTS.md` makes this a requirement of the branch, under Conventions.

### Static and animated

A demo with no `capture.flow` is a screenshot. One with `flow: true` is recorded: the helper pads,
runs the body, pads again, then crops and encodes the clip and takes its poster from the clip's own
first frame. The recording is `xcrun simctl io recordVideo` on the leased device until warden grows a
recorder of its own, which is why a clip shows no touch indicator.

### The build warden runs

The suite builds the app itself (`app: { kind: "dev" }` in `warden.config.ts`) — a development-simulator build,
keyed by native fingerprint and reused until a native dependency moves — and serves it from a Metro
it owns. A dev client draws expo-dev-menu's floating "Tools" button over the top-right of every
screen, `/preview` included, and a `device` frame would keep it; the suite's `metro.launchArgs`
turn that button, the onboarding sheet and the dev menu off at launch. What a dev client still is:
Hermes without optimisation, Reanimated at debug speed and a LogBox that can open on a warning.
Publishing from a Release variant is the follow-up.

### If a capture looks wrong

| Symptom | Cause |
| --- | --- |
| Rows collapsed, text missing | The demo is a container and needs `capture.align: "stretch"` — unless it is a `device` frame, which is full-bleed already and cannot be fixed this way |
| Empty box | The demo mounts into a portal; it needs `capture.frame: "device"` |
| A control caught mid-animation | The settle gate ended early — the demo probably animates for longer than it looks |
| A clock-driven demo caught mid-tick, every time | The default 500 ms settle window closes most of a second after a tick, so the capture lands on the next one. Set `capture.settleMs` lower — `countdown` uses 150 |
| The clip jump-cuts at the loop | Its body does not return the UI to where it started |
| A clip of a motionless screen | Every step found its target and the demo did not move: the `testID` is on a wrapper, not the part that answers the touch |
| `preview-ready` never attached | The deep link did not land — the id in `capture()` is not a demo, or the app warden launched is not this worktree's; read `screen-at-failure.txt` in the batch directory |
