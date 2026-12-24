# Post

A social card: an author, a body, optional media and the counts underneath, with the counts
animated. Compound root plus `Post.Header`, `Post.Author`, `Post.Community`, `Post.Action`,
`Post.Title`, `Post.Body`, `Post.Media`, `Post.Footer`, `Post.Stat` and `Post.Votes`.

`import { Post } from "@delacour/react-native-ui/post";`

## Files

| File | What it holds |
| --- | --- |
| `index.ts` | → `@delacour/react-native-ui/post` |
| `post.tsx` | Root + the `Object.assign` compound surface |
| `post-header.tsx` | `Post.Header` — the row above the content |
| `post-author.tsx` | `Post.Author` — face, name, verified check, handle, relative time |
| `post-community.tsx` | `Post.Community` — the header a `vote` card leads with |
| `post-action.tsx` | `Post.Action` — an icon button in the header |
| `post-card-action.tsx` | Internal `PostCardAction` — the screen-reader stop for a pressable card's own press and long press |
| `post-title.tsx` | `Post.Title` |
| `post-body.tsx` | `Post.Body` — the tokenised renderer and the "more" clamp |
| `post-media.tsx` | `Post.Media` — the fixed-shape frame, fallback and scrim |
| `post-footer.tsx` | `Post.Footer` |
| `post-stat.tsx` | `Post.Stat` — the glyph that fills and pops |
| `post-stat-count.tsx` | `DelacourUI.Post.Stat.Count` — the internal rolling number, shared by `Stat` and `Votes` |
| `post-votes.tsx` | `Post.Votes` — the score pill |
| `post.context.tsx` | `PostProvider`, `usePost()`, `usePostContext()`, `usePostPart()` |
| `post.types.ts` | `PostSlotProps`, shared by `Header` and `Footer` |
| `post.variants.ts` | The slotted `tv()`, the layout/scrim/vote/tone/fill resolvers, no RN imports |
| `post.utils.ts` | `formatCompactCount`, `formatRelativeTime`, `tokenizePostBody` and the a11y label builders |
| `post.variants.test.ts` | |
| `post.utils.test.ts` | |
| `post.render.test.tsx` | Mounted under Jest — parts, a11y labels and state, stat/vote/body/media callbacks, a part outside its root throwing |

## Design

- **Axes**: `variant` — `feed`, `vote`, `compact`, `media`; `size` — `default`, `sm`. A stat has
  `tone` — `neutral`, `like`, `save`, `repost` — crossed with `active`, and `align` — `start`,
  `end`. The vote pill has `vote` — `none`, `up`, `down` (`resolveVoteKey`, because `tv` cannot key
  on `null`).
- **The variant decides layout, never which parts exist.** `resolvePostLayout` is the only place a
  shape is described — `hasMedia`, `handleInline`, `mediaScrimDefault`, `authorOverMedia` — and
  the parts read it. Changing a card's shape is a prop change, not a restructured tree.
- **Nothing is counted here.** `active`, `value`, `vote` and `score` are caller state. An
  optimistic like and the server's answer are two values only the app can reconcile; a component
  that kept its own count would show the wrong one the moment they disagreed. Post owns what a
  press looks like.
- **A pressable card is `accessible={false}`.** An accessible parent swallows its children on iOS,
  so a card that merged would hide like, reply and the author's profile tap from VoiceOver. That
  leaves the card's own `onPress` / `onLongPress` with no element to act on, so a pressable, enabled
  card renders `PostCardAction` as its first child: a one-point, transparent library `Pressable`
  ("Open post", role button) pinned to the corner, out of flow, with `pointerEvents="none"` so a
  finger still lands on the card. `Pressable` routes a screen reader's activation to `onPress` per
  platform (`onAccessibilityTap` on iOS, `activate` on Android); `longpress` ("More options") is
  added on every platform by `resolvePostCardActions`. It works for a post with no `Post.Body`.
  Not a `Text` — on iOS Fabric a paragraph is never the accessibility element, so actions on it never
  fire — and not a merged body frame, which would hide the body's own links. Not `opacity: 0`: UIKit
  and TalkBack skip a transparent view. A disabled or press-less card has no carrier; without
  `onPress` the root is a plain `View`. Passing `accessible` to `Post` yourself merges the card and
  swallows its controls — a development warning says so.
- **The spoken strings are the `labels` prop, not literals.** The relative time (`timeShort`,
  `timeSpoken`), the author, community, stat and score labels, the vote arrows and announcement
  (`upvote`, `downvote`, `voteAnnouncement`), the body toggle (`more`, `less`, `showMore`,
  `showLess`) and the card carrier (`openPost`, `moreOptions`) come from `lib/labels` through
  `useLabels("post", labels)`, resolved once on `Post` and shared through `PostContext`. Precedence:
  a part's own `accessibilityLabel` (or `timestamp`) ← the root's `labels` ← `DelacourProvider`'s
  `labels` ← English. `PostCardAction` is handed them as a prop. The resolvers (`formatRelativeTime`,
  `resolveAuthorA11yLabel`, `resolvePostStatLabel`, `resolveVotesLabel`, `resolveVoteAnnouncement`,
  `resolveBodyToggleA11y`, `resolvePostCardActions`) take `labels` as their last argument, default
  to English and hold no English themselves; `formatRelativeTime` hands the catalog a bucket
  (`PostTimeAgo`) and numbers arrive pre-grouped by `formatGroupedNumber`. Month names live in the
  catalog. `compact` counts (`1.2K`) are not catalogued.
- **The "more" / "less" toggle is labelled "Show more" / "Show less"** (the visible word is in the
  name) and carries `accessibilityState.expanded`. It is one `Pressable` stop
  (`feedback="none"`) around a plain `Text`: a `Text` with `onPress` is a second VoiceOver stop on iOS.
- **`Post.Author` and `Post.Community` are one stop each.** Their labels are built by
  `resolveAuthorA11yLabel` — "Aria Whitlock, @aria, verified, 3 minutes ago" — so the time is read as
  words, never "3m", and four elements are not four swipes.
- **Lit glyphs are the same glyph, filled.** Central Icons is an outlined set and
  `CentralIconBase` pins `fill="none"` after the caller's props, so no prop can fill one. `Post.Stat`
  draws a filled copy of the outline (`POST_FILL_PATHS`, copied from the glyph's own path data)
  *under* the glyph. A heart that swapped shape on toggle reads as a different control.
  `resolveStatFillPath` defaults the heart for `like` and the bookmark for `save`; a caller drawing
  `like` with a thumb passes `fillPath=""`, or the heart would show through it.
- **The count rolls the way it moved.** `PostStatCount` keys the number on its text; the arriving
  number enters with `SlideInDown` when it rose and `SlideInUp` when it fell, the leaving one only
  fades. Only the arriving half carries direction — the leaving half was rendered before the
  change was known. A string or a first value cross-fades: a roll in a guessed direction is worse
  than none (`resolveStatDirection`).
- **The direction is derived state, not a ref read in render.** The previous value lives in
  `useState` and is compared during render. React Compiler is on in the playground and treats a ref
  read in render as stable — the roll would always go the first way it went.
- **`LayoutAnimationConfig skipEntering` keeps the first value still.** A feed mounting forty cards
  should not roll forty numbers into place.
- **The pop is on activation only.** `withSequence` springs the glyph to 1.2 and back when `active`
  turns on, never when it turns off — un-liking is not an event worth celebrating.
- **Reduced motion follows the OS; calm motion is not consulted.** The roll and the pop are
  behaviour, not decoration: `ReduceMotion.System` on the layout animations swaps the number
  instantly, and `useReducedMotion()` skips the pop. Post has no loop, so `useCalmMotion` — which
  is for endless motion — does not apply. Do not add it to the roll.
- **Media has a fixed shape.** The frame's height is `aspectRatio` (16:10 by default), never the
  picture's, so a tall photo and a wide one make the same card and a feed does not jump as images
  arrive. A muted fill sits under a loading image and an image glyph replaces a failed one, in the
  same frame. The ratio is a `style`: a runtime number has no class.
- **A pressable picture is a press target laid over the frame.** `Pressable` takes no `style`, so
  the frame stays a `View` carrying the ratio, with an `absolute inset-0` `Pressable` over it.
- **`Post.Media`'s `children` replace the image, and are the only seam for galleries.** The frame,
  corners, ratio and scrim stay. That is where an app drops a carousel, a video or an
  attachment gallery; Post imports none of them and takes no `attachments` prop. `expo-image` is
  the obvious upgrade for the picture itself, through this slot — it is not a peer.
- **`compact` renders no media, and warns in development.** A timeline row has no picture; the
  `media` slot is also `hidden` there so a stray class cannot bring it back.
- **White over a photograph is the one raw colour, and it is deliberate.** `POST_ON_MEDIA_COLOR` and
  the `text-white` classes on the `media` variant's author: type laid on a picture has no theme
  surface to take a foreground from. The static black scrim (`POST_SCRIM_COLOR`, fading to the
  same black at zero alpha so it never greys through white) is what guarantees the contrast, in
  both themes. Nothing else names a raw colour or a `dark:` variant, and a test holds that.
- **Tokens, not components, for the card.** The root is a hand-rolled
  `bg-card border border-border rounded-lg`, not a `Card`: the `media` variant's picture is
  full-bleed, and a `Card` would bring a second padding model.
- **Body tokens are coloured always, pressable only with a handler.** A tag with no `onTagPress` is
  coloured text, not a link that does nothing; one with a handler is `accessibilityRole="link"`.
  `tokenizePostBody` is lossless, so a body never loses a character to parsing.
- **"More" is measured, not guessed.** A clamped `Text` reports only the lines it drew, so an
  expandable body lays an invisible, unclamped twin over itself and compares its line count with
  the clamp. A short post offers no "more" to tap into nothing (`resolveBodyClamp`).
- **Controls are 32 points with a 6-point hit slop.** `Post.Action`, the vote arrows and the stats
  reach 44 without growing the row — a test pins `POST_CONTROL_POINTS + 2 × POST_HIT_SLOP ≥ 44`.
- **The score's label sits on the score.** React Native has no group role VoiceOver reads, so
  "Score 1,240" is on the number between the arrows.
- **A vote is announced once, by the announcer, not a live region.** Focus stays on the arrow and its
  label has no score, and iOS has no live regions, so the score view's old `polite` region was silent
  there and would double-speak beside an announcement on Android. `Post.Votes` records a press, and
  when `vote` or `score` changes within 3 s speaks `resolveVoteAnnouncement` ("Upvoted, score 1,241")
  through `useAnnounce`. A score changing with no press (server refresh) stays silent by design.
  `announce={false}` opts out.
- **Stats speak the full number.** `resolvePostStatLabel` builds "Like, 1,234" from the raw value,
  so `1.2K` is never read as "one point two K". On/off is `accessibilityState.selected`.
- **`formatRelativeTime` is private to Post.** It is not hoisted to `src/lib/` — the media
  category's lead dedupes time helpers after integration.

## Accessibility

| Part | Announced as |
| --- | --- |
| Card with `onPress` | not a stop — its children are (see above) |
| `Post.Author` / `Post.Community` | one element; a `button` with `onPress` |
| `Post.Action` | `button`, its required `accessibilityLabel` |
| `Post.Title` | `header` |
| Body tag / mention / link with a handler | `link` |
| `Post.Media` | `image` with `alt`; `alt=""` is skipped |
| `Post.Stat` | `button`, "Like, 216", `selected` when lit |
| `Post.Votes` | "Upvote" / "Downvote" buttons, `selected` when cast; "Score 1,240" (no live region); own vote speaks "Upvoted, score 1,241" |

- **Author and Community hide their avatar from assistive tech.** The parent's label already names the
  person or community; a labelled `Avatar` inside it was a second, identical announcement on Android.

## Previews (follow-up)

No demo carries `capture` yet: a captured demo needs a manifest entry<!-- registry:omit --> (`demos.test.ts` fails without one)<!-- /registry:omit -->, and
the media are shot after integration. The five to capture, all `align: "stretch"`: `feed-card`
(**hero**), `vote` (flow `post/vote` — tap `post-vote-up`, then again to clear), `compact-timeline`,
`media-first` and `live-counts` (flow `post/live-counts` — tap `post-like`, `post-repost`, then each
again). Add `<Preview id="post/feed-card" title={null} />` above `## Installation` in `post.mdx` in
the same change — a `<Preview id>` for an uncaptured demo throws at render.
