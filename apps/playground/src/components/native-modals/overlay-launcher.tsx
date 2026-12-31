import { BottomSheet } from "@delacour/react-native-ui/bottom-sheet";
import { Button } from "@delacour/react-native-ui/button";
import { Dialog } from "@delacour/react-native-ui/dialog";
import { ImageViewer } from "@delacour/react-native-ui/image-viewer";
import { Menu } from "@delacour/react-native-ui/menu";
import { Overlay } from "@delacour/react-native-ui/overlay";
import { Popover } from "@delacour/react-native-ui/popover";
import { Screen } from "@delacour/react-native-ui/screen";
import { Select } from "@delacour/react-native-ui/select";
import { Text } from "@delacour/react-native-ui/text";
import { toast } from "@delacour/react-native-ui/toast";
import { useRouter } from "expo-router";
import { type ReactElement, type ReactNode, useState } from "react";
import { Modal, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { StackedOverlays } from "./stacked-overlays";

const IMAGES = [{ alt: "The app icon", id: "icon", source: require("../../../assets/icon.png") }];

/** Long enough to outlive the modal it was raised in while a spec takes its screenshots. */
const TOAST_DURATION_MS = 12_000;

export type OverlayLauncherProps = {
	/** The presentation this screen is under, and the title it shows. */
	name: string;
	/**
	 * Draw inside a `Screen`. False is the bare content of a form sheet, which an
	 * iOS navigator sizes to what it holds. Default true.
	 */
	hasScreen?: boolean;
	children?: ReactNode;
};

/**
 * One of each overlay, all with no host and no `hostName` — what an app writes
 * when it does not know how its route is presented. React Native's `Modal` is the
 * exception: it is a separate Android window, which neither the app's gesture
 * root nor its root host reaches, so it holds one of each.
 *
 * Back is first, where a toast at the foot of the screen cannot cover it.
 *
 * Every `testID` starts with `name`, since the screen that presented this one is
 * still mounted under it. Every pressable reports into `<name>-last`, so a check can tell an overlay
 * that is on screen from one that also takes touches.
 */
export function OverlayLauncher({ name, hasScreen = true, children }: OverlayLauncherProps): ReactElement {
	const router = useRouter();
	const [last, setLast] = useState("none");
	const [fruit, setFruit] = useState<string | null>(null);
	const [isModalOpen, setModalOpen] = useState(false);
	const [isViewerOpen, setViewerOpen] = useState(false);

	const showToast = () =>
		toast.show({
			action: { label: "Undo", onPress: () => setLast("toast-action") },
			duration: TOAST_DURATION_MS,
			title: "Archived",
		});
	const openViewer = () => {
		setViewerOpen(true);
		showToast();
	};

	const content = (
		<>
			<Text.Title testID={`${name}-title`}>{name}</Text.Title>
			<Text testID={`${name}-last`}>{last}</Text>
			<Button onPress={() => router.back()} testID={`${name}-back`} variant="ghost">
				Back
			</Button>
			{children}

			<BottomSheet>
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
							<Button onPress={() => setLast("sheet")} testID={`${name}-sheet-action`}>
								Press in sheet
							</Button>
							<Button onPress={showToast} testID={`${name}-sheet-toast`} variant="secondary">
								Toast from sheet
							</Button>
							<BottomSheet.Close testID={`${name}-sheet-close`} />
						</BottomSheet.Content>
					</BottomSheet.Container>
				</BottomSheet.Portal>
			</BottomSheet>

			<Dialog>
				<Dialog.Trigger asChild>
					<Button testID={`${name}-open-dialog`} variant="secondary">
						Dialog
					</Button>
				</Dialog.Trigger>
				<Dialog.Content>
					<Dialog.Title testID={`${name}-dialog-title`}>Dialog</Dialog.Title>
					<Button onPress={() => setLast("dialog")} testID={`${name}-dialog-action`}>
						Press in dialog
					</Button>
					<Menu>
						<Menu.Trigger asChild>
							<Button testID={`${name}-dialog-menu`} variant="secondary">
								Menu from dialog
							</Button>
						</Menu.Trigger>
						<Menu.Content>
							<Menu.Item onSelect={() => setLast("dialog-menu")} testID={`${name}-dialog-menu-item`}>
								Rename
							</Menu.Item>
						</Menu.Content>
					</Menu>
					<BottomSheet>
						<BottomSheet.Trigger asChild>
							<Button testID={`${name}-dialog-sheet`} variant="secondary">
								Sheet from dialog
							</Button>
						</BottomSheet.Trigger>
						<BottomSheet.Portal>
							<BottomSheet.Overlay />
							<BottomSheet.Container testID={`${name}-dialog-sheet-panel`}>
								<BottomSheet.Content>
									<BottomSheet.Title>Sheet over dialog</BottomSheet.Title>
									<Button onPress={() => setLast("dialog-sheet")} testID={`${name}-dialog-sheet-action`}>
										Press in sheet
									</Button>
									<BottomSheet.Close testID={`${name}-dialog-sheet-close`} />
								</BottomSheet.Content>
							</BottomSheet.Container>
						</BottomSheet.Portal>
					</BottomSheet>
					<Dialog.Close asChild>
						<Button testID={`${name}-dialog-close`} variant="ghost">
							Close
						</Button>
					</Dialog.Close>
				</Dialog.Content>
			</Dialog>

			<Popover>
				<Popover.Trigger asChild>
					<Button testID={`${name}-open-popover`} variant="secondary">
						Popover
					</Button>
				</Popover.Trigger>
				<Popover.Content>
					<Popover.Title>Popover</Popover.Title>
					<Button onPress={() => setLast("popover")} testID={`${name}-popover-action`}>
						Press in popover
					</Button>
				</Popover.Content>
			</Popover>

			<StackedOverlays name={name} onPress={() => setLast("stack")} />

			<Select
				onValueChange={setFruit}
				placeholder="Choose a fruit"
				testID={`${name}-open-select`}
				title="Fruit"
				value={fruit}
			>
				<Select.Item label="Apple" value="apple" />
				<Select.Item label="Feijoa" value="feijoa" />
			</Select>
			<Text testID={`${name}-fruit`}>{fruit ?? "none"}</Text>

			<Button onPress={showToast} testID={`${name}-open-toast`} variant="secondary">
				Toast
			</Button>

			<Button onPress={() => setModalOpen(true)} testID={`${name}-open-rn-modal`} variant="secondary">
				React Native Modal
			</Button>
			<Modal animationType="slide" onRequestClose={() => setModalOpen(false)} visible={isModalOpen}>
				<GestureHandlerRootView style={{ flex: 1 }}>
					<Overlay.Host>
						<View className="flex-1 justify-center gap-3 bg-background px-screen-gutter">
							<Text testID={`${name}-rn-modal-last`}>{last}</Text>
							<Button onPress={showToast} testID={`${name}-rn-modal-toast`}>
								Toast from the Modal
							</Button>
							<Button onPress={() => setModalOpen(false)} testID={`${name}-rn-modal-close`} variant="ghost">
								Close
							</Button>
						</View>
					</Overlay.Host>
				</GestureHandlerRootView>
			</Modal>

			<Button onPress={openViewer} testID={`${name}-open-viewer`} variant="secondary">
				Image viewer and a toast
			</Button>
			<ImageViewer images={IMAGES} onOpenChange={setViewerOpen} open={isViewerOpen} />
		</>
	);

	if (!hasScreen) return <View className="gap-3 bg-background px-screen-gutter py-6">{content}</View>;

	return (
		<Screen>
			<Screen.ScrollArea contentContainerClassName="gap-3">{content}</Screen.ScrollArea>
		</Screen>
	);
}
OverlayLauncher.displayName = "Playground.OverlayLauncher";
