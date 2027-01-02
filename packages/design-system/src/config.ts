import type { BaseColorName } from "./base-colors";
import { BASE_COLORS } from "./base-colors";
import type { RadiusName } from "./radii";
import type { StyleName } from "./styles";
import { ACCENT_THEMES, type ThemeName } from "./themes";

/** The Theme and Chart Color axes both range over the accents plus the base colour. */
export type PaletteName = ThemeName | BaseColorName;

/**
 * The body font that names no face at all: each platform's own sans.
 *
 * A sentinel rather than a `FONTS` entry because there is no file to load and
 * nothing for Google Fonts to serve — `resolveFonts` returns no family for it,
 * the web emitter writes no `--font-sans`, and the converter fills in `System`
 * on iOS and no family at all on Android. It is the default because it is what a
 * fresh `delacour init` ships: a preset naming Geist reads as Geist only in an
 * app that has loaded Geist, and silently as the system font everywhere else.
 */
export const SYSTEM_FONT = "system";

export type DesignSystemConfig = {
	style: StyleName;
	baseColor: BaseColorName;
	theme: PaletteName;
	chartColor: PaletteName;
	/** A font id from `fonts.ts`, or `system` for the platform's own sans. */
	font: string;
	/** A font id, or `inherit` to follow the body font. */
	fontHeading: string;
	radius: RadiusName;
};

/**
 * What the app looks like before anyone touches a control.
 *
 * Vega is the library's own geometry and neutral is its own palette, so the
 * default config resolves to exactly what `react-native-ui` ships. That is what makes
 * "reset" meaningful and what lets `/preview` pin a known look for the capture
 * pipeline.
 */
export const DEFAULT_CONFIG: DesignSystemConfig = {
	style: "vega",
	baseColor: "neutral",
	theme: "neutral",
	chartColor: "neutral",
	font: SYSTEM_FONT,
	fontHeading: "inherit",
	radius: "default",
};

/**
 * The palette options offered for a given base colour.
 *
 * shadcn hides the other six base colours from the Theme list, because a base
 * colour used as an accent would repaint the whole page from a control that is
 * supposed to move only the primary. The selected base stays, as the way to say
 * "no accent".
 */
export function palettesForBaseColor(baseColor: BaseColorName): readonly { name: PaletteName; title: string }[] {
	const base = BASE_COLORS.find((candidate) => candidate.name === baseColor);
	const self = base ? [{ name: base.name as PaletteName, title: base.title }] : [];

	return [...self, ...ACCENT_THEMES.map((theme) => ({ name: theme.name as PaletteName, title: theme.title }))];
}

/**
 * A stored config, made safe to apply.
 *
 * Persisted state outlives the build that wrote it: a renamed style or a
 * dropped font would otherwise be read back and spread over the palette as
 * `undefined`. Every axis falls back to its default independently, so one stale
 * value cannot cost the user the rest of their configuration.
 */
export function normalizeConfig(stored: Partial<DesignSystemConfig> | null): DesignSystemConfig {
	const config = { ...DEFAULT_CONFIG, ...(stored ?? {}) };
	const palettes = palettesForBaseColor(config.baseColor).map((palette) => palette.name);

	return {
		...config,
		theme: palettes.includes(config.theme) ? config.theme : config.baseColor,
		chartColor: palettes.includes(config.chartColor) ? config.chartColor : config.baseColor,
	};
}

/**
 * One axis changed, with everything around it re-validated.
 *
 * A customizer moves one control at a time, and one of those controls invalidates
 * another: `palettesForBaseColor` hides the other six base colours from the Theme
 * and Chart Color lists, so moving Base Color from `stone` to `zinc` leaves
 * `theme: "stone"` naming a palette that axis no longer offers. Unnormalised it
 * survives in state, disappears from the strip, and re-enters the config through
 * whatever the codec makes of it.
 *
 * It is a function rather than a spread at each call site because both apps make
 * this move — `apps/playground`'s `setAxis` and `apps/web`'s option links — and
 * the rule is exactly the kind that gets written once and forgotten in the second
 * copy.
 */
export function withAxis<Key extends keyof DesignSystemConfig>(
	config: DesignSystemConfig,
	key: Key,
	value: DesignSystemConfig[Key]
): DesignSystemConfig {
	return normalizeConfig({ ...config, [key]: value });
}
