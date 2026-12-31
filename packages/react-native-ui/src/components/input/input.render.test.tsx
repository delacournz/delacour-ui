import { afterEach, beforeEach, describe, expect, jest, test } from "@jest/globals";
import { createRef, useState } from "react";
import { Platform, TextInput, type TextInputInstance } from "react-native";
import { act, fireEvent, pressGesture, renderWithProviders, screen, userEvent } from "../../test/render";
import { Field } from "../field";
import { Input } from "./input";

function ControlledInput({ onChangeText }: { onChangeText: (text: string) => void }) {
	const [value, setValue] = useState("");
	return (
		<Input
			accessibilityLabel="Email"
			onChangeText={(text) => {
				setValue(text);
				onChangeText(text);
			}}
			value={value}
		/>
	);
}

/** Holds its text in local state, so a remount shows up as an empty field. */
function StatefulInput() {
	const [value, setValue] = useState("");
	return <TextInput accessibilityLabel="Note" onChangeText={setValue} value={value} />;
}

describe("Input", () => {
	test("is a text field named by its accessibilityLabel", async () => {
		await renderWithProviders(<Input accessibilityLabel="Email" placeholder="you@example.com" />);
		expect(screen.getByLabelText("Email")).toBeOnTheScreen();
		expect(screen.getByPlaceholderText("you@example.com")).toBeOnTheScreen();
	});

	test("uncontrolled: defaultValue seeds it and typing reports each change", async () => {
		const onChangeText = jest.fn();
		await renderWithProviders(<Input accessibilityLabel="Email" defaultValue="a" onChangeText={onChangeText} />);
		const input = screen.getByLabelText("Email");
		expect(input).toHaveDisplayValue("a");

		await fireEvent.changeText(input, "ab");
		expect(onChangeText).toHaveBeenLastCalledWith("ab");
		expect(screen.getByLabelText("Email")).toHaveDisplayValue("ab");
	});

	test("userEvent.type enters text and calls onChangeText per character", async () => {
		const onChangeText = jest.fn();
		await renderWithProviders(<ControlledInput onChangeText={onChangeText} />);
		const user = userEvent.setup();
		await user.type(screen.getByLabelText("Email"), "hi");
		expect(onChangeText).toHaveBeenCalledTimes(2);
		expect(onChangeText).toHaveBeenLastCalledWith("hi");
		expect(screen.getByLabelText("Email")).toHaveDisplayValue("hi");
	});

	test("controlled: shows the value prop and follows a rerender", async () => {
		const onChangeText = jest.fn();
		const view = await renderWithProviders(
			<Input accessibilityLabel="Email" onChangeText={onChangeText} value="one" />
		);
		expect(screen.getByLabelText("Email")).toHaveDisplayValue("one");

		await fireEvent.changeText(screen.getByLabelText("Email"), "two");
		expect(onChangeText).toHaveBeenCalledWith("two");

		await view.rerender(<Input accessibilityLabel="Email" onChangeText={onChangeText} value="two" />);
		expect(screen.getByLabelText("Email")).toHaveDisplayValue("two");
	});

	test("onFocus and onBlur receive the event", async () => {
		const onFocus = jest.fn();
		const onBlur = jest.fn();
		await renderWithProviders(<Input accessibilityLabel="Email" onBlur={onBlur} onFocus={onFocus} />);
		const input = screen.getByLabelText("Email");
		await fireEvent(input, "focus");
		expect(onFocus).toHaveBeenCalledTimes(1);
		await fireEvent(input, "blur");
		expect(onBlur).toHaveBeenCalledTimes(1);
	});

	test("isDisabled makes it not editable and announced disabled", async () => {
		await renderWithProviders(<Input accessibilityLabel="Email" isDisabled />);
		const input = screen.getByLabelText("Email");
		expect(input).toBeDisabled();
		expect(input.props.editable).toBe(false);
	});

	test("editable={false} is read-only", async () => {
		await renderWithProviders(<Input accessibilityLabel="Email" editable={false} />);
		expect(screen.getByLabelText("Email").props.editable).toBe(false);
	});

	test("an enabled input is editable", async () => {
		await renderWithProviders(<Input accessibilityLabel="Email" />);
		expect(screen.getByLabelText("Email")).not.toBeDisabled();
	});

	test("secureTextEntry is passed through", async () => {
		await renderWithProviders(<Input accessibilityLabel="Password" secureTextEntry />);
		expect(screen.getByLabelText("Password").props.secureTextEntry).toBe(true);
	});

	test("multiline is passed through", async () => {
		await renderWithProviders(<Input accessibilityLabel="Notes" multiline />);
		expect(screen.getByLabelText("Notes").props.multiline).toBe(true);
	});

	describe("inside a Field", () => {
		test("the Field.Label text becomes the accessible name", async () => {
			await renderWithProviders(
				<Field>
					<Field.Label>Full name</Field.Label>
					<Input />
				</Field>
			);
			expect(await screen.findByLabelText("Full name")).toBeOnTheScreen();
		});

		test("an own accessibilityLabel beats the Field.Label", async () => {
			await renderWithProviders(
				<Field>
					<Field.Label>Full name</Field.Label>
					<Input accessibilityLabel="Legal name" />
				</Field>
			);
			expect(await screen.findByLabelText("Legal name")).toBeOnTheScreen();
		});

		test("required, invalid, error and description reach the TextInput", async () => {
			await renderWithProviders(
				<Field isInvalid isRequired>
					<Field.Label>Email</Field.Label>
					<Input />
					<Field.Description>We never share it.</Field.Description>
					<Field.Error>Enter a valid email</Field.Error>
				</Field>
			);
			const input = screen.getByLabelText("Email, required");
			expect(input).toHaveProp("accessibilityHint", "Invalid: Enter a valid email. We never share it.");
		});

		test("an Input.Group's isInvalid still reaches the hint, with one name", async () => {
			await renderWithProviders(
				<Field>
					<Field.Label>Amount</Field.Label>
					<Input.Group isInvalid>
						<Input.Group.Prefix>$</Input.Group.Prefix>
						<Input />
					</Input.Group>
					<Field.Error>Too much</Field.Error>
				</Field>
			);
			const input = screen.getByLabelText("Amount");
			expect(input).toHaveProp("accessibilityHint", "Invalid: Too much");
			expect(screen.getAllByLabelText("Amount")).toHaveLength(1);
		});

		test("an Input.Group inside an invalid Field passes the Field's invalid state and error to the hint", async () => {
			await renderWithProviders(
				<Field isInvalid>
					<Field.Label>Email</Field.Label>
					<Input.Group>
						<Input.Group.Prefix>@</Input.Group.Prefix>
						<Input defaultValue="not-an-email" />
					</Input.Group>
					<Field.Error>Enter a valid email address.</Field.Error>
				</Field>
			);
			expect(screen.getByLabelText("Email")).toHaveProp("accessibilityHint", "Invalid: Enter a valid email address.");
		});

		test("an own accessibilityLabel is kept verbatim, required or not", async () => {
			await renderWithProviders(<Input accessibilityLabel="Name" isRequired />);
			expect(screen.getByLabelText("Name")).toBeOnTheScreen();
			expect(screen.getByLabelText("Name").props.accessibilityHint).toBeUndefined();
		});

		test("a disabled Field disables the input, and an own isDisabled={false} opts out", async () => {
			await renderWithProviders(
				<Field isDisabled>
					<Input accessibilityLabel="A" />
					<Input accessibilityLabel="B" isDisabled={false} />
				</Field>
			);
			expect(screen.getByLabelText("A")).toBeDisabled();
			expect(screen.getByLabelText("B")).not.toBeDisabled();
		});
	});

	describe("Input.Group", () => {
		test("renders the field with its prefix and suffix text", async () => {
			await renderWithProviders(
				<Input.Group>
					<Input.Group.Prefix>$</Input.Group.Prefix>
					<Input accessibilityLabel="Amount" />
					<Input.Group.Suffix>NZD</Input.Group.Suffix>
				</Input.Group>
			);
			expect(screen.getByLabelText("Amount")).toBeOnTheScreen();
			expect(screen.getByText("$", { includeHiddenElements: true })).toBeOnTheScreen();
			expect(screen.getByText("NZD", { includeHiddenElements: true })).toBeOnTheScreen();
		});

		test("the box is not a focus stop: no role, no actions, only the controls inside are reachable", async () => {
			await renderWithProviders(
				<Input.Group>
					<Input accessibilityLabel="Search" />
					<Input.Group.Button accessibilityLabel="Clear" onPress={() => {}}>
						Go
					</Input.Group.Button>
				</Input.Group>
			);
			expect(screen.getAllByRole("button")).toHaveLength(1);
			const field = screen.getByLabelText("Search");
			const box = field.parent?.parent;
			expect(box).toBeTruthy();
			expect(box?.props.accessibilityRole).toBeUndefined();
			expect(box?.props.accessibilityActions ?? []).toHaveLength(0);
			expect(box?.props.accessible).not.toBe(true);
		});

		test("a press on the box's gutter still focuses the field", async () => {
			const focus = jest.spyOn(TextInput.prototype, "focus");
			await renderWithProviders(
				<Input.Group testID="box">
					<Input accessibilityLabel="Search" />
				</Input.Group>
			);
			await pressGesture("box");
			expect(focus).toHaveBeenCalled();
			focus.mockRestore();
		});

		test("a text affix is hidden from the accessibility tree", async () => {
			await renderWithProviders(
				<Input.Group>
					<Input.Group.Prefix>$</Input.Group.Prefix>
					<Input accessibilityLabel="Amount" />
				</Input.Group>
			);
			expect(screen.queryByText("$")).not.toBeOnTheScreen();
		});

		test("a decorator with a control inside stays reachable", async () => {
			await renderWithProviders(
				<Input.Group>
					<Input accessibilityLabel="Search" />
					<Input.Group.Suffix>
						<Input.Group.Button accessibilityLabel="Clear" onPress={() => {}}>
							Go
						</Input.Group.Button>
					</Input.Group.Suffix>
				</Input.Group>
			);
			expect(screen.getByRole("button", { name: "Clear" })).toBeOnTheScreen();
		});

		test("isDisabled on the group disables the field and its button", async () => {
			const onPress = jest.fn();
			await renderWithProviders(
				<Input.Group isDisabled>
					<Input accessibilityLabel="Search" />
					<Input.Group.Button accessibilityLabel="Clear" onPress={onPress}>
						Go
					</Input.Group.Button>
				</Input.Group>
			);
			expect(screen.getByLabelText("Search")).toBeDisabled();
			const button = screen.getByRole("button", { name: "Clear" });
			expect(button).toBeDisabled();
			await fireEvent(button, "accessibilityTap");
			expect(onPress).not.toHaveBeenCalled();
		});

		test("Input.Group.Button fires onPress when enabled", async () => {
			const onPress = jest.fn();
			await renderWithProviders(
				<Input.Group>
					<Input accessibilityLabel="Search" />
					<Input.Group.Button accessibilityLabel="Clear" onPress={onPress}>
						Go
					</Input.Group.Button>
				</Input.Group>
			);
			await fireEvent(screen.getByRole("button", { name: "Clear" }), "accessibilityTap");
			expect(onPress).toHaveBeenCalledTimes(1);
		});

		test("the field still reports focus and blur inside a group", async () => {
			const onFocus = jest.fn();
			const onBlur = jest.fn();
			await renderWithProviders(
				<Input.Group>
					<Input accessibilityLabel="Search" onBlur={onBlur} onFocus={onFocus} />
				</Input.Group>
			);
			await fireEvent(screen.getByLabelText("Search"), "focus");
			await fireEvent(screen.getByLabelText("Search"), "blur");
			expect(onFocus).toHaveBeenCalledTimes(1);
			expect(onBlur).toHaveBeenCalledTimes(1);
		});

		// A block stops being the outermost one when another is appended after
		// it. Its subtree must stay mounted, or its controls lose their state.
		test("a block keeps its state when it stops being the outermost", async () => {
			const view = await renderWithProviders(
				<Input.Group>
					<Input accessibilityLabel="Message" />
					<Input.Group.Block key="first" position="end">
						<StatefulInput />
					</Input.Group.Block>
				</Input.Group>
			);
			await fireEvent.changeText(screen.getByLabelText("Note"), "kept");

			await view.rerender(
				<Input.Group>
					<Input accessibilityLabel="Message" />
					<Input.Group.Block key="first" position="end">
						<StatefulInput />
					</Input.Group.Block>
					<Input.Group.Block key="second" position="end">
						<Input.Group.Suffix>Last</Input.Group.Suffix>
					</Input.Group.Block>
				</Input.Group>
			);
			expect(screen.getByLabelText("Note")).toHaveDisplayValue("kept");
		});

		describe("parts outside a group", () => {
			let original: typeof console.error;
			beforeEach(() => {
				original = console.error;
				console.error = () => {};
			});
			afterEach(() => {
				console.error = original;
			});

			test("Prefix throws", async () => {
				await expect(renderWithProviders(<Input.Group.Prefix>$</Input.Group.Prefix>)).rejects.toThrow(
					"Input.Group.Prefix must be rendered inside an <Input.Group>."
				);
			});

			test("Suffix throws", async () => {
				await expect(renderWithProviders(<Input.Group.Suffix>$</Input.Group.Suffix>)).rejects.toThrow(
					"Input.Group.Suffix must be rendered inside an <Input.Group>."
				);
			});

			test("Button throws", async () => {
				await expect(
					renderWithProviders(<Input.Group.Button accessibilityLabel="x">Go</Input.Group.Button>)
				).rejects.toThrow("Input.Group.Button must be rendered inside an <Input.Group>.");
			});
		});
	});
});

describe("Input on Android", () => {
	const originalOS = Platform.OS;
	const setPlatform = (os: typeof Platform.OS): void => {
		Object.defineProperty(Platform, "OS", { configurable: true, get: () => os });
	};
	beforeEach(() => setPlatform("android"));
	afterEach(() => setPlatform(originalOS));

	test("a label does not take the place of the text a screen reader reads", async () => {
		await renderWithProviders(<Input accessibilityLabel="Nickname" defaultValue="Robin" testID="field" />);
		expect(screen.getByTestId("field").props).toMatchObject({ accessibilityHint: "Nickname", accessibilityLabel: "" });
	});

	test("nor does the label of the Field around it", async () => {
		await renderWithProviders(
			<Field isRequired>
				<Field.Label>Email</Field.Label>
				<Input placeholder="you@example.com" testID="field" />
				<Field.Description>We never share it.</Field.Description>
			</Field>
		);
		expect(screen.getByTestId("field").props).toMatchObject({
			accessibilityHint: "Email, required. We never share it.",
			accessibilityLabel: "",
		});
	});

	test("with no placeholder, the label is the name while the field is empty and the hint is once it is not", async () => {
		const ref = createRef<TextInputInstance>();
		await renderWithProviders(<Input accessibilityLabel="Nickname" ref={ref} testID="field" />);
		const field = () => screen.getByTestId("field");
		const spoken = () => [field().props.accessibilityLabel, field().props.accessibilityHint];
		const named = ["Nickname", undefined];
		const read = ["", "Nickname"];
		expect(spoken()).toEqual(named);
		await fireEvent.changeText(field(), "Robin");
		expect(spoken()).toEqual(read);
		await fireEvent.changeText(field(), "");
		expect(spoken()).toEqual(named);
		await fireEvent.changeText(field(), "Robin");
		await act(async () => ref.current?.clear());
		expect(spoken()).toEqual(named);
	});

	test("a controlled field goes by its value", async () => {
		const at = (value: string) => <Input accessibilityLabel="Nickname" testID="field" value={value} />;
		const view = await renderWithProviders(at(""));
		expect(screen.getByTestId("field").props.accessibilityLabel).toBe("Nickname");
		await view.rerender(at("Robin"));
		expect(screen.getByTestId("field").props.accessibilityLabel).toBe("");
	});

	test("an `aria-label` is moved too, over the Field's label, and iOS keeps it", async () => {
		const labelled = (
			<Field>
				<Field.Label>Email</Field.Label>
				<Input aria-busy aria-label="Work email" defaultValue="robin@example.com" testID="field" />
			</Field>
		);
		const view = await renderWithProviders(labelled);
		const android = screen.getByTestId("field").props;
		expect(android).toMatchObject({ accessibilityHint: "Work email", accessibilityLabel: "" });
		expect(android["aria-label"]).toBeUndefined();
		expect(android["aria-busy"]).toBeUndefined();
		await view.unmount();
		setPlatform("ios");
		await renderWithProviders(labelled);
		expect(screen.getByTestId("field").props).toMatchObject({ "aria-busy": true, "aria-label": "Work email" });
	});

	test("a field with no name is left unnamed", async () => {
		await renderWithProviders(<Input testID="field" />);
		expect(screen.getByTestId("field").props.accessibilityLabel).toBeUndefined();
	});
});
