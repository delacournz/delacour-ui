import { type ReactElement, type ReactNode, useCallback, useMemo } from "react";
import { View, type ViewProps } from "react-native";
import { useLabels } from "../../hooks/use-labels";
import type { ToastLabels } from "../../lib/labels";
import { IconDefaultsProvider } from "../icon";
import { type ToastContextValue, type ToastMessageProps, ToastProvider, useToastItemContext } from "./toast.context";
import type { ToastStatus } from "./toast.store";
import { resolveToastRole, TOAST_FOREGROUND_TOKEN, toastVariants } from "./toast.variants";
import { ToastAction } from "./toast-action";
import { ToastClose } from "./toast-close";
import { ToastContent } from "./toast-content";
import { ToastDescription } from "./toast-description";
import { ToastIndicator } from "./toast-indicator";
import { ToastTitle } from "./toast-title";

export type ToastProps = ViewProps & {
	className?: string;
	/** What the toast says: `default`, `info`, `success`, `warning` or `destructive`. Picks the glyph and the title's colour. */
	status?: ToastStatus;
	/** Hides the toast — the close control, the action and a screen reader's dismiss call it. Inside the viewport it defaults to hiding the toast being drawn. */
	onHide?: () => void;
	/**
	 * The spoken strings, laid over `DelacourProvider`'s `labels`, which sit over English. An
	 * action's or close control's own `accessibilityLabel` still wins.
	 */
	labels?: Partial<ToastLabels>;
	children?: ReactNode;
};

function noop(): void {}

function ToastRoot({
	status = "default",
	onHide,
	labels: labelsProp,
	className,
	children,
	accessibilityActions,
	accessibilityHint,
	accessibilityLabel,
	accessibilityLiveRegion = "polite",
	accessibilityRole = resolveToastRole(status),
	accessibilityState,
	accessibilityValue,
	"aria-label": ariaLabel,
	"aria-live": ariaLive,
	onAccessibilityAction,
	onAccessibilityEscape,
	onAccessibilityTap,
	role,
	...props
}: ToastProps): ReactElement {
	const item = useToastItemContext();
	const labels = useLabels("toast", labelsProp);
	const hide = onHide ?? item?.hide ?? noop;

	const message = useMemo<ToastMessageProps>(
		() => ({
			accessibilityActions: [
				{ name: "escape" },
				{ name: "dismiss", label: labels.dismiss },
				...(accessibilityActions ?? []),
			],
			accessibilityHint,
			accessibilityLabel,
			accessibilityLiveRegion,
			accessibilityRole,
			accessibilityState,
			accessibilityValue,
			"aria-label": ariaLabel,
			"aria-live": ariaLive,
			onAccessibilityAction: (event) => {
				const { actionName } = event.nativeEvent;
				if (actionName === "escape" || actionName === "dismiss") hide();
				onAccessibilityAction?.(event);
			},
			onAccessibilityTap,
			role,
		}),
		[
			accessibilityActions,
			accessibilityHint,
			accessibilityLabel,
			accessibilityLiveRegion,
			accessibilityRole,
			accessibilityState,
			accessibilityValue,
			ariaLabel,
			ariaLive,
			hide,
			labels.dismiss,
			onAccessibilityAction,
			onAccessibilityTap,
			role,
		]
	);

	const context = useMemo<ToastContextValue>(
		() => ({ status, labels, hide, message }),
		[status, labels, hide, message]
	);

	const slots = toastVariants({ status });
	const iconClassName = slots.icon();
	const iconColor = TOAST_FOREGROUND_TOKEN[status];
	const iconDefaults = useMemo(() => ({ className: iconClassName, color: iconColor }), [iconClassName, iconColor]);

	// VoiceOver's two-finger escape (the "Z" scrub) calls `onAccessibilityEscape`,
	// not the `escape` action, and climbs from the focused element to the first
	// view that answers. Here it hides the toast from the message and the controls.
	const handleAccessibilityEscape = useCallback(() => {
		hide();
		onAccessibilityEscape?.();
	}, [hide, onAccessibilityEscape]);

	// Not an accessible element: one that is hides its controls from VoiceOver and
	// TalkBack, and a button in it can be neither reached nor heard of. The message
	// is the element, `Toast.Content`, and takes this root's accessibility props.
	return (
		<ToastProvider value={context}>
			<View className={slots.root({ className })} onAccessibilityEscape={handleAccessibilityEscape} {...props}>
				<IconDefaultsProvider value={iconDefaults}>{children}</IconDefaultsProvider>
			</View>
		</ToastProvider>
	);
}

/**
 * The toast card — a glyph, a title, a description, an action and a ✕ — on a
 * `popover` surface with a hairline.
 *
 * The viewport draws one of these for every `toast()`; compose it yourself
 * only inside a custom `render`, where it keeps the house look and hides the
 * toast it is drawn in with no `onHide` of its own. `status` is Alert's
 * vocabulary and colours the glyph and the title from Alert's token, so a toast
 * and an alert saying the same thing read as one family.
 *
 * Up to three stops for a screen reader: `Toast.Content`, read as one message,
 * then the action, then the ✕. The message also has "Dismiss", and VoiceOver's
 * escape gesture hides the toast from any of them. The label, hint, role, state,
 * value, live region and actions set here go to the message, as do `aria-label` and
 * `aria-live`. `role="alert"` for a failure; a polite live region on Android. All of
 * it needs a `Toast.Content`: without one the toast has no message to carry it.
 *
 * A custom `render` toast with an action needs `duration: 0`. The viewport cannot
 * see the action, so under a screen reader it leaves after ten seconds.
 *
 * @example
 * toast.show({
 *   render: ({ hide }) => (
 *     <Toast status="success">
 *       <Toast.Indicator />
 *       <Toast.Content>
 *         <Toast.Title>Invite sent</Toast.Title>
 *         <Toast.Description>priya@example.com can join now.</Toast.Description>
 *       </Toast.Content>
 *       <Toast.Close />
 *     </Toast>
 *   ),
 * });
 */
export const Toast = Object.assign(ToastRoot, {
	/** The leading status glyph — Alert's for the same status. Children replace it. */
	Indicator: ToastIndicator,
	/** The column holding the title and the description, read as one message. */
	Content: ToastContent,
	/** What happened, in the status's colour. */
	Title: ToastTitle,
	/** A muted line under the title. */
	Description: ToastDescription,
	/** One compact text button; pressing it also hides the toast. */
	Action: ToastAction,
	/** A trailing ✕ that hides the toast. */
	Close: ToastClose,
	displayName: "DelacourUI.Toast",
});
