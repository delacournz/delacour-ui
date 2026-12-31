---
"@delacour/react-native-ui": patch
---

Let a screen reader reach a `Toast`'s action

A toast was one accessible element, so VoiceOver and TalkBack could not move to its action or its close button.
Activating the message ran the action, and nothing said so. The message, the action and the close button are now
separate stops, and the message is still announced once.

- With a screen reader on, a toast with an action and no `duration` stays until it is answered or dismissed.
- The label, hint, role, state, value, live region and actions set on `Toast` go to `Toast.Content`, the element
  that is read, as do `aria-label` and `aria-live`.
- In a toast you compose yourself, put the message in `Toast.Content`, which carries the live region, and keep the
  controls outside it; one inside warns in development. Pass `duration: 0` if it has an action.
