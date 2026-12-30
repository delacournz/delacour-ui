import { Button } from "@delacour/react-native-ui/button";
import { useRouter } from "expo-router";
import type { ReactElement } from "react";
import { OverlayLauncher } from "@/components/native-modals/overlay-launcher";

/** The pushed screen: the control case, and the way to each native presentation. */
export default function NativeModals(): ReactElement {
	const router = useRouter();

	return (
		<OverlayLauncher name="pushed">
			<Button onPress={() => router.push("/native-modals/modal")} testID="present-modal">
				Present a modal
			</Button>
			<Button onPress={() => router.push("/native-modals/full-screen")} testID="present-full-screen">
				Present a full-screen modal
			</Button>
			<Button onPress={() => router.push("/native-modals/form-sheet")} testID="present-form-sheet">
				Present a form sheet
			</Button>
			<Button onPress={() => router.push("/native-modals/form-sheet-host")} testID="present-form-sheet-host">
				Present a form sheet with a host
			</Button>
		</OverlayLauncher>
	);
}
