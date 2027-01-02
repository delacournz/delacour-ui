import { BottomSheet } from "@delacour/react-native-ui/bottom-sheet";
import { Button, type ButtonProps } from "@delacour/react-native-ui/button";
import { Dialog } from "@delacour/react-native-ui/dialog";
import { Popover } from "@delacour/react-native-ui/popover";
import { Pressable } from "@delacour/react-native-ui/pressable";
import { Screen } from "@delacour/react-native-ui/screen";
import { Text } from "@delacour/react-native-ui/text";
import { useLocalSearchParams } from "expo-router";
import { type ReactElement, useState } from "react";
import { View } from "react-native";
import { isScrimCase, SCRIM_FIXTURE, type ScrimCase } from "@/lib/scrim-fixture";

/** Spreads its props, because a trigger's `asChild` donates the press through them. */
function OpenButton(props: Omit<ButtonProps, "children">): ReactElement {
	return (
		<Button {...props} testID={SCRIM_FIXTURE.open} variant="outline">
			<Button.Label>Open</Button.Label>
		</Button>
	);
}

type SheetCaseProps = { isInert?: boolean; isThrough?: boolean; opacity?: number };

function SheetCase({ isInert = false, isThrough = false, opacity }: SheetCaseProps): ReactElement {
	const [focuses, setFocuses] = useState(0);
	return (
		<BottomSheet>
			<BottomSheet.Trigger asChild>
				<OpenButton />
			</BottomSheet.Trigger>
			<BottomSheet.Portal>
				<BottomSheet.Overlay
					className="bg-transparent"
					enableTouchThrough={isThrough}
					opacity={opacity}
					pressBehavior={isInert ? "none" : "close"}
				/>
				<BottomSheet.Container>
					<BottomSheet.Content>
						<BottomSheet.Title>Sheet</BottomSheet.Title>
						<BottomSheet.Close testID={SCRIM_FIXTURE.close} />
						<BottomSheet.TextInput
							accessibilityLabel="Field"
							onFocus={() => setFocuses((count) => count + 1)}
							testID={SCRIM_FIXTURE.field}
						/>
						<Text accessibilityLabel={`focused ${focuses}`} accessible testID={SCRIM_FIXTURE.focused}>
							{`focused ${focuses}`}
						</Text>
					</BottomSheet.Content>
				</BottomSheet.Container>
			</BottomSheet.Portal>
		</BottomSheet>
	);
}

function DialogCase(): ReactElement {
	return (
		<Dialog>
			<Dialog.Trigger asChild>
				<OpenButton />
			</Dialog.Trigger>
			<Dialog.Content scrimClassName="bg-transparent">
				<Dialog.Title>Dialog</Dialog.Title>
				<Dialog.Close testID={SCRIM_FIXTURE.close} />
			</Dialog.Content>
		</Dialog>
	);
}

function PopoverCase(): ReactElement {
	return (
		<Popover>
			<Popover.Trigger asChild>
				<OpenButton />
			</Popover.Trigger>
			<Popover.Content placement="bottom">
				<Popover.Title>Popover</Popover.Title>
				<Popover.Close testID={SCRIM_FIXTURE.close} />
			</Popover.Content>
		</Popover>
	);
}

const CASES: Record<ScrimCase, () => ReactElement> = {
	dialog: DialogCase,
	popover: PopoverCase,
	sheet: () => <SheetCase />,
	"sheet-faded": () => <SheetCase isInert opacity={0} />,
	"sheet-inert": () => <SheetCase isInert />,
	"sheet-through": () => <SheetCase isThrough />,
};

/**
 * The `components` suite's scrim fixture: a row that counts its presses, under one colourless scrim per `?case=`.
 *
 * The row is this library's `Pressable`, so its press runs through Gesture Handler. That is the point: on Android
 * Gesture Handler looks for its views under a touch by itself, and does not see a view with no background.
 *
 * Reached by deep link only; nothing in the gallery links here.
 */
export default function ScrimFixture(): ReactElement {
	const { case: name } = useLocalSearchParams<{ case?: string }>();
	const [presses, setPresses] = useState(0);
	const Case = isScrimCase(name) ? CASES[name] : null;

	return (
		<Screen>
			<View className="flex-1 gap-6 px-screen-gutter pt-24">
				<Pressable
					accessibilityLabel={`pressed ${presses}`}
					className="h-16 justify-center rounded-lg border border-border px-4"
					onPress={() => setPresses((count) => count + 1)}
					testID={SCRIM_FIXTURE.row}
				>
					<Text>{`pressed ${presses}`}</Text>
				</Pressable>
				{Case ? <Case /> : <Text>{`No scrim case named ${name ?? "nothing"}`}</Text>}
			</View>
		</Screen>
	);
}
