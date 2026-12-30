import { type ReactElement, type ReactNode, useCallback, useContext, useEffect, useId, useMemo, useRef } from "react";
import { StyleSheet, View, type ViewInstance, type ViewProps } from "react-native";
import { PortalHost } from "react-native-teleport";
import { type NativeModalHostProps, useNativeModalProbe } from "../../hooks/use-native-modal";
import { OverlayHostContext, type OverlayHostContextValue, useOptionalOverlay } from "./overlay.context";
import { modalHostNames } from "./overlay-registry";

/** Over anything the screen under it stacks with a `zIndex` of its own. */
const HOST_Z_INDEX = 1000;

type HostNode = { current: ViewInstance | null };

/** What a host puts in the context: its name, and a way to ask where it is. */
function useHostValue(name: string, node: HostNode): OverlayHostContextValue {
	return useMemo(
		() => ({
			name,
			measure: (callback) => {
				node.current?.measureInWindow((x, y, width, height) => callback({ height, width, x, y }));
			},
		}),
		[name, node]
	);
}

type HostLayerProps = {
	name: string;
	node: HostNode;
	style?: ViewProps["style"];
};

/** The view the overlays land in, registered while it is inside a native modal. */
function HostLayer({ name, node, style }: HostLayerProps): ReactElement {
	const overlay = useOptionalOverlay();
	const { ref: probe, isInNativeModal } = useNativeModalProbe();
	const ref = useCallback(
		(next: ViewInstance | null) => {
			node.current = next;
			probe(next);
		},
		[node, probe]
	);

	const registerHost = overlay?.registerHost;
	useEffect(() => {
		if (!isInNativeModal || registerHost === undefined) return;
		return registerHost(name);
	}, [isInNativeModal, registerHost, name]);

	const isHeld = overlay !== null && (overlay.heldHosts.includes(name) || modalHostNames(overlay.state).includes(name));

	return (
		<View accessibilityViewIsModal={isHeld} pointerEvents="box-none" ref={ref} style={[styles.host, style]}>
			<PortalHost name={name} style={StyleSheet.absoluteFill} />
		</View>
	);
}
HostLayer.displayName = "DelacourUI.Overlay.HostLayer";

export type OverlayHostProps = {
	/** What a portal's `hostName` can name. Unique across the mounted hosts. Default: generated. */
	name?: string;
	/** On the view the overlays draw in. An absolute fill by default. */
	style?: ViewProps["style"];
	/** The content the host serves. An overlay written inside it draws in this host. */
	children?: ReactNode;
};

/**
 * A place for overlays to draw, other than the app's root: over `children`, in
 * the nearest positioned ancestor.
 *
 * **`Screen` mounts one for you** when its route is a native modal, so most apps
 * never write this. It is for a native modal with no `Screen` in it — React
 * Native's `Modal` above all, which is a window of its own on Android too, where
 * there is no window layer to fall back to.
 *
 * Every overlay written inside draws here, this library's `BottomSheet`
 * included; one written outside every native modal draws here as well while this
 * is the topmost. A toast does only where there is no window layer.
 *
 * While a dialog, drawer or modal sheet is open in it, the host holds the screen
 * reader, so the screen under it cannot be reached.
 *
 * @example
 * <Modal visible={isOpen}>
 *   <View style={{ flex: 1 }}>
 *     <Overlay.Host>
 *       <Editor />
 *     </Overlay.Host>
 *   </View>
 * </Modal>
 */
export function OverlayHost({ name, style, children }: OverlayHostProps): ReactElement {
	const ownName = useId();
	const hostName = name ?? ownName;
	const node = useRef<ViewInstance | null>(null);
	const value = useHostValue(hostName, node);

	return (
		<OverlayHostContext.Provider value={value}>
			{children}
			<HostLayer name={hostName} node={node} style={style} />
		</OverlayHostContext.Provider>
	);
}
OverlayHost.displayName = "DelacourUI.Overlay.Host";

/**
 * `OverlayHost` for `Screen` and `ImageViewer`, which are handed it through
 * `NativeModalHostContext`. One already inside a host adds none, unless it
 * `startsModal`: `ImageViewer` is a native modal of its own, over that host.
 *
 * The context provider is mounted either way, so finding out that a screen is a
 * native modal does not remount the screen.
 */
export function OverlayNativeModalHost({
	isEnabled,
	startsModal = false,
	children,
}: NativeModalHostProps): ReactElement {
	const name = useId();
	const node = useRef<ViewInstance | null>(null);
	const value = useHostValue(name, node);
	const outer = useContext(OverlayHostContext);
	const isMounted = isEnabled && (startsModal || outer === null);

	return (
		<>
			<OverlayHostContext.Provider value={isMounted ? value : outer}>{children}</OverlayHostContext.Provider>
			{isMounted ? <HostLayer name={name} node={node} /> : null}
		</>
	);
}
OverlayNativeModalHost.displayName = "DelacourUI.Overlay.NativeModalHost";

const styles = StyleSheet.create({
	host: { ...StyleSheet.absoluteFill, zIndex: HOST_Z_INDEX },
});
