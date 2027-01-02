import type { ReactElement } from "react";
import { OverlayLauncher } from "@/components/native-modals/overlay-launcher";

export default function ModalRoute(): ReactElement {
	return <OverlayLauncher name="modal" />;
}
