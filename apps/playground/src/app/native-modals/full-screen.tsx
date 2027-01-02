import type { ReactElement } from "react";
import { OverlayLauncher } from "@/components/native-modals/overlay-launcher";

export default function FullScreenRoute(): ReactElement {
	return <OverlayLauncher name="full-screen" />;
}
