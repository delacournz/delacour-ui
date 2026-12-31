import { Icon } from "@delacour/react-native-ui/icon";
import { IconFaceId } from "@delacour/react-native-ui/icons/central";
import { NumberPad, useNumberPad } from "@delacour/react-native-ui/number-pad";
import { Text } from "@delacour/react-native-ui/text";
import { type ReactElement, useState } from "react";
import { View } from "react-native";
import type { DemoMeta } from "@/demos/types";

export const meta: DemoMeta = {
	title: "PIN entry",
	caption:
		"`isMasked` keeps the digits out of what is drawn and what is spoken: a screen reader hears “2 of 4 digits entered”. The dots are a part of the app’s own, reading the pad through `useNumberPad`. The PIN here is 1234.",
	align: "center",
	capture: { flow: true },
};

const LENGTH = 4;
const EXAMPLE_PIN = "1234";

type Status = "idle" | "wrong" | "unlocked";

const MESSAGES: Record<Status, string> = {
	idle: "Enter your PIN",
	unlocked: "Unlocked",
	wrong: "Wrong PIN, try again",
};

function PinDots(): ReactElement {
	const { value } = useNumberPad();
	return (
		<View accessibilityElementsHidden className="flex-row gap-4 py-3" importantForAccessibility="no-hide-descendants">
			{Array.from({ length: LENGTH }, (_, index) => (
				<View
					className={index < value.length ? "size-3 rounded-full bg-foreground" : "size-3 rounded-full bg-border"}
					// biome-ignore lint/suspicious/noArrayIndexKey: the dots are places, not items
					key={index}
				/>
			))}
		</View>
	);
}

export function Demo(): ReactElement {
	const [pin, setPin] = useState("");
	const [status, setStatus] = useState<Status>("idle");

	const enter = (next: string) => {
		const isComplete = next.length === LENGTH;
		setPin(isComplete ? "" : next);
		setStatus(isComplete ? (next === EXAMPLE_PIN ? "unlocked" : "wrong") : "idle");
	};

	return (
		<View className="items-center">
			<Text testID="pin-status">{MESSAGES[status]}</Text>
			<NumberPad isMasked maxLength={LENGTH} onValueChange={enter} testID="pin" value={pin}>
				<PinDots />
				<NumberPad.Row>
					<NumberPad.Key value="1" />
					<NumberPad.Key value="2" />
					<NumberPad.Key value="3" />
				</NumberPad.Row>
				<NumberPad.Row>
					<NumberPad.Key value="4" />
					<NumberPad.Key value="5" />
					<NumberPad.Key value="6" />
				</NumberPad.Row>
				<NumberPad.Row>
					<NumberPad.Key value="7" />
					<NumberPad.Key value="8" />
					<NumberPad.Key value="9" />
				</NumberPad.Row>
				<NumberPad.Row>
					<NumberPad.Action
						accessibilityLabel="Unlock with your face"
						onPress={() => setStatus("unlocked")}
						testID="pin-face"
						variant="ghost"
					>
						<Icon icon={IconFaceId} />
					</NumberPad.Action>
					<NumberPad.Key value="0" />
					<NumberPad.Backspace />
				</NumberPad.Row>
			</NumberPad>
		</View>
	);
}
