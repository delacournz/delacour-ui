---
paths:
  - "packages/react-native-ui/src/components/**/*.tsx"
---

# Compound component layout

One file per part. `button.tsx` holds the root and nothing else the parts need,
`button-label.tsx` holds `Button.Label`. The point is navigability: a part has a
path of its own rather than a line number in a 270-line file.

The root file ends with a single `Object.assign` naming every slot:

```tsx
function ButtonRoot({ … }: ButtonProps): ReactElement { … }

/**
 * Full doc comment, with @example blocks, lives HERE — on the const.
 */
export const Button = Object.assign(ButtonRoot, {
	/** One line per slot. This is what hovering `<Button.Label>` shows. */
	Label: ButtonLabel,
	StartContent: ButtonStartContent,
	EndContent: ButtonEndContent,
	displayName: "DelacourUI.Button",
});
```

and every part file ends with its own, on the line after the closing brace:

```tsx
export function ButtonLabel({ className, ...props }: ButtonLabelProps): ReactElement { … }
ButtonLabel.displayName = "DelacourUI.Button.Label";
```

Five things about that block are load-bearing:

1. **The root must be a `function` declaration.** Passing a function
   *expression* to `Object.assign` takes it off React Compiler's known-HOC list,
   and the component is dropped from compilation silently — no warning, the
   memoization simply disappears.
2. **The doc comment goes on the `const`, never on `XRoot`.** A doc left on the
   private root hovers as empty at the call site; the `@example` blocks are lost.
3. **Per-slot one-liners are the reason to prefer `Object.assign`** over
   `Button.Label = ButtonLabel`. They surface on hover at `<Button.Label>`,
   where the trailing-assignment form showed nothing.
4. **`displayName` is required, on every component, and it is
   `DelacourUI.` + the component's dotted path in the public API.** React
   DevTools reads `displayName || name`, so without it every tree row, error
   stack and profiler entry reads `ButtonRoot`.

   ```
   DelacourUI.Button                 root
   DelacourUI.Button.Label           slot — the Object.assign key, verbatim
   DelacourUI.Input.Group            nested compound root
   DelacourUI.Input.Group.Prefix     nested slot
   DelacourUI.Text.Display           preset
   ```

   **Every** component takes one, not only the roots — a part, a context
   provider (`DelacourUI.Badge.Provider`, `DelacourUI.Text.ClassProvider`) and an
   internal leaf nobody imports (`DelacourUI.Spinner.Arc`,
   `DelacourUI.Screen.Footer.Background`) all appear in a DevTools tree, so all
   three need a name that says where they sit. A non-slot component dots under
   whatever owns it.

   There are two legal forms and no third. A root's goes **inside the
   `Object.assign`**; everything else takes a trailing statement on the line
   after its closing brace, as `button-label.tsx` does above and as the two
   `memo` consts and the `forwardRef` scrollables in `screen/` do after their
   `});`. `Button.displayName = …` *after* the assign is a type error.

   A `forwardRef` scrollable is cast to a hand-written component type to keep its
   generic, and that type declares `displayName?: string` for exactly this — see
   [Screen](../../../packages/react-native-ui/src/components/screen/AGENTS.md).

   Three names do not fall out of the rule mechanically. `DelacourProvider` is
   `DelacourUI.Provider`, because prefix-plus-symbol would stutter and this
   matches its export subpath. `ListGroup`'s slots keep the flat keys the assign
   gives them — `DelacourUI.ListGroup.ItemPrefix`, never `.Item.Prefix`. And
   `ScreenRoot` is named by the assign in `screen.tsx` rather than in
   `screen-root.tsx`, the one root that lives in a different file from its own
   compound surface — do not add a second assignment beside the declaration.

   `src/display-name.test.ts` enforces all of this. It reads the `.tsx` tree as
   source text rather than importing it, so it works where no renderer does; a
   new component fails `bun test` by name until it is named.
5. **A slot may not be named `name`, `length`, `caller` or `arguments`.** Those
   are non-writable on a function and `Object.assign` throws at module init.

**One carve-out: a part that is a pure preset lives in the root file.** A part
naming a variant and nothing else — reading no context, holding no logic, no
state — has nothing to navigate *to*, so a file of its own would be folder weight
without the payoff this rule exists for. `Text` is the one that qualifies today:
its thirteen presets are `function` declarations in `text.tsx`, each with its own
doc comment, and it needs no shared-implementation leaf because there are no part
files to close a cycle with. A part that calls a `useXPart` hook or wraps its own
children — `Button.Label`, `ListGroup.Item` — does **not** qualify. Do not
"tidy" `Text`'s presets into thirteen files.

Helpers follow their caller, not the root: `wrapListGroupItemText` lives in
`list-group-item.tsx` because `ListGroup.Item` wraps its own bare text, while
`withDividers` stays in `list-group.tsx` because the root inserts the dividers.
Putting a part's helper in the root file closes a cycle.

`{name}.types.ts` holds **only** prop types shared by two or more modules in the
folder (`ButtonSlotProps`, `ListGroupSlotProps`, `ListGroupTextProps`). A type
with exactly one consumer stays in that consumer's file.

Parts are exported from their own module so the root can import them, but are
**not** re-exported from `index.ts` — the public surface stays the root, its prop
types, its context and its variants. Nothing outside reaches past the index.
