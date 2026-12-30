import { afterEach, beforeEach, describe, expect, jest, test } from "@jest/globals";
import { AccessibilityInfo, Platform, Text, View } from "react-native";
import { ANNOUNCE_INTERVAL_MS } from "../lib/announce";
import { act, renderWithProviders, screen } from "../test/render";
import { announce, resetAnnouncer, type UseAnnouncementOptions, useAnnouncement } from "./use-announce";

/** `keyName` is the announcer's `key`, which React would otherwise take as its own. */
type ProbeProps = Omit<UseAnnouncementOptions, "key"> & { keyName?: string; message: string | null };

function Probe({ keyName, message, ...options }: ProbeProps) {
	const live = useAnnouncement(message, { ...options, key: keyName });
	return (
		<Text testID="probe" {...live}>
			{message}
		</Text>
	);
}

const originalOS = Platform.OS;
function setPlatform(os: typeof Platform.OS) {
	Object.defineProperty(Platform, "OS", { configurable: true, get: () => os });
}

let announceSpy: jest.SpiedFunction<typeof AccessibilityInfo.announceForAccessibility>;
let announceWithOptionsSpy: jest.SpiedFunction<typeof AccessibilityInfo.announceForAccessibilityWithOptions>;

beforeEach(() => {
	resetAnnouncer();
	announceSpy = jest.spyOn(AccessibilityInfo, "announceForAccessibility").mockImplementation(() => {});
	announceWithOptionsSpy = jest
		.spyOn(AccessibilityInfo, "announceForAccessibilityWithOptions")
		.mockImplementation(() => {});
	announceSpy.mockClear();
	announceWithOptionsSpy.mockClear();
});

afterEach(() => {
	setPlatform(originalOS);
	jest.restoreAllMocks();
});

describe("useAnnouncement on iOS", () => {
	beforeEach(() => setPlatform("ios"));

	test("announces a change, not the first message, and sets no live region", async () => {
		const view = await renderWithProviders(<Probe message="Idle" />);
		expect(announceWithOptionsSpy).not.toHaveBeenCalled();
		expect(screen.getByTestId("probe").props.accessibilityLiveRegion).toBe("none");
		await view.rerender(<Probe message="Saved" />);
		expect(announceWithOptionsSpy).toHaveBeenCalledWith("Saved", { queue: true });
	});

	test("onMount speaks the first message, assertive cutting in", async () => {
		await renderWithProviders(<Probe message="Payment failed" onMount politeness="assertive" />);
		expect(announceWithOptionsSpy).toHaveBeenCalledWith("Payment failed", { queue: false });
	});

	test("the opt-out is silent", async () => {
		const view = await renderWithProviders(<Probe enabled={false} message="a" />);
		await view.rerender(<Probe enabled={false} message="b" />);
		expect(announceWithOptionsSpy).not.toHaveBeenCalled();
	});
});

describe("useAnnouncement with a message still waiting for its window", () => {
	beforeEach(() => {
		setPlatform("ios");
		jest.useFakeTimers();
	});
	afterEach(() => {
		jest.useRealTimers();
	});

	const spoken = () => announceWithOptionsSpy.mock.calls.map(([message]) => message);
	const passWindow = () =>
		act(async () => {
			jest.advanceTimersByTime(2 * ANNOUNCE_INTERVAL_MS);
		});

	/** Speaks "Saving", then leaves "Saved" queued behind it. */
	async function queueSaved() {
		const view = await renderWithProviders(<Probe message="Saving" onMount />);
		await view.rerender(<Probe message="Saved" onMount />);
		expect(spoken()).toEqual(["Saving"]);
		return view;
	}

	test("speaks it once the window passes", async () => {
		await queueSaved();
		await passWindow();
		expect(spoken()).toEqual(["Saving", "Saved"]);
	});

	test.each([
		["null", null],
		["blank", "  "],
	])("drops it when the message is cleared to %s", async (_name, message) => {
		const view = await queueSaved();
		await view.rerender(<Probe message={message} onMount />);
		await passWindow();
		expect(spoken()).toEqual(["Saving"]);
	});

	test("drops it when enabled turns false", async () => {
		const view = await queueSaved();
		await view.rerender(<Probe enabled={false} message="Saved" onMount />);
		await passWindow();
		expect(spoken()).toEqual(["Saving"]);
	});

	test("drops it on unmount", async () => {
		const view = await queueSaved();
		await view.unmount();
		await passWindow();
		expect(spoken()).toEqual(["Saving"]);
	});

	test.each([
		["cleared", <Probe key="first" keyName="shared" message={null} onMount />],
		["disabled", <Probe enabled={false} key="first" keyName="shared" message="Saving" onMount />],
		["unmounted", null],
	])("a sibling on a shared key that is %s leaves another's message queued", async (_name, silenced) => {
		const first = <Probe key="first" keyName="shared" message="Saving" onMount />;
		const second = <Probe key="second" keyName="shared" message="Uploaded" onMount />;
		const view = await renderWithProviders(<View>{[first]}</View>);
		await view.rerender(<View>{[first, second]}</View>);
		expect(spoken()).toEqual(["Saving"]);
		await view.rerender(<View>{[silenced, second]}</View>);
		await passWindow();
		expect(spoken()).toEqual(["Saving", "Uploaded"]);
	});

	test("a silent sibling mounting and unmounting on a shared key leaves it queued", async () => {
		const speaker = (message: string) => <Probe key="speaker" keyName="shared" message={message} onMount />;
		const silent = <Probe key="silent" keyName="shared" message={null} />;
		const view = await renderWithProviders(<View>{[speaker("Saving")]}</View>);
		await view.rerender(<View>{[speaker("Saved")]}</View>);
		await view.rerender(<View>{[speaker("Saved"), silent]}</View>);
		await view.rerender(<View>{[speaker("Saved")]}</View>);
		expect(spoken()).toEqual(["Saving"]);
		await passWindow();
		expect(spoken()).toEqual(["Saving", "Saved"]);
	});
});

describe("useAnnouncement on Android", () => {
	beforeEach(() => setPlatform("android"));

	test("the default live region speaks, and the hook never announces as well", async () => {
		const view = await renderWithProviders(<Probe message="1" politeness="assertive" />);
		expect(screen.getByTestId("probe").props.accessibilityLiveRegion).toBe("assertive");
		await view.rerender(<Probe message="2" politeness="assertive" />);
		expect(announceSpy).not.toHaveBeenCalled();
	});

	test("the announcement channel drops the live region and announces instead", async () => {
		const view = await renderWithProviders(<Probe channel="announcement" message="1" />);
		expect(screen.getByTestId("probe").props.accessibilityLiveRegion).toBe("none");
		await view.rerender(<Probe channel="announcement" message="2" />);
		expect(announceSpy).toHaveBeenCalledWith("2");
	});
});

describe("announce", () => {
	test("coalesces a repeat and respects the opt-out", () => {
		setPlatform("android");
		expect(announce("Sent")).toBe("spoken");
		expect(announce("Sent")).toBe("dropped");
		expect(announce("Other", { enabled: false })).toBe("dropped");
		expect(announceSpy).toHaveBeenCalledTimes(1);
	});
});
