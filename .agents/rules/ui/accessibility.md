---
paths:
  - "packages/react-native-ui/src/hooks/{use-announce,use-looping-motion,use-calm-motion,use-modal-accessibility,use-labels}*"
  - "packages/react-native-ui/src/lib/{announce,looping-motion,calm-motion,interactive-child,modal-accessibility,labels}*"
---

# Announcements, looping motion and merged containers

## Announcements

A component that has to be *heard* — a result, a value after a step, a loading state settling —
goes through one helper rather than calling `AccessibilityInfo` itself, because the platforms
disagree and getting it wrong is either silence or double speech:

| Module | What it holds |
| --- | --- |
| `lib/announce.ts` | The pure half: `resolveAnnounceRoute` (one route per platform — iOS announces, Android uses a live region **or** an announcement, the web a live region), `resolveLiveRegion`, and `createAnnouncer`, which throttles and coalesces per key |
| `hooks/use-announce.ts` | The platform binding: `announce(message, options)`, `useAnnounce()` (keyed to the instance, pending speech dropped on unmount) and `useAnnouncement(message, options)`, which returns the `accessibilityLiveRegion` to spread and announces only where that live region does not |

Four rules:

- **Never both on Android.** A live region and `announceForAccessibility` carrying the same text are
  heard twice. `useAnnouncement` picks one; a hand-written `accessibilityLiveRegion` beside an
  `announce()` call is the bug this exists to remove.
- **iOS has no live regions.** VoiceOver ignores `accessibilityLiveRegion`, so a component relying on
  one alone is silent there. That is why `useAnnouncement` announces on iOS whatever the channel.
- **A stream takes the announcement channel.** A live region speaks every change and cannot be
  throttled; a stepper held down or a clock ticking passes `channel: "announcement"` so the
  announcer coalesces the burst to its first and last message.
- **Every announcing component takes an opt-out** — an `announce` prop (or the component's own
  equivalent) passed through as `enabled`, for an app that speaks the same event itself.

## Looping motion

A loop that never ends by itself — a marquee, a typing caret, a marching edge, autoplay — asks one
hook whether to move, because WCAG 2.2.2 (Pause, Stop, Hide) wants three things of it and each
component used to answer a different subset:

| Module | What it holds |
| --- | --- |
| `lib/looping-motion.ts` | The pure half: `resolveLoopingMotion` (the hold — `calm`, `screen-reader`, `paused` or `none`), `resolveLoopingMotionActions` and `resolveLoopingMotionToggleLabel` |
| `hooks/use-looping-motion.ts` | `useLoopingMotion({ isPaused, defaultPaused, onPausedChange, labels })` and `useScreenReaderEnabled()`, one shared subscription for every caller |

Rules:

- **Calm motion and a screen reader rest the loop; a user pause freezes it.** A rest state is the
  whole phrase, the still strip scrolled by hand; a pause stops where it is so resume carries on.
- **Every looping component takes `isPaused` / `defaultPaused` / `onPausedChange`.** That is the
  persistent pause an app wires to its own control. Accessibility actions go only on an element
  that is already one accessible element — making a container `accessible` to host them swallows
  its children.
- **A transition is not a loop.** A panel opening or a preview lifting ends by itself and reads
  `useCalmMotion` directly.
- The pause control's strings are `labels.motion` (`useLabels`).

## Merged containers

A container that is one accessibility element (`accessible`) is read as one stop: a screen reader
never focuses anything inside it, so a `Pressable` composed into it is unreachable however it looks.
A container that has to stay one stop keeps its inner controls reachable the way `Chip`, `Attachment`
and `Badge` do — **one stop, each inner control mirrored as a named `accessibilityActions` entry, and
the drawn duplicate hidden** (`accessibilityElementsHidden` plus
`importantForAccessibility="no-hide-descendants"`), so nothing is announced twice.

| Module | What it holds |
| --- | --- |
| `lib/interactive-child.ts` | `findInteractiveChild` (walks the element tree a container was handed for a press handler or control role, skipping hidden subtrees) and `warnInteractiveChildInAccessible`, a development-only warning, once per component and control, when an `accessible` container wraps one |

It reads props, not the rendered tree, so a control a composite child draws internally is not seen;
a merged container still decides its own actions rather than relying on the warning.
