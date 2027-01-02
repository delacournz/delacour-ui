import {
	IconBulletList,
	IconLayoutAllSides,
	IconLayoutBottom,
	IconLayoutTop,
	IconLayoutTopBottom,
} from "@delacour/react-native-ui/icons/central";
import type { ReactElement } from "react";
import { FolderIndex, type FolderIndexItem } from "@/components/folder-index";

const DEMOS: readonly FolderIndexItem[] = [
	{
		description: "Navbar, scroll area and footer at 60%",
		href: "/screen/form-sheet/scroll",
		icon: IconLayoutTopBottom,
		title: "Scrolling, fixed detent",
	},
	{
		description: "A SafeAreaProvider measures the sheet, not the window",
		href: "/screen/form-sheet/scroll-insets",
		icon: IconLayoutTop,
		title: "Scrolling, with the sheet's insets",
	},
	{
		description: "The same screen, as tall as a sheet goes",
		href: "/screen/form-sheet/scroll-fitted",
		icon: IconBulletList,
		title: "Scrolling, fitted",
	},
	{
		description: "Centred content and no scroll area at 60%",
		href: "/screen/form-sheet/fixed",
		icon: IconLayoutAllSides,
		title: "Fixed content, fixed detent",
	},
	{
		description: "The sheet is as tall as its content",
		href: "/screen/form-sheet/fixed-fitted",
		icon: IconLayoutBottom,
		title: "Fixed content, fitted",
	},
];

/** A `Screen` in a native form sheet: with and without a scroll area, at fixed detents and fitted. */
export default function FormSheetGallery(): ReactElement {
	return <FolderIndex items={DEMOS} title="Form sheet" />;
}
