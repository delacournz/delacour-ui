import { type AccessibilityActionEvent, type AccessibilityActionInfo, Platform, type ViewProps } from "react-native";
import { resolvePressableActivation } from "./pressable.variants";

type AccessibilityActions = ReadonlyArray<AccessibilityActionInfo>;

type WireActivationInput = {
	/** The control's other actions, without `activate`. A stable array keeps the prop stable. */
	actions?: AccessibilityActions;
	/**
	 * Completes TalkBack's "Double-tap to …". Without it an `image` or `button`
	 * says "Double-tap to activate", so name it where the double-tap is swallowed.
	 * An `adjustable` says how to adjust instead, and needs none.
	 */
	activateLabel?: string;
	/** `false` when the control takes no touch, so there is no double-tap to answer. Default `true`. */
	isWired?: boolean;
	/** What a double-tap does. Omit it to swallow the double-tap: a control that only slides or draws. */
	onActivate?: () => void;
	/** Every action but the double-tap. */
	onAction?: (event: AccessibilityActionEvent) => void;
};

type ActivationProps = Pick<ViewProps, "accessibilityActions" | "onAccessibilityAction" | "onAccessibilityTap">;

/**
 * The props that carry a screen reader's double-tap to a control with a gesture
 * of its own — one held, slid, drawn on or pressed through a detector rather
 * than built on `Pressable`, which wires itself.
 *
 * Unanswered, a double-tap is never simply lost. iOS synthesises a touch at the
 * centre of the element when nothing sets `onAccessibilityTap`, and Android
 * injects one when `activate` is not listed, so a star rating jumped to its
 * middle star and a canvas gained a dot. So a control that has nothing to do on
 * a double-tap still answers it, with no `onActivate`.
 *
 * `resolvePressableActivation` decides the route for the platform; this binds
 * it. `activate` never reaches `onAction` unless the caller's own `actions` list
 * it, so a handler that reads "not increment" as a step down cannot take it.
 */
export function wireActivation({
	actions,
	activateLabel,
	isWired = true,
	onAction,
	onActivate,
}: WireActivationInput): ActivationProps {
	const activation = resolvePressableActivation({
		accessibilityActions: actions,
		hasAccessibilityTap: false,
		hasPress: isWired,
		platform: Platform.OS,
	});
	const isOwned = actions?.some((action) => action.name === "activate") === true;

	return {
		accessibilityActions: activation.routesActivate ? withActivate(actions, activateLabel) : actions,
		onAccessibilityAction: (event) => {
			if (event.nativeEvent.actionName !== "activate" || isOwned) onAction?.(event);
			else if (activation.routesActivate) onActivate?.();
		},
		onAccessibilityTap: activation.wiresAccessibilityTap ? () => onActivate?.() : undefined,
	};
}

/** `actions` with `activate` after them: one array per input, so the prop does not change on every commit. */
function withActivate(actions: AccessibilityActions = NO_ACTIONS, label?: string): AccessibilityActions {
	const known = listed.get(actions);
	if (known && known.label === label) return known.next;
	const next = [...actions, label === undefined ? { name: "activate" } : { label, name: "activate" }];
	listed.set(actions, { label, next });
	return next;
}

const NO_ACTIONS: AccessibilityActions = [];
const listed = new WeakMap<AccessibilityActions, { label?: string; next: AccessibilityActions }>();
