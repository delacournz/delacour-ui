import type { ReactElement, ReactNode } from "react";
import { Pressable, type PressableProps } from "../pressable";
import { Text } from "../text";
import { useToastPart } from "./toast.context";
import { toastVariants } from "./toast.variants";

export type ToastActionProps = Omit<PressableProps, "asChild" | "busy" | "children"> & {
	/** The label. A string is set in the action's type; anything else is drawn as given. */
	children: ReactNode;
};

/**
 * The toast's one action — "Undo", "Retry", "View".
 *
 * A compact text button in the primary colour. Pressing it runs `onPress` and
 * then hides the toast: an action answered is a message finished with.
 *
 * A stop of its own for a screen reader, after the message.
 */
export function ToastAction({
	accessibilityLabel,
	children,
	className,
	feedback = "fade",
	onPress,
	...props
}: ToastActionProps): ReactElement {
	const { hide, labels } = useToastPart("Toast.Action");
	const label = accessibilityLabel ?? (typeof children === "string" ? children : labels.action);

	const slots = toastVariants();

	return (
		<Pressable
			accessibilityLabel={label}
			accessibilityRole="button"
			className={slots.action({ className })}
			feedback={feedback}
			hitSlop={6}
			onPress={() => {
				onPress?.();
				hide();
			}}
			{...props}
		>
			{typeof children === "string" ? <Text className={slots.actionLabel()}>{children}</Text> : children}
		</Pressable>
	);
}
ToastAction.displayName = "DelacourUI.Toast.Action";
