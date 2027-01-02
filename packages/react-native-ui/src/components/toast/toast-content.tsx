import type { ReactElement } from "react";
import { View, type ViewProps } from "react-native";
import { warnInteractiveChildInAccessible } from "../../lib/interactive-child";
import { Pressable } from "../pressable";
import { useToastPart } from "./toast.context";
import { toastVariants } from "./toast.variants";

/** Reaches the glyph and the card's own padding, so a tap left of the title still counts. The trailing side is the controls'. */
const PRESS_SLOP = { top: 12, bottom: 12, left: 48, right: 0 } as const;

export type ToastContentProps = ViewProps & {
	className?: string;
	/** Makes the message a button. Pressing it calls `onPress` and hides the toast. */
	onPress?: () => void;
};

/**
 * The column holding the title and the description; takes the width the glyph
 * and the controls leave.
 *
 * One accessible element, so a screen reader reads the title and the description
 * as one message. Keep the controls outside it: inside, none can be reached.
 *
 * With `onPress` that element is a button: a tap and a screen reader's
 * activation both run it and hide the toast, and "Dismiss" still only hides.
 */
export function ToastContent({ className, onPress, children, ...props }: ToastContentProps): ReactElement {
	const { hide, message } = useToastPart("Toast.Content");
	warnInteractiveChildInAccessible({
		accessible: props.accessible !== false,
		children,
		component: "Toast.Content",
	});
	const classes = toastVariants().content({ className });
	if (!onPress) {
		return (
			<View accessible className={classes} {...message} {...props}>
				{children}
			</View>
		);
	}
	const { style, ...rest } = props;
	return (
		<Pressable
			{...message}
			accessibilityRole="button"
			role="button"
			asChild
			className={classes}
			feedback="fade"
			hitSlop={PRESS_SLOP}
			onPress={() => {
				onPress();
				hide();
			}}
			{...rest}
		>
			<View style={style}>{children}</View>
		</Pressable>
	);
}
ToastContent.displayName = "DelacourUI.Toast.Content";
