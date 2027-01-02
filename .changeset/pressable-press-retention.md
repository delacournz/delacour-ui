---
"@delacour/react-native-ui": minor
---

Let a `Pressable` keep its press when the finger rolls off, and fire on press-in

`pressRetention="retain"` keeps a press whose finger has left the element, for small keys a fast thumb rolls
off. `pressRetentionDistance` bounds how far it may travel. `fireOn="pressIn"` calls `onPress` as the finger
lands. All three are off by default, so an existing pressable behaves as before.
