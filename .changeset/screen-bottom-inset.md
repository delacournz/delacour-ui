---
"@delacour/react-native-ui": minor
---

Add `Screen.BottomInsetProvider`, so screens clear a bar drawn outside them

A floating tab bar drawn by a navigator's layout sits over every `Screen` and inside none, so nothing
measured it and each screen needed its own padding. Whoever draws the bar now publishes what it occupies:

```tsx
<Screen.BottomInsetProvider height={barHeight}>
  <Slot />
</Screen.BottomInsetProvider>
```

`height` is a number, or a shared or derived value for a bar that hides. The scrollables, `Screen.View`,
`Screen.Footer`, `Screen.ScrollShadow` and `Screen.ChatList` follow it on the UI thread, and it is never
added to an open keyboard. The nearest provider wins, and `height={0}` opts a screen out. With no
provider nothing changes.

`useScreenBottomInset()` reads the value for a scrollable of your own, with `resolveBottomEdge` and
`resolveBottomObstruction` for the arithmetic. `useScreenBottomEdge()` is the same for a list the keyboard
lifts, and holds still while the keyboard is up.
