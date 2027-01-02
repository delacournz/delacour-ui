import { BottomSheet } from "@delacour/react-native-ui/bottom-sheet";
import { Button } from "@delacour/react-native-ui/button";
import { Dialog } from "@delacour/react-native-ui/dialog";
import { Popover } from "@delacour/react-native-ui/popover";
import { type ReactElement, useState } from "react";

export type StackedOverlaysProps = {
	/** Every `testID` starts with it. */
	name: string;
	onPress: () => void;
};

/**
 * A popover, a sheet over it, a dialog over that, and a second sheet opened from
 * the dialog once the first is gone.
 *
 * The dialog has to draw over a popover's sheet, so it is lifted out of its own
 * band, and the second sheet has to follow it there. The first sheet and the
 * dialog are siblings with their own state, so closing one leaves the other up.
 */
export function StackedOverlays({ name, onPress }: StackedOverlaysProps): ReactElement {
	const [isSheetOpen, setSheetOpen] = useState(false);
	const [isDialogOpen, setDialogOpen] = useState(false);

	return (
		<>
			<Popover>
				<Popover.Trigger asChild>
					<Button testID={`${name}-open-stack`} variant="secondary">
						Stacked overlays
					</Button>
				</Popover.Trigger>
				<Popover.Content>
					<Popover.Title>Popover</Popover.Title>
					<Button onPress={() => setSheetOpen(true)} testID={`${name}-stack-sheet`}>
						Sheet from popover
					</Button>
				</Popover.Content>
			</Popover>

			<BottomSheet isOpen={isSheetOpen} onOpenChange={setSheetOpen}>
				<BottomSheet.Portal>
					<BottomSheet.Overlay />
					<BottomSheet.Container>
						<BottomSheet.Content>
							<BottomSheet.Title>First sheet</BottomSheet.Title>
							<Button onPress={() => setDialogOpen(true)} testID={`${name}-stack-dialog`}>
								Dialog from sheet
							</Button>
						</BottomSheet.Content>
					</BottomSheet.Container>
				</BottomSheet.Portal>
			</BottomSheet>

			<Dialog isOpen={isDialogOpen} onOpenChange={setDialogOpen}>
				<Dialog.Content>
					<Dialog.Title>Dialog over both</Dialog.Title>
					<Button onPress={() => setSheetOpen(false)} testID={`${name}-stack-drop-sheet`} variant="secondary">
						Close the sheet under this
					</Button>
					<BottomSheet>
						<BottomSheet.Trigger asChild>
							<Button testID={`${name}-stack-second`}>Second sheet</Button>
						</BottomSheet.Trigger>
						<BottomSheet.Portal>
							<BottomSheet.Overlay />
							<BottomSheet.Container>
								<BottomSheet.Content>
									<BottomSheet.Title>Second sheet</BottomSheet.Title>
									<Button onPress={onPress} testID={`${name}-stack-second-action`}>
										Press in second sheet
									</Button>
									<BottomSheet.Close testID={`${name}-stack-second-close`} />
								</BottomSheet.Content>
							</BottomSheet.Container>
						</BottomSheet.Portal>
					</BottomSheet>
					<Dialog.Close asChild>
						<Button testID={`${name}-stack-dialog-close`} variant="ghost">
							Close
						</Button>
					</Dialog.Close>
				</Dialog.Content>
			</Dialog>
		</>
	);
}
StackedOverlays.displayName = "Playground.StackedOverlays";
