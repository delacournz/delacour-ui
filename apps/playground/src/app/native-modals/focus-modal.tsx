import type { ReactElement } from "react";
import { FocusLauncher } from "@/components/native-modals/focus-launcher";

export default function FocusModalRoute(): ReactElement {
	return <FocusLauncher name="focus-modal" />;
}
