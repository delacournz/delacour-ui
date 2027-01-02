import { type ReactElement, useEffect } from "react";
import { useLabels } from "../../hooks/use-labels";
import { useMinimumHitSlop } from "../../hooks/use-minimum-hit-target";
import { useNavigationBack } from "../../hooks/use-navigation-back";
import { IconChevronLeft, IconCrossSmall } from "../../icons/central";
import { Icon, IconDefaultsProvider } from "../icon";
import { Pressable, type PressableProps } from "../pressable";
import { useScreenContext } from "./screen.context";
import { resolveBackButtonHitTarget, screenVariants } from "./screen.variants";
import { warnBackButtonUnwired } from "./screen.warn";

/** Which affordance the control reads as: going back, or closing a modal. */
export const SCREEN_BACK_BUTTON_GLYPHS = ["chevron", "close"] as const;

export type ScreenBackButtonGlyph = (typeof SCREEN_BACK_BUTTON_GLYPHS)[number];

export type ScreenNavbarBackButtonProps = Omit<PressableProps, "onPress"> & {
	/** `chevron` for a push, `close` for a modal. */
	glyph?: ScreenBackButtonGlyph;
	/**
	 * What going back does. Defaults to the app's own back: `DelacourProvider`'s
	 * `onBack`, or the nearest `NavigationBackProvider`'s.
	 */
	onPress?: () => void;
	/**
	 * Runs before going back. Returning `false` cancels the navigation, for an
	 * unsaved-changes prompt.
	 */
	onBeforeBack?: () => boolean;
};

const GLYPH: Record<ScreenBackButtonGlyph, typeof IconChevronLeft> = {
	chevron: IconChevronLeft,
	close: IconCrossSmall,
};

/**
 * The navbar's leading control. Its name is `accessibilityLabel`, else `labels.back` from the
 * enclosing screen.
 *
 * Calls no router itself. `react-native-ui` has no navigation dependency and
 * should not gain one for a chevron, so the app hands its own back over once —
 * `<DelacourProvider onBack={() => router.back()}>` — and a screen that goes
 * somewhere else passes `onPress`. With neither, the press does nothing and
 * development warns.
 *
 * Children render beside the glyph, so a title can share the control's tap
 * target — which is what makes the whole "‹ Settings" row pressable rather than
 * just the chevron.
 *
 * @example
 * <Screen.Navbar.BackButton>
 *   <Screen.Navbar.Title>Settings</Screen.Navbar.Title>
 * </Screen.Navbar.BackButton>
 */
export function ScreenNavbarBackButton({
	glyph = "chevron",
	onPress,
	onBeforeBack,
	className,
	children,
	accessibilityLabel,
	hitSlop,
	...props
}: ScreenNavbarBackButtonProps): ReactElement {
	const standalone = useLabels("screen");
	const labels = useScreenContext()?.labels ?? standalone;
	const slop = useMinimumHitSlop(resolveBackButtonHitTarget());
	const appBack = useNavigationBack();
	const goBack = onPress ?? appBack;
	const isUnwired = goBack === undefined;

	useEffect(() => {
		if (isUnwired) warnBackButtonUnwired();
	}, [isUnwired]);

	function handlePress(): void {
		if (onBeforeBack && !onBeforeBack()) return;
		goBack?.();
	}

	return (
		<Pressable
			accessibilityLabel={accessibilityLabel ?? labels.back}
			accessibilityRole="button"
			className={screenVariants().backButton({ className })}
			feedback="fade"
			hitSlop={hitSlop ?? slop}
			onPress={handlePress}
			{...props}
		>
			<IconDefaultsProvider value={{ className: "size-icon-lg", color: "foreground" }}>
				<Icon icon={GLYPH[glyph]} />
				{children}
			</IconDefaultsProvider>
		</Pressable>
	);
}
ScreenNavbarBackButton.displayName = "DelacourUI.Screen.Navbar.BackButton";
