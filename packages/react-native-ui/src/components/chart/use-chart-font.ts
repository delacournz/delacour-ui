import { type ChartFont, useSystemFont } from "@delacour/react-native-charts";
import { useResolveClassNames } from "uniwind";

/**
 * The font Skia draws axis labels with.
 *
 * The family comes from `--font-sans`, which `theme.css` declares per platform
 * under `@variant ios` / `@variant android`. It is deliberately **not** aliased
 * through `@theme inline` — aliasing a font would redefine each name as itself
 * and every `font-*` utility would silently draw nothing. It is read through the
 * utility rather than `useCSSVariable`, which warns when a variable is empty.
 *
 * An unresolved family is not a failure: it is what Android has until an app
 * names one. `matchFont` then picks the platform's own default.
 *
 * No font file ships with this package or with `@delacour/react-native-charts`. That is the
 * same choice `theme.css` already made for the rest of the type: OS-bundled
 * families mean nothing has to be loaded through `expo-font` and a consuming
 * app needs no config plugin.
 */
export function useChartFont(size: number): ChartFont {
	const { fontFamily } = useResolveClassNames("font-sans");
	return useSystemFont(typeof fontFamily === "string" ? fontFamily : undefined, size);
}
