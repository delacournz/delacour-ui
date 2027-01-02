import { beforeEach, describe, expect, jest, test } from "@jest/globals";
import { type ReactElement, useState } from "react";
import { AccessibilityInfo, Platform, Text, TextInput } from "react-native";
import { State } from "react-native-gesture-handler";
import { fireGestureHandler, getByGestureTestId } from "react-native-gesture-handler/jest-utils";
import { resetAnnouncer } from "../../hooks/use-announce";
import { LabelsProvider } from "../../hooks/use-labels";
import { act, fireEvent, pressGesture, renderWithProviders, screen } from "../../test/render";
import { NumberPad, type NumberPadProps } from "./number-pad";
import { useNumberPad } from "./number-pad.context";

const HIDDEN = { includeHiddenElements: true };

function action(label: string, actionName: string) {
	return fireEvent(screen.getByRole("button", { name: label }), "accessibilityAction", { nativeEvent: { actionName } });
}

/** Moves one gesture through the given states, as a finger does. */
async function touch(id: string, ...states: State[]): Promise<void> {
	await act(async () => {
		fireGestureHandler(
			getByGestureTestId(id),
			states.map((state) => ({ state }))
		);
	});
}

function type(text: string) {
	return fireEvent.changeText(screen.getByTestId("pad-hardware", HIDDEN), text);
}

function Readout(): ReactElement {
	const { value } = useNumberPad();
	return <Text testID="readout">{value}</Text>;
}

/** The pad under test, with its value drawn beside it. */
function Pad(props: NumberPadProps): ReactElement {
	return (
		<NumberPad testID="pad" {...props}>
			{props.children ?? <NumberPad.Keys />}
			<Readout />
		</NumberPad>
	);
}

const readout = () => screen.getByTestId("readout");

const speak = jest.spyOn(AccessibilityInfo, "announceForAccessibilityWithOptions").mockImplementation(() => {});

beforeEach(() => {
	resetAnnouncer();
	speak.mockClear();
});

describe("NumberPad", () => {
	describe("anatomy", () => {
		test("numeric is ten digits and a Delete", async () => {
			await renderWithProviders(<NumberPad />);
			const names = screen.getAllByRole("button").map((button) => button.props.accessibilityLabel as string);
			expect(names).toEqual(["1", "2", "3", "4", "5", "6", "7", "8", "9", "0", "Delete"]);
		});

		test("phone names each key by its digit and letters", async () => {
			await renderWithProviders(<NumberPad layout="phone" />);
			const names = screen.getAllByRole("button").map((button) => button.props.accessibilityLabel as string);
			expect(names).toEqual([
				"1",
				"2, A B C",
				"3, D E F",
				"4, G H I",
				"5, J K L",
				"6, M N O",
				"7, P Q R S",
				"8, T U V",
				"9, W X Y Z",
				"star",
				"0, plus",
				"hash",
			]);
		});

		test("a key wrapped in a caller's own component still types", async () => {
			const Wrapped = () => <NumberPad.Key testID="wrapped" value="." />;
			await renderWithProviders(
				<Pad>
					<NumberPad.Row>
						<Wrapped />
					</NumberPad.Row>
				</Pad>
			);
			await pressGesture("wrapped");
			expect(readout()).toHaveTextContent(".");
		});

		test("a row is left to right whatever the app's direction", async () => {
			await renderWithProviders(
				<NumberPad>
					<NumberPad.Row testID="row" />
				</NumberPad>
			);
			expect(screen.getByTestId("row")).toHaveStyle({ direction: "ltr" });
		});

		test.each([
			["NumberPad.Key", <NumberPad.Key key="part" value="1" />],
			["NumberPad.Row", <NumberPad.Row key="part" />],
			["NumberPad.Keys", <NumberPad.Keys key="part" />],
			["NumberPad.Backspace", <NumberPad.Backspace key="part" />],
			["NumberPad.Action", <NumberPad.Action accessibilityLabel="Call" key="part" />],
			["NumberPad.Spacer", <NumberPad.Spacer key="part" />],
			["NumberPad.Value", <NumberPad.Value key="part" />],
		])("%s outside a pad says so by name", async (name, part) => {
			const error = jest.spyOn(console, "error").mockImplementation(() => {});
			await expect(async () => renderWithProviders(part)).rejects.toThrow(
				`${name} must be rendered inside a <NumberPad>.`
			);
			error.mockRestore();
		});
	});

	describe("typing", () => {
		test("uncontrolled: keys add to the value and report it", async () => {
			const onValueChange = jest.fn();
			const onKeyPress = jest.fn();
			await renderWithProviders(<Pad defaultValue="5" onKeyPress={onKeyPress} onValueChange={onValueChange} />);
			await pressGesture("pad-1");
			await pressGesture("pad-0");
			expect(readout()).toHaveTextContent("510");
			expect(onValueChange.mock.calls).toEqual([["51"], ["510"]]);
			expect(onKeyPress.mock.calls).toEqual([["1"], ["0"]]);
		});

		test("two keys before a render both land", async () => {
			const onValueChange = jest.fn();
			await renderWithProviders(<Pad onValueChange={onValueChange} />);
			await act(async () => {
				for (const id of ["pad-1", "pad-2"]) {
					fireGestureHandler(getByGestureTestId(`${id}-press`), [
						{ state: State.BEGAN },
						{ state: State.ACTIVE },
						{ state: State.END },
					]);
				}
			});
			expect(onValueChange).toHaveBeenLastCalledWith("12");
		});

		test("a controlled parent that refuses an edit wins, and the next key starts from its value", async () => {
			const onValueChange = jest.fn();
			await renderWithProviders(<Pad onValueChange={onValueChange} value="7" />);
			await pressGesture("pad-1");
			await pressGesture("pad-2");
			expect(readout()).toHaveTextContent("7");
			expect(onValueChange.mock.calls).toEqual([["71"], ["72"]]);
		});

		test("a full value refuses the key but still reports it", async () => {
			const onValueChange = jest.fn();
			const onKeyPress = jest.fn();
			await renderWithProviders(
				<Pad defaultValue="1234" maxLength={4} onKeyPress={onKeyPress} onValueChange={onValueChange} />
			);
			await pressGesture("pad-5");
			expect(onValueChange).not.toHaveBeenCalled();
			expect(onKeyPress).toHaveBeenCalledWith("5");
		});

		test("release: a touch that never becomes a press types nothing", async () => {
			await renderWithProviders(<Pad />);
			await touch("pad-5-press", State.BEGAN, State.FAILED);
			expect(readout()).toHaveTextContent("");
		});

		test("press-in: the digit lands with the finger", async () => {
			const onKeyPress = jest.fn();
			await renderWithProviders(<Pad fireOn="pressIn" onKeyPress={onKeyPress} />);
			await touch("pad-5-press", State.BEGAN, State.FAILED);
			expect(readout()).toHaveTextContent("5");
			expect(onKeyPress).toHaveBeenCalledTimes(1);
		});

		test("a disabled pad types nothing and disables every key", async () => {
			const onKeyPress = jest.fn();
			await renderWithProviders(<Pad isDisabled onKeyPress={onKeyPress} value="12" />);
			for (const button of screen.getAllByRole("button")) expect(button).toBeDisabled();
			await fireEvent(screen.getByRole("button", { name: "5" }), "accessibilityTap");
			await fireEvent(screen.getByRole("button", { name: "Delete" }), "accessibilityTap");
			await action("Delete", "clear");
			expect(onKeyPress).not.toHaveBeenCalled();
			expect(readout()).toHaveTextContent("12");
		});
	});

	describe("alternates", () => {
		test("release: holding 0 adds +", async () => {
			await renderWithProviders(<Pad defaultValue="5" layout="phone" />);
			await touch("pad-0-longpress", State.BEGAN, State.ACTIVE, State.END);
			expect(readout()).toHaveTextContent("5+");
		});

		test("press-in: the hold swaps the 0 already typed", async () => {
			const onKeyPress = jest.fn();
			await renderWithProviders(<Pad fireOn="pressIn" layout="phone" onKeyPress={onKeyPress} />);
			await touch("pad-0-press", State.BEGAN, State.FAILED);
			expect(readout()).toHaveTextContent("0");
			await touch("pad-0-longpress", State.BEGAN, State.ACTIVE, State.END);
			expect(readout()).toHaveTextContent("+");
			expect(onKeyPress.mock.calls).toEqual([["0"], ["+"]]);
		});

		test("press-in on a full value: the hold leaves the older 0 alone", async () => {
			await renderWithProviders(<Pad defaultValue="10" fireOn="pressIn" layout="phone" maxLength={2} />);
			await touch("pad-0-press", State.BEGAN, State.FAILED);
			await touch("pad-0-longpress", State.BEGAN, State.ACTIVE, State.END);
			expect(readout()).toHaveTextContent("10");
		});

		test("press-in, refused by a controlled parent: the hold leaves the older 0 alone", async () => {
			function Capped(): ReactElement {
				const [number, setNumber] = useState("5550100");
				return (
					<Pad fireOn="pressIn" layout="phone" onValueChange={(next) => setNumber(next.slice(0, 7))} value={number} />
				);
			}
			await renderWithProviders(<Capped />);
			await touch("pad-0-press", State.BEGAN, State.FAILED);
			await touch("pad-0-longpress", State.BEGAN, State.ACTIVE, State.END);
			expect(readout()).toHaveTextContent("5550100");
		});

		test("press-in, reformatted by a controlled parent: the hold still swaps", async () => {
			function Grouped(): ReactElement {
				const [number, setNumber] = useState("555");
				return (
					<Pad
						fireOn="pressIn"
						layout="phone"
						onValueChange={(next) => setNumber(next.length === 4 ? `${next.slice(0, 3)}#${next.slice(3)}` : next)}
						value={number}
					/>
				);
			}
			await renderWithProviders(<Grouped />);
			await touch("pad-0-press", State.BEGAN, State.FAILED);
			expect(readout()).toHaveTextContent("555#0");
			await touch("pad-0-longpress", State.BEGAN, State.ACTIVE, State.END);
			expect(readout()).toHaveTextContent("555#+");
		});

		test.each(["release", "pressIn"] as const)("%s: a screen reader has a named action for it", async (fireOn) => {
			await renderWithProviders(<Pad defaultValue="0" fireOn={fireOn} layout="phone" />);
			const zero = screen.getByRole("button", { name: "0, plus" });
			expect(zero.props.accessibilityActions).toContainEqual({ label: "Type plus", name: "longpress" });
			await action("0, plus", "longpress");
			expect(readout()).toHaveTextContent("0+");
		});

		test("a key with no alternate offers no such action", async () => {
			await renderWithProviders(<Pad layout="phone" />);
			const actions = screen.getByRole("button", { name: "2, A B C" }).props.accessibilityActions as unknown;
			expect(JSON.stringify(actions ?? [])).not.toContain("longpress");
		});
	});

	describe("backspace", () => {
		test("a press deletes one", async () => {
			await renderWithProviders(<Pad defaultValue="123" />);
			await touch("pad-backspace-press", State.BEGAN, State.ACTIVE, State.END);
			expect(readout()).toHaveTextContent("12");
		});

		test("is disabled with nothing to delete", async () => {
			await renderWithProviders(<Pad />);
			expect(screen.getByRole("button", { name: "Delete" })).toBeDisabled();
			await pressGesture("pad-1");
			expect(screen.getByRole("button", { name: "Delete" })).toBeEnabled();
		});

		test("iOS: a double-tap deletes one, and the rotor lists only Clear", async () => {
			await renderWithProviders(<Pad defaultValue="123" />);
			const key = screen.getByRole("button", { name: "Delete" });
			expect(key.props.accessibilityActions).toEqual([{ label: "Clear", name: "clear" }]);
			await fireEvent(key, "accessibilityTap");
			expect(readout()).toHaveTextContent("12");
			await action("Delete", "clear");
			expect(readout()).toHaveTextContent("");
		});

		test("Android: a double-tap arrives as the activate action", async () => {
			const platform = jest.replaceProperty(Platform, "OS", "android");
			try {
				await renderWithProviders(<Pad defaultValue="123" />);
				await action("Delete", "activate");
				expect(readout()).toHaveTextContent("12");
				expect(screen.getByRole("button", { name: "Delete" }).props.accessibilityActions).toEqual([
					{ name: "activate" },
					{ label: "Clear", name: "clear" },
				]);
			} finally {
				platform.restore();
			}
		});
	});

	describe("Action", () => {
		test("fires on release even on a pad that types on press-in, and types nothing", async () => {
			const onPress = jest.fn();
			await renderWithProviders(
				<Pad fireOn="pressIn">
					<NumberPad.Action accessibilityLabel="Call" onPress={onPress} testID="call" />
				</Pad>
			);
			await touch("call-press", State.BEGAN, State.FAILED);
			expect(onPress).not.toHaveBeenCalled();
			await pressGesture("call");
			expect(onPress).toHaveBeenCalledTimes(1);
			expect(readout()).toHaveTextContent("");
		});

		test("a disabled pad disables it", async () => {
			await renderWithProviders(
				<Pad isDisabled>
					<NumberPad.Action accessibilityLabel="Call" />
				</Pad>
			);
			expect(screen.getByRole("button", { name: "Call" })).toBeDisabled();
		});
	});

	describe("a hardware keyboard", () => {
		test("types the digits the pad has keys for, and drops the rest", async () => {
			const onKeyPress = jest.fn();
			await renderWithProviders(<Pad onKeyPress={onKeyPress} />);
			await type("5");
			await type("5x");
			await type("5*");
			expect(readout()).toHaveTextContent("5");
			expect(onKeyPress.mock.calls).toEqual([["5"]]);
		});

		test("the phone layout also takes star, hash and the plus behind 0", async () => {
			await renderWithProviders(<Pad layout="phone" />);
			await type("+");
			await type("+6");
			await type("+6#");
			await type("+6#*");
			expect(readout()).toHaveTextContent("+6#*");
		});

		test("backspace deletes, and maxLength holds", async () => {
			await renderWithProviders(<Pad defaultValue="12" maxLength={2} />);
			await type("123");
			expect(readout()).toHaveTextContent("12");
			await type("1");
			expect(readout()).toHaveTextContent("1");
		});

		test("its field never raises the keyboard and is out of a screen reader's way", async () => {
			await renderWithProviders(<Pad />);
			const field = screen.getByTestId("pad-hardware", HIDDEN);
			expect(field.props.showSoftInputOnFocus).toBe(false);
			expect(screen.queryByTestId("pad-hardware", { includeHiddenElements: false })).toBeNull();
		});

		test("a disabled pad drops what is typed, and keeps its field editable so it can take the keyboard back", async () => {
			const onKeyPress = jest.fn();
			const { rerender } = await renderWithProviders(<Pad defaultValue="1" isDisabled onKeyPress={onKeyPress} />);
			expect(screen.getByTestId("pad-hardware", HIDDEN).props.editable).not.toBe(false);
			await type("12");
			await type("");
			expect(readout()).toHaveTextContent("1");
			expect(onKeyPress).not.toHaveBeenCalled();
			await rerender(<Pad defaultValue="1" onKeyPress={onKeyPress} />);
			await type("12");
			expect(readout()).toHaveTextContent("12");
		});

		describe("focus on mount", () => {
			const focused = jest.spyOn(TextInput.State, "currentlyFocusedInput");
			const focus = jest.spyOn(TextInput.prototype as { focus: () => void }, "focus");
			beforeEach(() => {
				focused.mockReset();
				focus.mockClear();
			});

			test("a pad takes the keyboard from another pad", async () => {
				await renderWithProviders(<Pad />);
				expect(focus).toHaveBeenCalledTimes(1);
				focused.mockReturnValue(focus.mock.contexts[0] as ReturnType<typeof TextInput.State.currentlyFocusedInput>);
				await renderWithProviders(<Pad />);
				expect(focus).toHaveBeenCalledTimes(2);
			});

			test("enabling a pad again leaves the keyboard with the pad that has it", async () => {
				const pads = (isDisabled: boolean) => (
					<>
						<Pad isDisabled={isDisabled} />
						<NumberPad />
					</>
				);
				const { rerender } = await renderWithProviders(pads(false));
				await rerender(pads(true));
				focused.mockReturnValue(focus.mock.contexts.at(-1) as ReturnType<typeof TextInput.State.currentlyFocusedInput>);
				focus.mockClear();
				await rerender(pads(false));
				expect(focus).not.toHaveBeenCalled();
			});

			test("enabling a pad again takes the keyboard when nothing has it", async () => {
				const { rerender } = await renderWithProviders(<Pad isDisabled />);
				expect(focus).not.toHaveBeenCalled();
				await rerender(<Pad />);
				expect(focus).toHaveBeenCalledTimes(1);
			});

			test("a pad that mounted disabled takes the keyboard from another pad when it is first enabled", async () => {
				const pads = (isDisabled: boolean) => (
					<>
						<NumberPad />
						<Pad isDisabled={isDisabled} />
					</>
				);
				const { rerender } = await renderWithProviders(pads(true));
				expect(focus).toHaveBeenCalledTimes(1);
				focused.mockReturnValue(focus.mock.contexts[0] as ReturnType<typeof TextInput.State.currentlyFocusedInput>);
				await rerender(pads(false));
				expect(focus).toHaveBeenCalledTimes(2);
			});

			test("but never from a field someone is typing in", async () => {
				focused.mockReturnValue({} as ReturnType<typeof TextInput.State.currentlyFocusedInput>);
				await renderWithProviders(<Pad />);
				expect(focus).not.toHaveBeenCalled();
			});
		});

		describe("focus on a press, with the keyboard in another pad", () => {
			type Field = ReturnType<typeof TextInput.State.currentlyFocusedInput>;
			const focused = jest.spyOn(TextInput.State, "currentlyFocusedInput");
			const focus = jest.spyOn(TextInput.prototype as { focus: () => void }, "focus");

			function HookKeys(): ReactElement {
				const { clear, deleteLast } = useNumberPad();
				return (
					<>
						<Text onPress={deleteLast}>hook delete</Text>
						<Text onPress={clear}>hook clear</Text>
					</>
				);
			}

			/** Mounts two pads, puts the keyboard in the second, and returns the first one's field. */
			async function renderTwoPads(onAction?: () => void): Promise<unknown> {
				focused.mockReset();
				focus.mockClear();
				await renderWithProviders(
					<>
						<Pad defaultValue="123">
							<NumberPad.Keys />
							<NumberPad.Action accessibilityLabel="Call" onPress={onAction} testID="call" />
							<HookKeys />
						</Pad>
						<NumberPad />
					</>
				);
				const [first, second] = focus.mock.contexts;
				focused.mockReturnValue(second as Field);
				focus.mockClear();
				return first;
			}

			const backspace = (event: string, payload?: object) =>
				fireEvent(screen.getByTestId("pad-backspace"), event, payload);

			const presses: [string, () => Promise<unknown>][] = [
				["a digit", () => pressGesture("pad-5")],
				["Backspace", () => touch("pad-backspace-press", State.BEGAN, State.ACTIVE, State.END)],
				["a double-tap on Backspace", () => backspace("accessibilityTap")],
				["Backspace's Clear action", () => backspace("accessibilityAction", { nativeEvent: { actionName: "clear" } })],
				["a custom part's deleteLast", () => fireEvent.press(screen.getByText("hook delete"))],
				["a custom part's clear", () => fireEvent.press(screen.getByText("hook clear"))],
				["an Action", () => pressGesture("call")],
			];

			test.each(presses)("%s takes it", async (_, press) => {
				const field = await renderTwoPads();
				await press();
				// Compared by identity: a failed diff of two host instances prints the whole tree.
				expect(focus.mock.contexts.map((context) => context === field)).toEqual([true]);
			});

			test.each(presses)("%s leaves it with a field someone is typing in", async (_, press) => {
				await renderTwoPads();
				focused.mockReturnValue({} as Field);
				await press();
				expect(focus).not.toHaveBeenCalled();
			});

			test("an Action takes it before its own handler, which can then focus something else", async () => {
				const order: string[] = [];
				await renderTwoPads(() => order.push(`handler after ${focus.mock.calls.length}`));
				await pressGesture("call");
				expect(order).toEqual(["handler after 1"]);
			});
		});

		test("off draws no field", async () => {
			await renderWithProviders(<Pad hardwareKeyboard="off" />);
			expect(screen.queryByTestId("pad-hardware", HIDDEN)).toBeNull();
		});

		test("a key taken away stops being accepted", async () => {
			const pad = (hasPoint: boolean) => (
				<Pad>
					<NumberPad.Row>
						<NumberPad.Key value="1" />
						{hasPoint ? <NumberPad.Key value="." /> : null}
					</NumberPad.Row>
				</Pad>
			);
			const { rerender } = await renderWithProviders(pad(true));
			await type(".");
			expect(readout()).toHaveTextContent(".");
			await rerender(pad(false));
			await type("..");
			expect(readout()).toHaveTextContent(".");
		});
	});

	describe("the value", () => {
		test("draws the placeholder, then what was typed", async () => {
			await renderWithProviders(
				<NumberPad testID="pad">
					<NumberPad.Value placeholder="Enter a number" testID="value" />
					<NumberPad.Keys />
				</NumberPad>
			);
			expect(screen.getByTestId("value")).toHaveTextContent("Enter a number");
			await pressGesture("pad-5");
			expect(screen.getByTestId("value")).toHaveTextContent("5");
			expect(screen.getByLabelText("Number, 5")).toBeOnTheScreen();
		});

		test("format changes what is drawn, not what is read", async () => {
			await renderWithProviders(
				<NumberPad defaultValue="5550100">
					<NumberPad.Value format={(text) => `${text.slice(0, 3)} ${text.slice(3)}`} testID="value" />
				</NumberPad>
			);
			expect(screen.getByTestId("value")).toHaveTextContent("555 0100");
			expect(screen.getByLabelText("Number, 5 5 5 0 1 0 0")).toBeOnTheScreen();
		});

		test("masked, it is never drawn, read or handed to format", async () => {
			const format = jest.fn((text: string) => text);
			await renderWithProviders(
				<NumberPad defaultValue="1234" isMasked maxLength={6}>
					<NumberPad.Value format={format} testID="value" />
				</NumberPad>
			);
			expect(screen.getByTestId("value")).toHaveTextContent("••••");
			expect(screen.getByLabelText("Number, 4 of 6 digits entered")).toBeOnTheScreen();
			expect(format).not.toHaveBeenCalled();
		});
	});

	describe("announcements", () => {
		const spoken = () => speak.mock.calls.map(([message]) => message);

		test("the value is spoken politely after an edit", async () => {
			expect(Platform.OS).toBe("ios");
			await renderWithProviders(<Pad defaultValue="5" />);
			expect(spoken()).toEqual([]);
			await pressGesture("pad-1");
			expect(speak).toHaveBeenCalledWith("5 1", { queue: true });
		});

		test("a masked value is counted", async () => {
			await renderWithProviders(<Pad isMasked maxLength={4} />);
			await pressGesture("pad-1");
			expect(spoken()).toEqual(["1 of 4 digits entered"]);
		});

		test("a value the app sets, and an edit it refuses, are silent", async () => {
			const { rerender } = await renderWithProviders(<Pad value="1" />);
			await rerender(<Pad value="12" />);
			await pressGesture("pad-3");
			expect(spoken()).toEqual([]);
		});

		test("announce={false} is silent", async () => {
			await renderWithProviders(<Pad announce={false} />);
			await pressGesture("pad-1");
			expect(spoken()).toEqual([]);
		});
	});

	test("labels come from the provider, and the prop wins", async () => {
		await renderWithProviders(<NumberPad labels={{ clear: "Vider" }} />, {
			wrapper: ({ children }) => (
				<LabelsProvider labels={{ numberPad: { backspace: "Supprimer", clear: "Effacer" } }}>{children}</LabelsProvider>
			),
		});
		const key = screen.getByRole("button", { name: "Supprimer" });
		expect(key.props.accessibilityActions).toContainEqual({ label: "Vider", name: "clear" });
	});

	test("a controlled PIN clears itself when it is wrong", async () => {
		function Pin(): ReactElement {
			const [pin, setPin] = useState("");
			return <Pad maxLength={2} onValueChange={(next) => setPin(next.length === 2 ? "" : next)} value={pin} />;
		}
		await renderWithProviders(<Pin />);
		await pressGesture("pad-1");
		expect(readout()).toHaveTextContent("1");
		await pressGesture("pad-2");
		expect(readout()).toHaveTextContent("");
		await pressGesture("pad-3");
		expect(readout()).toHaveTextContent("3");
	});
});
