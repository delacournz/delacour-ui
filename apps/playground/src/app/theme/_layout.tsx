import { Screen } from "@delacour/react-native-ui/screen";
import { useRouter } from "expo-router";
import { TopTabs } from "expo-router/js-top-tabs";
import type { ReactElement } from "react";
import { View } from "react-native";
import { ThemeFooter } from "@/components/theme/theme-footer";
import { renderThemeTabBar, ThemeTabBarProvider } from "@/components/theme/theme-tab-bar";
import { ThemeToggle } from "@/components/theme-toggle";

/**
 * `/theme`, as two tabs that can be swiped between.
 *
 * **`expo-router/js-top-tabs`, not `@react-navigation/material-top-tabs`.**
 * SDK 56 vendored the navigator into expo-router and pre-wrapped it in
 * `withLayoutContext`, so the two files beside this one become the two tabs and
 * each keeps a real URL. Installing the React Navigation package instead does
 * not merely duplicate it — expo-router refuses to bundle while
 * `@react-navigation/*` resolves.
 *
 * Choosing a look and seeing it applied are two halves of one job that do not
 * fit on one screen — the axes alone fill a viewport and a half, so the preview
 * was always below the fold and never beside the control that changed it. Two
 * tabs put them a swipe apart instead of a scroll.
 *
 * A bottom-only `Screen.ScrollShadow` sits over both tabs — a sibling of the
 * navigator, because the two tabs are one scrolling surface as far as the reader
 * is concerned and a fade that changed with the page would draw attention to the
 * seam. It anchors itself at the footer's top edge and paints solid beneath the
 * overlay footer, so rows dissolve above `Generate CSS` and never run crisp
 * behind it or the home indicator. The top fade belongs to the tab bar and is
 * drawn there, because a sibling of the navigator paints over the bar.
 *
 * `backBehavior="none"` is what makes the back button leave. `router.back()`
 * dispatches `GO_BACK` from the *focused* navigator, which is this one, and a
 * `TabRouter` defaults to `firstRoute` — so from the Preview tab it consumed the
 * action and returned to Design, and the screen could only be left from one of
 * its two tabs. `none` leaves the tab history a single entry, the router returns
 * null, and the action bubbles to the stack that pushed `/theme`. Android's
 * hardware back travels the same path, so it is fixed by the same prop.
 *
 * `ThemeFooter` is a later sibling than the fade on purpose. Paint order is
 * source order, and an `overlay` footer draws no background of its own — so the
 * scroll shadow IS the footer's backing, content dissolving into `background`
 * with the button sitting on the dissolve. Put the footer first and rows would
 * run crisp behind it.
 *
 * One footer here rather than one per tab, because `Screen.Footer` measures its
 * height into the screen context and both tabs' scroll areas read it: the room
 * is reserved in both from a single measurement, where two footers would be two
 * writers on one value racing across a swipe.
 *
 * The navbar is the only chrome that takes space here. The tab bar floats over
 * the pager and measures itself, and each tab opens with a `ThemeTabBarSpacer`
 * that gives the room back — so a page scrolls under the bar rather than
 * beginning below it. `ThemeTabBarProvider` is what carries that height between
 * two things the navigator renders as siblings.
 */
export default function ThemeLayout(): ReactElement {
	const router = useRouter();

	return (
		<Screen>
			<Screen.Navbar actions={<ThemeToggle />} placement="static">
				<Screen.Navbar.BackButton onPress={() => router.back()}>
					<View className="min-w-0 flex-1">
						<Screen.Navbar.Title>Theme</Screen.Navbar.Title>
						<Screen.Navbar.Subtitle>8 axes</Screen.Navbar.Subtitle>
					</View>
				</Screen.Navbar.BackButton>
			</Screen.Navbar>

			<ThemeTabBarProvider>
				<TopTabs backBehavior="none" tabBar={renderThemeTabBar}>
					<TopTabs.Screen name="index" options={{ title: "Design" }} />
					<TopTabs.Screen name="preview" options={{ title: "Preview" }} />
				</TopTabs>
				<Screen.ScrollShadow edges="bottom" />
			</ThemeTabBarProvider>

			<ThemeFooter />
		</Screen>
	);
}
