---
"@delacour/react-native-ui": patch
---

`Screen.ScrollShadow`'s bottom fade now anchors at the footer's top edge — its content, padding, floating gap and the safe-area inset — instead of the footer's content height, so it no longer sits behind an overlay footer and peeks out at a floating tab bar's rounded ends. Under an `overlay` footer it also paints solid from the screen edge up to that anchor, so rows no longer run crisp behind the footer and the home indicator; mount the shadow before the footer. The top fade was already anchored at the navbar's full height and is unchanged.
