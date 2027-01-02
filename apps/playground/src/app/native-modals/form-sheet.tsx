import type { ReactElement } from "react";
import { OverlayLauncher } from "@/components/native-modals/overlay-launcher";

export default function FormSheetRoute(): ReactElement {
	return <OverlayLauncher hasScreen={false} name="form-sheet" />;
}
