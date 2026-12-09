import { Children, isValidElement, type ReactElement, type ReactNode } from "react";
import { View } from "react-native";
import { useThemeLength } from "../../hooks/use-minimum-hit-target";
import { Button, type ButtonProps } from "../button";
import { BUTTON_HEIGHTS, buttonHeightVariable, resolveButtonSizeStep } from "../button/button.variants";
import { Icon } from "../icon";
import { useInputGroupPart, useInputGroupRowEdge } from "./input.context";
import {
	INPUT_GROUP_GUTTER_STEPS,
	INPUT_HEIGHTS,
	resolveGroupButtonClass,
	resolveGroupButtonEdgeInset,
	resolveGroupButtonEdgeStyle,
	resolveGroupButtonSize,
} from "./input.variants";

export type InputGroupButtonProps = Omit<ButtonProps, "size" | "variant" | "isDisabled"> & {
	/** Default `ghost`, which sits inside the box without a fill. `secondary` suits a trailing Apply or Go. */
	variant?: "ghost" | "secondary";
};

/**
 * A `Button` sized and wired for a group — a clear, a reveal toggle, a Send.
 *
 * Its size comes from the group's, one step down so it sits inside the border
 * with room around it, and square when it holds only an icon. It is disabled
 * with the group, but does not fade on its own: the group has already faded
 * the whole box once, so a second fade would leave it darker than anything else
 * that is disabled.
 *
 * Straight in the row and against the border, it pulls into the box's gutter so
 * it sits as far from that side as from the top and bottom
 * (`resolveGroupButtonEdgeInset`). Inside a decorator it keeps the decorator's
 * spacing.
 *
 * A press on it is its own — it does not focus the field the way a press on the
 * rest of the box does. Put it straight in the group's row, or inside a
 * decorator or a block.
 *
 * An icon-only button has no text for a screen reader to read, so name it with
 * `accessibilityLabel`; development builds warn when it is missing.
 *
 * @example
 * <Input.Group>
 *   <Input placeholder="Search" />
 *   <Input.Group.Button accessibilityLabel="Clear" onPress={clear}>
 *     <Icon icon={IconXmark} />
 *   </Input.Group.Button>
 * </Input.Group>
 */
export function InputGroupButton({
	variant = "ghost",
	className,
	children,
	accessibilityLabel,
	...props
}: InputGroupButtonProps): ReactElement {
	const { isDisabled, size } = useInputGroupPart("Input.Group.Button");
	const isIconOnly = isIconOnlyContent(children);
	const buttonSize = resolveGroupButtonSize(size, isIconOnly);
	const edge = useInputGroupRowEdge();

	// Heights and the spacing step under the resolved theme, so a denser style
	// keeps the button as close to the side as to the top and bottom.
	const boxHeight = useThemeLength(`--spacing-input-${size}`, INPUT_HEIGHTS[size]);
	const buttonHeight = useThemeLength(
		buttonHeightVariable(buttonSize),
		BUTTON_HEIGHTS[resolveButtonSizeStep(buttonSize)]
	);
	const spacing = useThemeLength("--spacing", 4);
	const edgeStyle = resolveGroupButtonEdgeStyle(
		edge,
		resolveGroupButtonEdgeInset({
			boxHeight,
			buttonHeight,
			gutter: Number(INPUT_GROUP_GUTTER_STEPS[size]) * spacing,
		})
	);

	if (process.env.NODE_ENV !== "production" && isIconOnly && !accessibilityLabel) {
		console.warn(
			"Input.Group.Button: an icon-only button needs an `accessibilityLabel`, or a screen reader announces it as an unlabelled button."
		);
	}

	// The margin is a runtime number from the theme, which no compiled class can
	// carry and `Button` takes no `style`, so a plain view holds it. It is always
	// there, so the button is never remounted when its edge changes.
	return (
		<View style={edgeStyle}>
			<Button
				{...props}
				accessibilityLabel={accessibilityLabel}
				className={resolveGroupButtonClass({ className, isDisabled })}
				isDisabled={isDisabled}
				size={buttonSize}
				variant={variant}
			>
				{children}
			</Button>
		</View>
	);
}
InputGroupButton.displayName = "DelacourUI.Input.Group.Button";

/** Whether every child is an `Icon` — the button then has no text of its own. */
function isIconOnlyContent(children: ReactNode): boolean {
	const items = Children.toArray(children);
	return items.length > 0 && items.every((child) => isValidElement(child) && child.type === Icon);
}
