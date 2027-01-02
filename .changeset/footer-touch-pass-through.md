---
"@delacour/react-native-ui": patch
---

`Screen.Footer` lets touches through around its content

An `overlay` footer spans the screen, and its transparent margins took every touch: a row showing beside
a narrow footer, such as the last messages beside a pill-shaped composer, could not be tapped or dragged from. The footer's
own boxes are now `pointerEvents="box-none"`, so only its children take touches. A `static` footer is
unchanged.

Two props come with it:

- `touchBandHeight` keeps a full-width strip that does take touches, measured up from the bottom edge of the
  footer's content, for a footer that wants a larger grab area than it paints.
- `contentClassName` styles the footer's content box, to cap its width on a tablet:
  `contentClassName="w-full max-w-lg self-center"`.
