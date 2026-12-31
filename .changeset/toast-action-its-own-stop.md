---
"@delacour/react-native-ui": patch
---

Let a screen reader reach a `Toast`'s action

A toast was one accessible element, so VoiceOver and TalkBack could not move to its action or its close button.
Activating the message ran the action, and nothing said so. The message, the action and the close button are now
separate stops, and the message is still announced once.

- With a screen reader on, a toast with an action and no `duration` stays until it is answered or dismissed.
- Accessibility props set on `Toast` go to `Toast.Content`, the element that is read. In a toast you compose
  yourself, keep the controls outside `Toast.Content`.
