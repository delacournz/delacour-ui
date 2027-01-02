import { type ReactElement, type Ref, useMemo } from "react";
import { View, type ViewInstance, type ViewProps } from "react-native";
import { NativeModalHost, useNativeModalProbe } from "../../hooks/use-native-modal";
import { composeRefs } from "../../lib/compose-refs";
import type { ScreenLabels } from "../../lib/labels";
import { ScreenProvider, useScreenContext } from "./screen.context";
import { screenVariants } from "./screen.variants";
import { ScreenScrollSourceBridge } from "./screen-scroll-source";
import { useScreenLabels } from "./use-screen-labels";

export type ScreenRootProps = ViewProps & {
	/**
	 * Paint the screen's layout layers in debug colours — the footer's bands, a
	 * scrollable's spacers, a chat list's composer clearance.
	 *
	 * Opt-in per screen and not gated behind `__DEV__`, so a layout can still be
	 * inspected on a release build where a reserve only goes wrong.
	 */
	debug?: boolean;
	className?: string;
	/** The root view. */
	ref?: Ref<ViewInstance>;
	/**
	 * The spoken strings, laid over `DelacourProvider`'s `labels`, which sit over English.
	 * `Screen.Navbar.BackButton`'s `accessibilityLabel` prop still wins. A nested screen with no
	 * `labels` of its own keeps the outer screen's; one with its own overrides them for its subtree.
	 */
	labels?: Partial<ScreenLabels>;
};

/**
 * The root box of a screen, and the provider its parts measure themselves into.
 *
 * **In a native modal it is also where overlays draw.** A route presented as
 * `modal`, `fullScreenModal` or `formSheet` covers the app's root host on iOS, so
 * the outermost screen in one mounts an `Overlay.Host` and every dialog, sheet,
 * select and popover in it draws there. Nothing is mounted in a pushed screen.
 *
 * Lives in its own module rather than in `screen.tsx` because `Screen.Loading`
 * and `Screen.Error` are whole screens — they render this — and importing
 * `./screen` from either would close a cycle through the `Object.assign` that
 * names them. See AGENTS.md rule 3.
 */
export function ScreenRoot({
	debug = false,
	className,
	labels: labelsProp,
	children,
	ref,
	...props
}: ScreenRootProps): ReactElement {
	// A nested screen keeps reporting to the outer one rather than starting a
	// second, unread set of measurements.
	const parentContext = useScreenContext();
	const labels = useScreenLabels(labelsProp);
	const { ref: probeRef, isInNativeModal } = useNativeModalProbe();
	const rootRef = useMemo(() => composeRefs<ViewInstance>(probeRef, ref), [probeRef, ref]);

	// **The root is `collapsable={false}`, and an empty view comes first in it, for a form sheet on iOS.**
	// react-native-screens sizes the scroll view it finds in a sheet itself. It looks among the sheet's own
	// views and then down the chain of first children, and takes a view ahead of the scroll view for a header.
	// Without the first, React Native lifts the screen's parts out beside its background, the background passes
	// for a header as tall as the sheet, and the scroll area is given no height. Without the second, the scroll
	// area is stretched over the whole sheet, under a static navbar.
	//
	// The bridge republishes the scroll values as a `ScrollSource`, which is what
	// lets the scroll family work inside a screen with no wiring.
	return (
		<ScreenProvider debug={debug} labels={labels} parentContext={parentContext}>
			<ScreenScrollSourceBridge>
				<View className={screenVariants().root({ className })} {...props} collapsable={false} ref={rootRef}>
					<View className="absolute" collapsable={false} />
					<NativeModalHost isEnabled={isInNativeModal}>{children}</NativeModalHost>
				</View>
			</ScreenScrollSourceBridge>
		</ScreenProvider>
	);
}
