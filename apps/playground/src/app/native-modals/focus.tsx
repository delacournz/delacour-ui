import { Button } from "@delacour/react-native-ui/button";
import { useRouter } from "expo-router";
import type { ReactElement } from "react";
import { FocusLauncher } from "@/components/native-modals/focus-launcher";

/** A field that takes the focus as an overlay closes, on a pushed screen and from there in a native modal. */
export default function FocusRoute(): ReactElement {
	const router = useRouter();

	return (
		<FocusLauncher name="focus-pushed">
			<Button onPress={() => router.push("/native-modals/focus-modal")} testID="present-focus-modal">
				Present a modal
			</Button>
		</FocusLauncher>
	);
}
