---
"@delacour/react-native-ui": minor
---

Draw overlays, sheets and toasts above native modal screens

A `BottomSheet`, `Dialog`, `Drawer`, `Select`, `Popover` or `toast` opened from an iOS route presented as
`modal`, `fullScreenModal` or `formSheet` drew behind it, or not at all. Each now draws above it with nothing
to write:

- A `Screen` inside a native modal hosts the overlays opened from it, and so does an open `ImageViewer`.
- On iOS toasts draw in the window layer `react-native-screens` provides, above every native modal, and stay up
  when the modal they were raised in closes.
- A sheet opened from a dialog draws above that dialog, and so does a dialog opened from a sheet, however many
  are stacked and whatever closed in between.

`Overlay.Host` is new, for a native modal with no `Screen` in it, such as a React Native `Modal`:

```tsx
<Modal visible={isOpen}>
  <GestureHandlerRootView style={{ flex: 1 }}>
    <Overlay.Host>
      <Editor />
    </Overlay.Host>
  </GestureHandlerRootView>
</Modal>
```

A sheet needs `OverlayProvider` for this, as dialogs already do. An explicit `hostName` and
`BottomSheet.Host` work as before.
