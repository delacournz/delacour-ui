import { fontByName } from "@delacour/design-system/fonts";
import { ListGroup } from "@delacour/react-native-ui/list-group";
import { Screen } from "@delacour/react-native-ui/screen";
import { Text } from "@delacour/react-native-ui/text";
import { useIsFocused } from "expo-router";
import { type ReactElement, type ReactNode, useState } from "react";
import type { AxisSheetControlProps } from "@/components/theme/axis-sheet";
import { BaseColorStrip } from "@/components/theme/base-color-strip";
import { ChartColorStrip } from "@/components/theme/chart-color-strip";
import { FontBottomSheet } from "@/components/theme/font.bottom-sheet";
import { HeadingBottomSheet } from "@/components/theme/heading.bottom-sheet";
import { IconLibraryBottomSheet } from "@/components/theme/icon-library.bottom-sheet";
import { PresetStrip } from "@/components/theme/preset-strip";
import { FontPreview } from "@/components/theme/previews";
import { RadiusStrip } from "@/components/theme/radius-strip";
import { StyleStrip } from "@/components/theme/style-strip";
import { ThemeStrip } from "@/components/theme/theme-strip";
import { ThemeTabBarSpacer } from "@/components/theme/theme-tab-bar";
import { useAxisPreview } from "@/components/theme/use-axis-preview";
import { LIST_GAP } from "@/tokens";

/**
 * The axes that still open a sheet.
 *
 * The other five are strips above — they are the axes whose options are
 * compared against each other, where a sheet hides the thing being restyled
 * behind its own scrim. These three are read by name, so a list is right.
 * `iconLibrary` has a sheet and writes nothing.
 */
type AxisKey = "font" | "fontHeading" | "iconLibrary";

/**
 * The first tab: every axis, and the sheets three of them still open.
 *
 * Modelled on <https://ui.shadcn.com/create>: eight orthogonal axes the user
 * combines themselves, persisted across restarts. It exists because a component
 * library is judged on whether it holds up under someone else's brand, and
 * until there was a second palette in this app nothing here proved the tokens
 * were doing the work.
 *
 * **The presets come first**, because they are the coarsest control here: every
 * strip below changes one axis, the preset strip replaces all seven. It is also
 * the reset — the house and the library default are the two places a reset can
 * land, and a tile that shows which one is applied says more than a ghost
 * button at the foot of the scroll ever did.
 *
 * **Five axes are strips, three are sheets**, and the split is which question
 * the axis asks: a style, a ramp or a palette is judged against its neighbours,
 * where a sheet would hide the thing being restyled behind its own scrim; a
 * typeface or a library is read by name, where a list is right.
 *
 * The three sheets are plain siblings rather than panes of one sheet. That is
 * what the route bought: while the axis list lived *inside* a sheet, a second
 * one could not open over it — two scrims and two gesture handlers over the
 * same content, with the inner one's dismissal racing the outer's.
 *
 * **Which sheet is open is one nullable key, not three booleans**, so "only one
 * at a time" is structural rather than something three handlers have to agree
 * about — and it is what makes the never-nest-two-sheets rule impossible to
 * break here. **All three stay mounted**, with `isOpen` deciding which
 * presents: rendering only the open one would unmount the sheet the instant
 * the key goes `null`, and it would vanish rather than slide down. It is
 * affordable because a closed sheet's portal renders nothing.
 *
 * The tab bar, the navbar and the `Screen` around them live in `_layout.tsx`,
 * because they are chrome both tabs share and neither should move when a page
 * slides under them. This owns one scroll area and the sheets it opens. The
 * area is active only while this tab is focused, so the Preview page beside
 * it never overwrites the sizes the shared footer fade reads.
 */
export default function ThemeDesignTab(): ReactElement {
	const [open, setOpen] = useState<AxisKey | null>(null);
	const isFocused = useIsFocused();

	const sheet = (key: AxisKey): AxisSheetControlProps => ({
		isOpen: open === key,
		onOpenChange: (next: boolean) => setOpen(next ? key : null),
	});

	return (
		<>
			<Screen.ScrollArea contentContainerClassName={LIST_GAP} isActive={isFocused}>
				<ThemeTabBarSpacer />
				<Text.Paragraph color="muted">
					Every axis repaints the same tokens, so nothing below is restyled by hand.
				</Text.Paragraph>

				<PresetStrip />
				<StyleStrip />
				<RadiusStrip />
				<BaseColorStrip />
				<ThemeStrip />
				<ChartColorStrip />
				<AxisRows onOpen={setOpen} />
			</Screen.ScrollArea>

			<HeadingBottomSheet {...sheet("fontHeading")} />
			<FontBottomSheet {...sheet("font")} />
			<IconLibraryBottomSheet {...sheet("iconLibrary")} />
		</>
	);
}

/** One row: the axis's name, its current value, and what that value looks like. */
function AxisRow({
	axis,
	label,
	value,
	preview,
	onOpen,
}: {
	axis: AxisKey;
	label: string;
	value: string;
	preview?: ReactNode;
	onOpen: (axis: AxisKey) => void;
}): ReactElement {
	return (
		<ListGroup.Item haptic="selection" onPress={() => onOpen(axis)} testID={`theme-axis-${axis}`}>
			<ListGroup.ItemContent>
				<ListGroup.ItemDescription>{label}</ListGroup.ItemDescription>
				<ListGroup.ItemTitle>{value}</ListGroup.ItemTitle>
			</ListGroup.ItemContent>
			{preview ? <ListGroup.ItemSuffix>{preview}</ListGroup.ItemSuffix> : null}
		</ListGroup.Item>
	);
}
AxisRow.displayName = "Playground.Theme.AxisRow";

/**
 * The eight axes, each showing what it is set to.
 *
 * Grouped the way shadcn groups them — palette, type, then the two that are
 * neither — rather than in one flat list, because eight rows with no seam reads
 * as a settings screen instead of a set of related decisions.
 *
 * Split out of the screen so both stay under Biome's cognitive-complexity cap;
 * the old single-component customizer scored 34 against a limit of 15.
 */
function AxisRows({ onOpen }: { onOpen: (axis: AxisKey) => void }): ReactElement {
	const { config } = useAxisPreview();

	// `system` has no `FONTS` entry, so no title comes back for it and the row
	// has to name it itself — the raw id would read as a bug.
	const bodyFont = fontByName(config.font);
	const bodyTitle = bodyFont?.title ?? "System";
	const headingFont = config.fontHeading === "inherit" ? bodyFont : fontByName(config.fontHeading);

	return (
		<>
			<ListGroup>
				<AxisRow
					axis="fontHeading"
					label="Heading"
					onOpen={onOpen}
					preview={<FontPreview family={headingFont?.family} />}
					value={headingFont?.title ?? bodyTitle}
				/>
				<AxisRow
					axis="font"
					label="Font"
					onOpen={onOpen}
					preview={<FontPreview family={bodyFont?.family} />}
					value={bodyTitle}
				/>
			</ListGroup>

			<ListGroup>
				<AxisRow axis="iconLibrary" label="Icon Library" onOpen={onOpen} value="Central" />
			</ListGroup>
		</>
	);
}
AxisRows.displayName = "Playground.Theme.AxisRows";
