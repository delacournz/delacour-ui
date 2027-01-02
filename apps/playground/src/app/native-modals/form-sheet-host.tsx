import { Overlay } from "@delacour/react-native-ui/overlay";
import type { ReactElement } from "react";
import { OverlayLauncher } from "@/components/native-modals/overlay-launcher";

/** The form sheet with the documented `Overlay.Host` around it, which a bare one needs for a menu in a dialog. */
export default function FormSheetHostRoute(): ReactElement {
	return (
		<Overlay.Host>
			<OverlayLauncher hasScreen={false} name="form-sheet-host" />
		</Overlay.Host>
	);
}
