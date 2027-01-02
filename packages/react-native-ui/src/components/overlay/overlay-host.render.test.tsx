import { afterEach, describe, expect, jest, test } from "@jest/globals";
import type { ReactElement, ReactNode } from "react";
import { BackHandler, Modal, Text, View } from "react-native";
import { NativeModalHost } from "../../hooks/use-native-modal";
import * as nativeModal from "../../lib/native-modal";
import { act, renderWithProviders, screen } from "../../test/render";
import { BottomSheet, BottomSheetProvider } from "../bottom-sheet";
import { Dialog } from "../dialog";
import { ImageViewer } from "../image-viewer";
import { Screen } from "../screen";
import { Overlay, OverlayProvider } from "./overlay";
import { useNearestOverlayHost } from "./overlay.context";
import { WINDOW_OVERLAY_HOST } from "./overlay-host";
import type { OverlayLayer } from "./overlay-registry";
import { TELEPORT_INLINE } from "./overlay-teleport";

/** Jest's host nodes have no `tagName`, so whether a view is in a native modal is set by each test. */
const inNativeModal = jest.spyOn(nativeModal, "isInsideNativeModal").mockImplementation(() => false);

/** The test kit draws every overlay in place; this puts back what a device does, the window layer included. */
const flags = globalThis as unknown as Record<symbol, unknown>;
function useDeviceTeleport(): void {
	delete flags[TELEPORT_INLINE];
}

afterEach(() => {
	flags[TELEPORT_INLINE] = true;
	inNativeModal.mockImplementation(() => false);
});

function Providers({ children }: { children: ReactNode }): ReactElement {
	return (
		<OverlayProvider>
			<BottomSheetProvider>{children}</BottomSheetProvider>
		</OverlayProvider>
	);
}

function Panel({ name, layer = "modal", hostName }: { name: string; layer?: OverlayLayer; hostName?: string }) {
	return (
		<Overlay.Portal hostName={hostName} id={name} layer={layer}>
			<View testID={name} />
		</Overlay.Portal>
	);
}

function Sheet({ name, hostName }: { name: string; hostName?: string }): ReactElement {
	return (
		<BottomSheet defaultOpen>
			<BottomSheet.Portal hostName={hostName}>
				<BottomSheet.Container testID={name}>
					<BottomSheet.Content>
						<Text>{name}</Text>
					</BottomSheet.Content>
				</BottomSheet.Container>
			</BottomSheet.Portal>
		</BottomSheet>
	);
}

type Node = NonNullable<ReturnType<typeof screen.getByTestId>["parent"]>;

function ancestor(testID: string, matches: (node: Node) => boolean): Node {
	let node = screen.getByTestId(testID, { includeHiddenElements: true }).parent;
	while (node !== null && !matches(node)) node = node.parent;
	if (node === null) throw new Error(`nothing above ${testID} matches`);
	return node;
}

/** The teleport host the overlay holding `testID` is sent to. */
const hostOf = (testID: string): string => ancestor(testID, (node) => node.type === "Portal").props.hostName;

/** Every teleport host mounted, by name. */
const mountedHosts = (): string[] =>
	screen.container.queryAll((node) => node.type === "PortalHost").map((node) => node.props.name);

function zIndexOf(testID: string): number {
	const portal = ancestor(testID, (node) => node.type === "Portal");
	const frame = portal.children[0];
	if (frame === undefined || typeof frame === "string") throw new Error("no frame");
	return Object.assign({}, ...[frame.props.style].flat(9)).zIndex;
}

describe("where an overlay draws", () => {
	test("in the root host when nothing presents natively", async () => {
		await renderWithProviders(
			<>
				<Panel name="dialog" />
				<Sheet name="sheet" />
			</>,
			{ wrapper: Providers }
		);
		expect(hostOf("dialog")).toBe("root");
		expect(hostOf("sheet")).toBe("root");
	});

	test("in the nearest Overlay.Host, a sheet included", async () => {
		await renderWithProviders(
			<Overlay.Host name="editor">
				<Panel name="dialog" />
				<Sheet name="sheet" />
			</Overlay.Host>,
			{ wrapper: Providers }
		);
		expect(mountedHosts()).toContain("editor");
		expect(hostOf("dialog")).toBe("editor");
		expect(hostOf("sheet")).toBe("editor");
	});

	test("in its own hostName over any other", async () => {
		await renderWithProviders(
			<Overlay.Host name="editor">
				<Panel hostName="mine" name="dialog" />
				<Sheet hostName="mine" name="sheet" />
			</Overlay.Host>,
			{ wrapper: Providers }
		);
		expect(hostOf("dialog")).toBe("mine");
		expect(hostOf("sheet")).toBe("mine");
	});

	test("a BottomSheet.Host still takes the sheets written in it", async () => {
		await renderWithProviders(
			<BottomSheet.Host name="sheets">
				<Sheet name="sheet" />
			</BottomSheet.Host>,
			{ wrapper: Providers }
		);
		expect(hostOf("sheet")).toBe("sheets");
	});

	test("a dialog opened from a sheet in a BottomSheet.Host inside a native modal follows it there", async () => {
		inNativeModal.mockImplementation(() => true);
		await renderWithProviders(
			<BottomSheet.Host name="sheets">
				<BottomSheet defaultOpen>
					<BottomSheet.Portal>
						<BottomSheet.Container>
							<Panel name="dialog" />
						</BottomSheet.Container>
					</BottomSheet.Portal>
				</BottomSheet>
			</BottomSheet.Host>,
			{ wrapper: Providers }
		);
		expect(hostOf("dialog")).toBe("sheets");
	});
});

describe("the window layer", () => {
	test("takes an overlay in a native modal that has no host", async () => {
		useDeviceTeleport();
		inNativeModal.mockImplementation(() => true);
		await renderWithProviders(
			<>
				<Panel name="dialog" />
				<Sheet name="sheet" />
			</>,
			{ wrapper: Providers }
		);
		expect(mountedHosts()).toContain(WINDOW_OVERLAY_HOST);
		expect(hostOf("dialog")).toBe(WINDOW_OVERLAY_HOST);
		expect(hostOf("sheet")).toBe(WINDOW_OVERLAY_HOST);
	});

	test("takes every toast, a modal's host or not", async () => {
		useDeviceTeleport();
		inNativeModal.mockImplementation(() => true);
		await renderWithProviders(
			<Overlay.Host name="editor">
				<Panel layer="toast" name="toast" />
			</Overlay.Host>,
			{ wrapper: Providers }
		);
		expect(hostOf("toast")).toBe(WINDOW_OVERLAY_HOST);
	});

	test("holds the screen reader only while a modal overlay is in it", async () => {
		useDeviceTeleport();
		const isWindowModal = () =>
			screen.container.queryAll((node) => node.props.accessibilityContainerViewIsModal !== undefined)[0]?.props
				.accessibilityContainerViewIsModal;
		inNativeModal.mockImplementation(() => true);

		const view = await renderWithProviders(<Panel layer="toast" name="toast" />, { wrapper: Providers });
		expect(isWindowModal()).toBe(false);
		await view.rerender(<Panel name="dialog" />);
		expect(isWindowModal()).toBe(true);
	});
});

describe("an overlay written outside every native modal", () => {
	function App({ isPresented, layer }: { isPresented: boolean; layer?: OverlayLayer }): ReactElement {
		return (
			<>
				{isPresented ? <Overlay.Host name="presented" /> : null}
				<Panel layer={layer} name="floating" />
			</>
		);
	}

	test("opens in the topmost native modal's host, and falls back to the root when that goes", async () => {
		inNativeModal.mockImplementation(() => true);
		function Late({ isOpen, isPresented }: { isOpen: boolean; isPresented: boolean }): ReactElement {
			return (
				<>
					{isPresented ? <Overlay.Host name="presented" /> : null}
					{isOpen ? <Panel name="floating" /> : null}
				</>
			);
		}
		const view = await renderWithProviders(<Late isOpen={false} isPresented />, { wrapper: Providers });
		await view.rerender(<Late isOpen isPresented />);
		expect(hostOf("floating")).toBe("presented");
		await view.rerender(<Late isOpen isPresented={false} />);
		expect(hostOf("floating")).toBe("root");
	});

	test("already open, it is covered by a modal presented over it", async () => {
		inNativeModal.mockImplementation(() => true);
		const view = await renderWithProviders(<App isPresented={false} />, { wrapper: Providers });
		await view.rerender(<App isPresented />);
		expect(hostOf("floating")).toBe("root");
	});

	test("a toast with no window layer moves to the modal presented over it", async () => {
		inNativeModal.mockImplementation(() => true);
		const view = await renderWithProviders(<App isPresented={false} layer="toast" />, { wrapper: Providers });
		expect(hostOf("floating")).toBe("root");
		await view.rerender(<App isPresented layer="toast" />);
		expect(hostOf("floating")).toBe("presented");
	});

	test("a host that is not in a native modal serves only what is written in it", async () => {
		await renderWithProviders(<App isPresented />, { wrapper: Providers });
		expect(hostOf("floating")).toBe("root");
	});
});

describe("Screen in a native modal", () => {
	test("mounts one host, for the outermost screen", async () => {
		inNativeModal.mockImplementation(() => true);
		await renderWithProviders(
			<Screen>
				<Screen>
					<Panel name="dialog" />
					<Sheet name="sheet" />
				</Screen>
			</Screen>,
			{ wrapper: Providers }
		);
		expect(mountedHosts()).toHaveLength(1);
		expect(hostOf("dialog")).toBe(mountedHosts()[0]);
		expect(hostOf("sheet")).toBe(mountedHosts()[0]);
	});

	test("mounts one in a Modal written inside a pushed screen", async () => {
		function App({ isModalOpen }: { isModalOpen: boolean }): ReactElement {
			return (
				<Screen>
					<Modal visible={isModalOpen}>
						<Screen>
							<Panel name="dialog" />
						</Screen>
					</Modal>
				</Screen>
			);
		}
		const view = await renderWithProviders(<App isModalOpen={false} />, { wrapper: Providers });
		inNativeModal.mockImplementation(() => true);
		await view.rerender(<App isModalOpen />);
		expect(mountedHosts()).toHaveLength(1);
		expect(hostOf("dialog")).toBe(mountedHosts()[0]);
	});

	test("mounts none when pushed", async () => {
		await renderWithProviders(
			<Screen>
				<Panel name="dialog" />
			</Screen>,
			{ wrapper: Providers }
		);
		expect(mountedHosts()).toEqual([]);
		expect(hostOf("dialog")).toBe("root");
	});

	test("mounts none with no OverlayProvider, and still draws its content", async () => {
		inNativeModal.mockImplementation(() => true);
		await renderWithProviders(
			<Screen>
				<Text>content</Text>
			</Screen>
		);
		expect(screen.getByText("content")).toBeOnTheScreen();
		expect(mountedHosts()).toEqual([]);
	});

	test("defers to an Overlay.Host already around it", async () => {
		inNativeModal.mockImplementation(() => true);
		await renderWithProviders(
			<Overlay.Host name="mine">
				<Screen>
					<Panel name="dialog" />
				</Screen>
			</Overlay.Host>,
			{ wrapper: Providers }
		);
		expect(mountedHosts()).toEqual(["mine"]);
		expect(hostOf("dialog")).toBe("mine");
	});
});

describe("an image viewer, a native modal of its own", () => {
	const images = [{ alt: "A", id: "a", source: { uri: "https://example.com/a.png" } }];
	const viewer = (
		<ImageViewer defaultOpen images={images} renderImage={() => <Panel name="from-viewer" />}>
			<View />
		</ImageViewer>
	);

	test("hosts what is opened in it, over an Overlay.Host around it", async () => {
		useDeviceTeleport();
		await renderWithProviders(<Overlay.Host name="outer">{viewer}</Overlay.Host>, { wrapper: Providers });

		expect(hostOf("from-viewer")).not.toBe("outer");
		expect(mountedHosts()).toContain(hostOf("from-viewer"));
	});

	test("hosts what is opened in it, over the host of the modal screen it is in", async () => {
		useDeviceTeleport();
		inNativeModal.mockImplementation(() => true);
		await renderWithProviders(
			<Screen>
				<Panel name="from-screen" />
				{viewer}
			</Screen>,
			{ wrapper: Providers }
		);

		expect(hostOf("from-viewer")).not.toBe(hostOf("from-screen"));
		expect(mountedHosts()).toContain(hostOf("from-viewer"));
	});
});

test("turning a native modal's host on does not remount what it wraps", async () => {
	const mounts = jest.fn();
	function Probe(): ReactElement {
		const name = useNearestOverlayHost()?.name ?? "none";
		return <Text ref={(node) => void (node !== null && mounts())}>{name === "none" ? "no host" : "host"}</Text>;
	}
	const probe = <Probe />;
	const view = await renderWithProviders(<NativeModalHost isEnabled={false}>{probe}</NativeModalHost>, {
		wrapper: Providers,
	});
	const before = screen.getByText("no host");
	await view.rerender(<NativeModalHost isEnabled>{probe}</NativeModalHost>);
	expect(screen.getByText("host")).toBe(before);
});

describe("a sheet and an overlay", () => {
	test("a sheet opened from a dialog draws over it", async () => {
		function App({ isSheetOpen }: { isSheetOpen: boolean }): ReactElement {
			return (
				<>
					<Panel name="dialog" />
					{isSheetOpen ? <Sheet name="sheet" /> : null}
				</>
			);
		}
		const view = await renderWithProviders(<App isSheetOpen={false} />, { wrapper: Providers });
		await view.rerender(<App isSheetOpen />);
		expect(zIndexOf("sheet")).toBeGreaterThan(zIndexOf("dialog"));
	});

	test("a dialog opened from a sheet draws over it", async () => {
		function App({ isDialogOpen }: { isDialogOpen: boolean }): ReactElement {
			return (
				<>
					<Sheet name="sheet" />
					{isDialogOpen ? <Panel name="dialog" /> : null}
				</>
			);
		}
		const view = await renderWithProviders(<App isDialogOpen={false} />, { wrapper: Providers });
		await view.rerender(<App isDialogOpen />);
		expect(zIndexOf("dialog")).toBeGreaterThan(zIndexOf("sheet"));
	});

	test("a dialog opened from a sheet over a popover draws over them", async () => {
		function App({ step }: { step: number }): ReactElement {
			return (
				<>
					<Panel layer="anchored" name="popover" />
					{step > 0 ? <Sheet name="sheet" /> : null}
					{step > 1 ? <Panel name="dialog" /> : null}
					{step > 2 ? <Panel layer="anchored" name="menu" /> : null}
				</>
			);
		}
		const view = await renderWithProviders(<App step={0} />, { wrapper: Providers });
		for (const step of [1, 2, 3]) await view.rerender(<App step={step} />);
		expect(zIndexOf("sheet")).toBeGreaterThan(zIndexOf("popover"));
		expect(zIndexOf("dialog")).toBeGreaterThan(zIndexOf("sheet"));
		expect(zIndexOf("menu")).toBeGreaterThan(zIndexOf("dialog"));
	});

	test("a sheet opened from a dialog that was raised over a popover draws over that dialog and hides it", async () => {
		function App({ step }: { step: number }): ReactElement {
			return (
				<>
					<Panel layer="anchored" name="popover" />
					{step === 1 || step === 2 ? <Sheet name="first" /> : null}
					{step > 1 ? <Panel name="dialog" /> : null}
					{step > 3 ? <Sheet name="second" /> : null}
				</>
			);
		}
		const view = await renderWithProviders(<App step={0} />, { wrapper: Providers });
		for (const step of [1, 2, 3, 4]) await view.rerender(<App step={step} />);
		expect(zIndexOf("dialog")).toBeGreaterThan(zIndexOf("popover"));
		expect(zIndexOf("second")).toBeGreaterThan(zIndexOf("dialog"));
		expect(screen.queryByTestId("dialog")).toBeNull();
		expect(screen.queryByTestId("popover")).toBeNull();
		expect(screen.getByTestId("second")).toBeOnTheScreen();
	});

	test("Android back closes a sheet over a dialog first, then the dialog", async () => {
		const live: Parameters<typeof BackHandler.addEventListener>[1][] = [];
		const spy = jest.spyOn(BackHandler, "addEventListener").mockImplementation((_event, handler) => {
			live.push(handler);
			return { remove: () => void live.splice(live.indexOf(handler), 1) };
		});
		const onSheet = jest.fn();
		const onDialog = jest.fn();
		function App({ isSheetOpen }: { isSheetOpen: boolean }): ReactElement {
			return (
				<>
					<Dialog isOpen onOpenChange={onDialog}>
						<Dialog.Content>
							<Dialog.Title>Dialog</Dialog.Title>
						</Dialog.Content>
					</Dialog>
					<BottomSheet isOpen={isSheetOpen} onOpenChange={onSheet}>
						<BottomSheet.Portal>
							<BottomSheet.Container>
								<BottomSheet.Content>
									<Text>sheet</Text>
								</BottomSheet.Content>
							</BottomSheet.Container>
						</BottomSheet.Portal>
					</BottomSheet>
				</>
			);
		}
		const view = await renderWithProviders(<App isSheetOpen={false} />, { wrapper: Providers });
		await view.rerender(<App isSheetOpen />);
		expect(live).toHaveLength(1);
		await act(async () => void live.at(-1)?.({ timeStamp: 0, type: "hardwareBackPress" }));
		expect(onSheet).toHaveBeenCalledWith(false);
		expect(onDialog).not.toHaveBeenCalled();
		await view.unmount();
		spy.mockRestore();
	});

	test("a toast stays over both", async () => {
		function App({ isSheetOpen }: { isSheetOpen: boolean }): ReactElement {
			return (
				<>
					<Panel layer="toast" name="toast" />
					<Panel name="dialog" />
					{isSheetOpen ? <Sheet name="sheet" /> : null}
				</>
			);
		}
		const view = await renderWithProviders(<App isSheetOpen={false} />, { wrapper: Providers });
		await view.rerender(<App isSheetOpen />);
		expect(zIndexOf("toast")).toBeGreaterThan(zIndexOf("sheet"));
	});
});
