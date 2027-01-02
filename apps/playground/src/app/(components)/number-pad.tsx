import type { ReactElement } from "react";
import { DemoGallery } from "@/components/demo-gallery";
import { numberPadDemos } from "@/demos/number-pad";

export default function NumberPadGallery(): ReactElement {
	return <DemoGallery demos={numberPadDemos} title="NumberPad" />;
}
