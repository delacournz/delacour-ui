import type { ReactElement } from "react";
import { View, type ViewProps } from "react-native";
import { warnInteractiveChildInAccessible } from "../../lib/interactive-child";
import { useToastPart } from "./toast.context";
import { toastVariants } from "./toast.variants";

export type ToastContentProps = ViewProps & { className?: string };

/**
 * The column holding the title and the description; takes the width the glyph
 * and the controls leave.
 *
 * One accessible element, so a screen reader reads the title and the description
 * as one message. Keep the controls outside it: inside, none can be reached.
 */
export function ToastContent({ className, ...props }: ToastContentProps): ReactElement {
	const { message } = useToastPart("Toast.Content");
	warnInteractiveChildInAccessible({
		accessible: props.accessible !== false,
		children: props.children,
		component: "Toast.Content",
	});
	return <View accessible className={toastVariants().content({ className })} {...message} {...props} />;
}
ToastContent.displayName = "DelacourUI.Toast.Content";
