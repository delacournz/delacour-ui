---
"@delacour/react-native-ui": minor
---

Add `hideOnScroll` and `hasBorder` to `Screen.Navbar`, and an app-wide back for `Screen.Navbar.BackButton`

- `hideOnScroll` slides the bar away as the page scrolls down and back on a small scroll up, from
  anywhere in the page. It stays at the top, through a pull to refresh, on a page too short to scroll, and
  while a screen reader is on; under Reduce Motion it fades. `useScreen().navbar.offset` says how far it has
  slid, and `Screen.ScrollShadow` follows it.
- `hasBorder={false}` removes the bar's bottom line.
- `Screen.Navbar.BackButton`'s `onPress` is optional. Without one it calls `DelacourProvider`'s new `onBack`,
  so an app hands its router over once: `<DelacourProvider onBack={() => router.back()}>`.
  `NavigationBackProvider` and `useNavigationBack` do the same for part of an app.
