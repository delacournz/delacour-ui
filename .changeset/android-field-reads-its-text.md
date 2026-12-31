---
"@delacour/react-native-ui": patch
---

Let TalkBack read the text in a labelled field

On Android a field with an `accessibilityLabel`, or a `Field.Label`, was read as its name only: "Email. Edit box",
whatever it held. TalkBack now reads the text first and the name after it. This covers `Input`, `Textarea`, `SearchBar`,
`TagInput`, `Feedback.Field` and the searches in `Select` and `Combobox`. iOS is unchanged.

On Android the name is now the field's hint while it holds text or shows a placeholder, so a test that finds the field
by its label there should use its `testID`.
