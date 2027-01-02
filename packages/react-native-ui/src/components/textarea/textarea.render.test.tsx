import { afterEach, beforeEach, describe, expect, jest, test } from "@jest/globals";
import { createRef, useState } from "react";
import { AccessibilityInfo, Platform, type TextInputInstance } from "react-native";
import { resetAnnouncer } from "../../hooks/use-announce";
import { LabelsProvider } from "../../hooks/use-labels";
import { act, fireEvent, renderWithProviders, screen } from "../../test/render";
import { Field } from "../field";
import { Input } from "../input";
import { Textarea } from "./textarea";

function ControlledTextarea({ onChangeText }: { onChangeText: (text: string) => void }) {
	const [value, setValue] = useState("");
	return (
		<Textarea
			accessibilityLabel="Notes"
			maxLength={10}
			onChangeText={(text) => {
				setValue(text);
				onChangeText(text);
			}}
			showCount
			value={value}
		/>
	);
}

describe("Textarea", () => {
	test("is a multiline text field named by its accessibilityLabel", async () => {
		await renderWithProviders(<Textarea accessibilityLabel="Notes" placeholder="Anything?" />);
		const field = screen.getByLabelText("Notes");
		expect(field).toBeOnTheScreen();
		expect(field.props.multiline).toBe(true);
		expect(screen.getByPlaceholderText("Anything?")).toBeOnTheScreen();
	});

	test("uncontrolled: defaultValue seeds it and typing reports each change", async () => {
		const onChangeText = jest.fn();
		await renderWithProviders(<Textarea accessibilityLabel="Notes" defaultValue="a" onChangeText={onChangeText} />);
		expect(screen.getByLabelText("Notes")).toHaveDisplayValue("a");

		await fireEvent.changeText(screen.getByLabelText("Notes"), "ab");
		expect(onChangeText).toHaveBeenLastCalledWith("ab");
		expect(screen.getByLabelText("Notes")).toHaveDisplayValue("ab");
	});

	test("controlled: shows the value prop, reports changes and follows a rerender", async () => {
		const onChangeText = jest.fn();
		const view = await renderWithProviders(
			<Textarea accessibilityLabel="Notes" onChangeText={onChangeText} value="one" />
		);
		expect(screen.getByLabelText("Notes")).toHaveDisplayValue("one");

		await fireEvent.changeText(screen.getByLabelText("Notes"), "two");
		expect(onChangeText).toHaveBeenCalledWith("two");

		await view.rerender(<Textarea accessibilityLabel="Notes" onChangeText={onChangeText} value="two" />);
		expect(screen.getByLabelText("Notes")).toHaveDisplayValue("two");
	});

	test("onFocus and onBlur receive the event", async () => {
		const onFocus = jest.fn();
		const onBlur = jest.fn();
		await renderWithProviders(<Textarea accessibilityLabel="Notes" onBlur={onBlur} onFocus={onFocus} />);
		await fireEvent(screen.getByLabelText("Notes"), "focus");
		expect(onFocus).toHaveBeenCalledTimes(1);
		await fireEvent(screen.getByLabelText("Notes"), "blur");
		expect(onBlur).toHaveBeenCalledTimes(1);
	});

	test("isDisabled makes it not editable and announced disabled", async () => {
		await renderWithProviders(<Textarea accessibilityLabel="Notes" isDisabled />);
		const field = screen.getByLabelText("Notes");
		expect(field).toBeDisabled();
		expect(field.props.editable).toBe(false);
	});

	test("editable={false} is read-only", async () => {
		await renderWithProviders(<Textarea accessibilityLabel="Notes" editable={false} />);
		expect(screen.getByLabelText("Notes").props.editable).toBe(false);
	});

	test("an enabled textarea is editable", async () => {
		await renderWithProviders(<Textarea accessibilityLabel="Notes" />);
		expect(screen.getByLabelText("Notes")).not.toBeDisabled();
	});

	describe("maxLength and the character count", () => {
		test("maxLength reaches the field", async () => {
			await renderWithProviders(<Textarea accessibilityLabel="Notes" maxLength={20} />);
			expect(screen.getByLabelText("Notes").props.maxLength).toBe(20);
		});

		test("no count is shown unless showCount is set", async () => {
			await renderWithProviders(<Textarea accessibilityLabel="Notes" defaultValue="abc" maxLength={10} />);
			expect(screen.queryByText("3/10")).not.toBeOnTheScreen();
		});

		test("showCount shows used of limit with a spoken label, seeded from defaultValue", async () => {
			await renderWithProviders(<Textarea accessibilityLabel="Notes" defaultValue="abc" maxLength={10} showCount />);
			expect(screen.getByText("3/10")).toBeOnTheScreen();
			expect(screen.getByLabelText("3 of 10 characters")).toBeOnTheScreen();
		});

		test("the count is not a live region", async () => {
			await renderWithProviders(<Textarea accessibilityLabel="Notes" maxLength={10} showCount />);
			expect(screen.getByLabelText("0 of 10 characters").props.accessibilityLiveRegion).toBeUndefined();
		});

		test("uncontrolled: the count follows typing", async () => {
			await renderWithProviders(<Textarea accessibilityLabel="Notes" maxLength={10} showCount />);
			expect(screen.getByText("0/10")).toBeOnTheScreen();
			await fireEvent.changeText(screen.getByLabelText("Notes"), "hello");
			expect(screen.getByText("5/10")).toBeOnTheScreen();
		});

		test("controlled: the count reads the value prop and waits for the rerender", async () => {
			const view = await renderWithProviders(
				<Textarea accessibilityLabel="Notes" maxLength={10} onChangeText={() => {}} showCount value="ab" />
			);
			expect(screen.getByText("2/10")).toBeOnTheScreen();
			await view.rerender(
				<Textarea accessibilityLabel="Notes" maxLength={10} onChangeText={() => {}} showCount value="abcd" />
			);
			expect(screen.getByText("4/10")).toBeOnTheScreen();
		});

		test("a stateful parent keeps the count and the field in step", async () => {
			const onChangeText = jest.fn();
			await renderWithProviders(<ControlledTextarea onChangeText={onChangeText} />);
			await fireEvent.changeText(screen.getByLabelText("Notes"), "hi");
			expect(onChangeText).toHaveBeenLastCalledWith("hi");
			expect(screen.getByLabelText("Notes")).toHaveDisplayValue("hi");
			expect(screen.getByText("2/10")).toBeOnTheScreen();
		});

		test("at the limit the count reads full", async () => {
			await renderWithProviders(
				<Textarea accessibilityLabel="Notes" defaultValue="0123456789" maxLength={10} showCount />
			);
			expect(screen.getByLabelText("10 of 10 characters")).toBeOnTheScreen();
		});
	});

	describe("inside a Field", () => {
		test("the Field.Label text becomes the accessible name", async () => {
			await renderWithProviders(
				<Field>
					<Field.Label>Notes</Field.Label>
					<Textarea />
				</Field>
			);
			expect(await screen.findByLabelText("Notes")).toBeOnTheScreen();
		});

		test("required, invalid, error and description reach the field", async () => {
			await renderWithProviders(
				<Field isInvalid isRequired>
					<Field.Label>Notes</Field.Label>
					<Textarea />
					<Field.Description>Keep it short.</Field.Description>
					<Field.Error>Too long</Field.Error>
				</Field>
			);
			expect(screen.getByLabelText("Notes, required")).toHaveProp(
				"accessibilityHint",
				"Invalid: Too long. Keep it short."
			);
		});

		test("an own accessibilityLabel beats the Field.Label", async () => {
			await renderWithProviders(
				<Field>
					<Field.Label>Notes</Field.Label>
					<Textarea accessibilityLabel="Extra notes" />
				</Field>
			);
			expect(await screen.findByLabelText("Extra notes")).toBeOnTheScreen();
		});

		test("a disabled Field disables it, and an own isDisabled={false} opts out", async () => {
			await renderWithProviders(
				<Field isDisabled>
					<Textarea accessibilityLabel="A" />
					<Textarea accessibilityLabel="B" isDisabled={false} />
				</Field>
			);
			expect(screen.getByLabelText("A")).toBeDisabled();
			expect(screen.getByLabelText("B")).not.toBeDisabled();
		});
	});

	describe("Input.Group", () => {
		test("renders as the group's field and still reports changes", async () => {
			const onChangeText = jest.fn();
			await renderWithProviders(
				<Input.Group>
					<Textarea accessibilityLabel="Message" onChangeText={onChangeText} />
					<Input.Group.Block position="end">
						<Input.Group.Button accessibilityLabel="Send" onPress={() => {}}>
							Send
						</Input.Group.Button>
					</Input.Group.Block>
				</Input.Group>
			);
			await fireEvent.changeText(screen.getByLabelText("Message"), "hey");
			expect(onChangeText).toHaveBeenCalledWith("hey");
			expect(screen.getByRole("button", { name: "Send" })).toBeOnTheScreen();
		});
	});
});

const originalOS = Platform.OS;
function setPlatform(os: typeof Platform.OS) {
	Object.defineProperty(Platform, "OS", { configurable: true, get: () => os });
}

describe("Textarea threshold announcements", () => {
	let iosSpy: jest.SpiedFunction<typeof AccessibilityInfo.announceForAccessibilityWithOptions>;
	let androidSpy: jest.SpiedFunction<typeof AccessibilityInfo.announceForAccessibility>;

	beforeEach(() => {
		resetAnnouncer();
		iosSpy = jest.spyOn(AccessibilityInfo, "announceForAccessibilityWithOptions").mockImplementation(() => {});
		androidSpy = jest.spyOn(AccessibilityInfo, "announceForAccessibility").mockImplementation(() => {});
		iosSpy.mockClear();
		androidSpy.mockClear();
		setPlatform("ios");
	});

	afterEach(() => {
		setPlatform(originalOS);
		jest.restoreAllMocks();
	});

	test("typing far from the limit is silent, and so is the first render", async () => {
		await renderWithProviders(
			<Textarea accessibilityLabel="Notes" defaultValue="0123456789" maxLength={100} showCount />
		);
		await fireEvent.changeText(screen.getByLabelText("Notes"), "01234567890");
		expect(iosSpy).not.toHaveBeenCalled();
	});

	test("entering the warning band speaks once, politely, and not again inside it", async () => {
		await renderWithProviders(<Textarea accessibilityLabel="Notes" maxLength={10} showCount />);
		await fireEvent.changeText(screen.getByLabelText("Notes"), "012345678");
		expect(iosSpy).toHaveBeenCalledTimes(1);
		expect(iosSpy).toHaveBeenCalledWith("1 character remaining", { queue: true });
	});

	test("the limit is assertive, and deleting back out re-arms it", async () => {
		await renderWithProviders(<Textarea accessibilityLabel="Notes" maxLength={10} showCount />);
		await fireEvent.changeText(screen.getByLabelText("Notes"), "0123456789");
		expect(iosSpy).toHaveBeenLastCalledWith("Character limit reached", { queue: false });
		await fireEvent.changeText(screen.getByLabelText("Notes"), "01234");
		const calls = iosSpy.mock.calls.length;
		await new Promise((resolve) => setTimeout(resolve, 600));
		await fireEvent.changeText(screen.getByLabelText("Notes"), "0123456789");
		expect(iosSpy.mock.calls.length).toBe(calls + 1);
	});

	test("Android speaks through the announcement route, with no live region", async () => {
		setPlatform("android");
		await renderWithProviders(<Textarea accessibilityLabel="Notes" maxLength={10} showCount testID="notes" />);
		await fireEvent.changeText(screen.getByTestId("notes"), "0123456789");
		expect(androidSpy).toHaveBeenCalledWith("Character limit reached");
		expect(screen.getByLabelText("10 of 10 characters").props.accessibilityLiveRegion).toBeUndefined();
	});

	test("announce={false} is silent and the count stays readable", async () => {
		await renderWithProviders(<Textarea accessibilityLabel="Notes" announce={false} maxLength={10} showCount />);
		await fireEvent.changeText(screen.getByLabelText("Notes"), "0123456789");
		expect(iosSpy).not.toHaveBeenCalled();
		expect(screen.getByLabelText("10 of 10 characters")).toBeOnTheScreen();
	});

	test("without showCount nothing is spoken", async () => {
		await renderWithProviders(<Textarea accessibilityLabel="Notes" maxLength={10} />);
		await fireEvent.changeText(screen.getByLabelText("Notes"), "0123456789");
		expect(iosSpy).not.toHaveBeenCalled();
	});

	describe("labels", () => {
		test("the labels prop names the count and the announcements", async () => {
			await renderWithProviders(
				<Textarea
					accessibilityLabel="Notes"
					labels={{
						count: (length, maxLength) => `${length} von ${maxLength} Zeichen`,
						limitReached: "Zeichenlimit erreicht",
						remaining: (remaining) => `Noch ${remaining} Zeichen`,
					}}
					maxLength={10}
					showCount
				/>
			);
			expect(screen.getByLabelText("0 von 10 Zeichen")).toBeOnTheScreen();
			await fireEvent.changeText(screen.getByLabelText("Notes"), "012345678");
			expect(iosSpy).toHaveBeenLastCalledWith("Noch 1 Zeichen", { queue: true });
		});

		test("a LabelsProvider supplies them, and the prop wins over it", async () => {
			await renderWithProviders(
				<LabelsProvider labels={{ textarea: { limitReached: "Limit" } }}>
					<Textarea accessibilityLabel="A" maxLength={10} showCount />
					<Textarea accessibilityLabel="B" labels={{ limitReached: "Schluss" }} maxLength={10} showCount />
				</LabelsProvider>
			);
			await fireEvent.changeText(screen.getByLabelText("A"), "0123456789");
			expect(iosSpy).toHaveBeenLastCalledWith("Limit", { queue: false });
			await fireEvent.changeText(screen.getByLabelText("B"), "0123456789");
			expect(iosSpy).toHaveBeenLastCalledWith("Schluss", { queue: false });
		});
	});
});

/**
 * React Native measures an uncontrolled multiline field by its props in some states, not by what was typed. Jest has
 * no layout, so these hold what the field is handed; the playground's `components` suite measures the height on a
 * device.
 */
describe("Textarea autoGrow without a value", () => {
	afterEach(() => setPlatform(originalOS));

	const field = () => screen.getByTestId("notes");

	test.each(["ios", "android"] as const)("%s: the typed text is handed back as defaultValue", async (os) => {
		setPlatform(os);
		await renderWithProviders(<Textarea accessibilityLabel="Notes" testID="notes" autoGrow />);
		expect(field().props.defaultValue).toBeUndefined();
		await fireEvent.changeText(field(), "one\ntwo");
		expect(field().props.defaultValue).toBe("one\ntwo");
		expect(field().props.value).toBeUndefined();
		await fireEvent.changeText(field(), "");
		expect(field().props.defaultValue).toBe("");
	});

	test("a new defaultValue replaces the typed text", async () => {
		const view = await renderWithProviders(
			<Textarea accessibilityLabel="Notes" testID="notes" autoGrow defaultValue="a" />
		);
		await fireEvent.changeText(field(), "ab");
		expect(field().props.defaultValue).toBe("ab");
		await view.rerender(<Textarea accessibilityLabel="Notes" testID="notes" autoGrow defaultValue="z" />);
		expect(field().props.defaultValue).toBe("z");
	});

	test("a defaultValue that comes back does not bring back what was typed over it", async () => {
		const at = (defaultValue: string) => (
			<Textarea
				accessibilityLabel="Notes"
				testID="notes"
				autoGrow
				defaultValue={defaultValue}
				maxLength={10}
				showCount
			/>
		);
		const view = await renderWithProviders(at("a"));
		await fireEvent.changeText(field(), "abc");
		await view.rerender(at("z"));
		await view.rerender(at("a"));
		expect(field().props.defaultValue).toBe("a");
		expect(screen.getByText("1/10")).toBeOnTheScreen();
	});

	test("clear() drops the typed text, so a later render cannot bring it back", async () => {
		const ref = createRef<TextInputInstance>();
		await renderWithProviders(
			<Textarea accessibilityLabel="Notes" testID="notes" autoGrow maxLength={10} ref={ref} showCount />
		);
		await fireEvent.changeText(field(), "one\ntwo");
		expect(screen.getByText("7/10")).toBeOnTheScreen();
		await act(async () => ref.current?.clear());
		expect(field().props.defaultValue).toBe("");
		expect(screen.getByText("0/10")).toBeOnTheScreen();
	});

	test("a controlled field and a fixed one are handed what the caller gave", async () => {
		await renderWithProviders(
			<>
				<Textarea accessibilityLabel="Controlled" autoGrow onChangeText={() => {}} value="a" />
				<Textarea accessibilityLabel="Fixed" defaultValue="a" />
			</>
		);
		await fireEvent.changeText(screen.getByLabelText("Controlled"), "ab");
		await fireEvent.changeText(screen.getByLabelText("Fixed"), "ab");
		expect(screen.getByLabelText("Controlled").props).toMatchObject({ value: "a" });
		expect(screen.getByLabelText("Controlled").props.defaultValue).toBeUndefined();
		expect(screen.getByLabelText("Fixed").props.defaultValue).toBe("a");
	});
});
