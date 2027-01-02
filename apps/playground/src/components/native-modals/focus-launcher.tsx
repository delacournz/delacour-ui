import { BottomSheet } from "@delacour/react-native-ui/bottom-sheet";
import { Button } from "@delacour/react-native-ui/button";
import { Dialog } from "@delacour/react-native-ui/dialog";
import { Drawer } from "@delacour/react-native-ui/drawer";
import { Input } from "@delacour/react-native-ui/input";
import { Popover } from "@delacour/react-native-ui/popover";
import { Screen } from "@delacour/react-native-ui/screen";
import { Select } from "@delacour/react-native-ui/select";
import { Text } from "@delacour/react-native-ui/text";
import { Tour } from "@delacour/react-native-ui/tour";
import { type ReactElement, type ReactNode, useRef, useState } from "react";
import type { TextInputInstance } from "react-native";

const UNTOUCHED = { blurs: 0, focuses: 0 };

export type FocusLauncherProps = {
	/** Starts every `testID`, since the screen that presented this one is still mounted under it. */
	name: string;
	children?: ReactNode;
};

/**
 * A text field that takes the focus as each overlay closes, as a form does when
 * a choice moves on to the next field.
 *
 * `onOpenChange` runs before the close renders, so the field already has the
 * focus when the page behind the overlay is handed back to screen readers.
 * `<name>-log` counts what the field heard: anything after its one focus means
 * the page moved under it.
 */
export function FocusLauncher({ name, children }: FocusLauncherProps): ReactElement {
	const field = useRef<TextInputInstance>(null);
	const [heard, setHeard] = useState(UNTOUCHED);
	const [fruit, setFruit] = useState<string | null>(null);
	const [isTourOpen, setTourOpen] = useState(false);

	const focusOnClose = (isOpen: boolean) => {
		if (!isOpen) field.current?.focus();
	};
	const changeTour = (isOpen: boolean) => {
		focusOnClose(isOpen);
		setTourOpen(isOpen);
	};
	const reset = () => {
		field.current?.blur();
		setHeard(UNTOUCHED);
	};

	return (
		<Tour isOpen={isTourOpen} onOpenChange={changeTour} testID={`${name}-tour`}>
			<Screen>
				<Screen.ScrollArea contentContainerClassName="gap-3" keyboardShouldPersistTaps="handled">
					<Text.Title testID={`${name}-title`}>{name}</Text.Title>
					<Text testID={`${name}-log`}>{`focused ${heard.focuses}, blurred ${heard.blurs}`}</Text>
					<Input
						onBlur={() => setHeard((current) => ({ ...current, blurs: current.blurs + 1 }))}
						onFocus={() => setHeard((current) => ({ ...current, focuses: current.focuses + 1 }))}
						placeholder="Takes the focus"
						ref={field}
						testID={`${name}-field`}
					/>
					<Button onPress={reset} testID={`${name}-reset`} variant="ghost">
						Reset
					</Button>
					{children}

					<BottomSheet onOpenChange={focusOnClose}>
						<BottomSheet.Trigger asChild>
							<Button testID={`${name}-open-sheet`} variant="secondary">
								Sheet
							</Button>
						</BottomSheet.Trigger>
						<BottomSheet.Portal>
							<BottomSheet.Overlay />
							<BottomSheet.Container testID={`${name}-sheet-panel`}>
								<BottomSheet.Content>
									<BottomSheet.Title>Sheet</BottomSheet.Title>
									<Text testID={`${name}-sheet-text`}>Closes and hands the focus to the field</Text>
									<BottomSheet.Close testID={`${name}-sheet-close`} />
								</BottomSheet.Content>
							</BottomSheet.Container>
						</BottomSheet.Portal>
					</BottomSheet>

					<Select
						onOpenChange={focusOnClose}
						onValueChange={setFruit}
						placeholder="Choose a fruit"
						testID={`${name}-open-select`}
						title="Fruit"
						value={fruit}
					>
						<Select.Item label="Apple" value="apple" />
						<Select.Item label="Feijoa" value="feijoa" />
					</Select>

					<Dialog onOpenChange={focusOnClose}>
						<Dialog.Trigger asChild>
							<Button testID={`${name}-open-dialog`} variant="secondary">
								Dialog
							</Button>
						</Dialog.Trigger>
						<Dialog.Content>
							<Dialog.Title>Dialog</Dialog.Title>
							<Dialog.Close asChild>
								<Button testID={`${name}-dialog-close`}>Done</Button>
							</Dialog.Close>
						</Dialog.Content>
					</Dialog>

					<Drawer onOpenChange={focusOnClose}>
						<Drawer.Trigger asChild>
							<Button testID={`${name}-open-drawer`} variant="secondary">
								Drawer
							</Button>
						</Drawer.Trigger>
						<Drawer.Content side="start" testID={`${name}-drawer-panel`}>
							<Drawer.Title>Drawer</Drawer.Title>
							<Drawer.Close asChild>
								<Button testID={`${name}-drawer-close`}>Done</Button>
							</Drawer.Close>
						</Drawer.Content>
					</Drawer>

					<Popover onOpenChange={focusOnClose}>
						<Popover.Trigger asChild>
							<Button testID={`${name}-open-popover`} variant="secondary">
								Popover
							</Button>
						</Popover.Trigger>
						<Popover.Content>
							<Popover.Title>Popover</Popover.Title>
							<Popover.Close asChild>
								<Button testID={`${name}-popover-close`}>Done</Button>
							</Popover.Close>
						</Popover.Content>
					</Popover>

					<Tour.Step description="Closes and hands the focus to the field" order={1} title="Tour">
						<Button onPress={() => setTourOpen(true)} testID={`${name}-open-tour`} variant="secondary">
							Tour
						</Button>
					</Tour.Step>
				</Screen.ScrollArea>
			</Screen>
		</Tour>
	);
}
FocusLauncher.displayName = "Playground.FocusLauncher";
