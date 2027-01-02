import { afterEach, beforeEach, describe, expect, jest, test } from "@jest/globals";
import { Platform } from "react-native";
import { State } from "react-native-gesture-handler";
import { fireGestureHandler, getByGestureTestId } from "react-native-gesture-handler/jest-utils";
import { LabelsProvider } from "../../hooks/use-labels";
import { act, fireEvent, renderWithProviders, screen } from "../../test/render";
import { Field } from "../field";
import { Slider } from "./slider";
import { type SliderContextValue, useSlider } from "./slider.context";
import { SLIDER_GESTURE_TEST_ID } from "./slider-track";

const increment = { nativeEvent: { actionName: "increment" } };
const decrement = { nativeEvent: { actionName: "decrement" } };

/** Jest lays nothing out, so a drag needs its two lengths written: 100 points of travel, one per unit. */
const TRACK_LENGTH = 120;
const THUMB_LENGTH = 20;

let slider: SliderContextValue;

/** Hands the test the slider's own state — `positions` is where the thumb is drawn. */
function Probe() {
	slider = useSlider();
	return null;
}

/** Lets the reactions and the hops between the threads run. */
async function settle() {
	await act(async () => {
		await new Promise((resolve) => setTimeout(resolve, 50));
	});
}

/** The touch that puts a horizontal thumb's centre on `value`. */
const at = (value: number) => ({ x: value + THUMB_LENGTH / 2 });

/** Presses at the first value and moves through the rest, then lifts. */
async function drag(...values: number[]) {
	slider.trackSize.value = TRACK_LENGTH;
	slider.thumbSize.value = THUMB_LENGTH;
	await act(async () => {
		fireGestureHandler(getByGestureTestId(SLIDER_GESTURE_TEST_ID), values.map(at));
	});
	await settle();
}

/** One pan event on its own, for a test that has to act while the finger is still down. */
async function touch(state: State, oldState: State | undefined, value: number) {
	const pan = getByGestureTestId(SLIDER_GESTURE_TEST_ID);
	if (!("detectorCallbacks" in pan)) throw new Error("The slider's pan is not a hook gesture.");
	const event = { handlerData: at(value), handlerTag: pan.handlerTag, state };
	await act(async () => {
		pan.detectorCallbacks.jsEventHandler?.(oldState === undefined ? event : { ...event, oldState });
	});
	await settle();
}

/**
 * The value is driven two ways here: the `adjustable` thumb's increment and
 * decrement actions, and the track's pan through Gesture Handler's test utilities.
 * How the thumb looks as it moves, and the haptics, are verified on a simulator.
 */
function Unnamed(props: Partial<React.ComponentProps<typeof Slider>>) {
	return (
		<Slider defaultValue={[20, 60]} {...props}>
			<Slider.Track>
				<Slider.Thumb index={0} />
				<Slider.Thumb index={1} />
			</Slider.Track>
		</Slider>
	);
}

function Single(props: Partial<React.ComponentProps<typeof Slider>>) {
	return (
		<Slider {...props}>
			<Probe />
			<Slider.Output testID="output" />
			<Slider.Track>
				<Slider.Fill />
				<Slider.Thumb accessibilityLabel="Volume" />
			</Slider.Track>
		</Slider>
	);
}

function Range(props: Partial<React.ComponentProps<typeof Slider>>) {
	return (
		<Slider defaultValue={[20, 60]} {...props}>
			<Probe />
			<Slider.Track>
				<Slider.Fill />
				<Slider.Thumb accessibilityLabel="Min" index={0} />
				<Slider.Thumb accessibilityLabel="Max" index={1} />
			</Slider.Track>
		</Slider>
	);
}

describe("Slider", () => {
	describe("rendering", () => {
		test("the thumb is an adjustable named by its label", async () => {
			await renderWithProviders(<Single defaultValue={30} />);
			expect(screen.getByRole("adjustable", { name: "Volume" })).toBeOnTheScreen();
		});

		test("the thumb announces min, max, now and formatted text", async () => {
			await renderWithProviders(<Single defaultValue={30} maxValue={200} minValue={10} />);
			expect(screen.getByRole("adjustable")).toHaveAccessibilityValue({ max: 200, min: 10, now: 30, text: "30" });
		});

		test("formatOptions shape the announced text and the output", async () => {
			await renderWithProviders(
				<Single defaultValue={0.4} formatOptions={{ style: "percent" }} maxValue={1} minValue={0} step={0.1} />
			);
			expect(screen.getByRole("adjustable")).toHaveAccessibilityValue({ text: "40%" });
			expect(screen.getByTestId("output")).toHaveTextContent("40%");
		});

		test("mounting reports nothing", async () => {
			const onChange = jest.fn();
			const onChangeEnd = jest.fn();
			await renderWithProviders(<Single defaultValue={30} onChange={onChange} onChangeEnd={onChangeEnd} />);
			await settle();
			expect(onChange).not.toHaveBeenCalled();
			expect(onChangeEnd).not.toHaveBeenCalled();
		});

		test("the output shows the value", async () => {
			await renderWithProviders(<Single defaultValue={30} />);
			expect(screen.getByTestId("output")).toHaveTextContent("30");
		});

		test("a Field label names the thumb", async () => {
			await renderWithProviders(
				<Field>
					<Field.Label>Brightness</Field.Label>
					<Slider defaultValue={30}>
						<Slider.Track>
							<Slider.Thumb />
						</Slider.Track>
					</Slider>
				</Field>
			);
			expect(screen.getByRole("adjustable", { name: "Brightness" })).toBeOnTheScreen();
		});
	});

	describe("accessibility actions", () => {
		test("increment and decrement move the value by one step", async () => {
			await renderWithProviders(<Single defaultValue={30} step={5} />);
			const thumb = screen.getByRole("adjustable");
			await fireEvent(thumb, "accessibilityAction", increment);
			expect(thumb).toHaveAccessibilityValue({ now: 35 });
			await fireEvent(thumb, "accessibilityAction", decrement);
			await fireEvent(thumb, "accessibilityAction", decrement);
			expect(thumb).toHaveAccessibilityValue({ now: 25 });
			expect(screen.getByTestId("output")).toHaveTextContent("25");
		});

		test("a continuous slider nudges by a tenth of its range", async () => {
			await renderWithProviders(<Single defaultValue={50} step={0} />);
			await fireEvent(screen.getByRole("adjustable"), "accessibilityAction", increment);
			expect(screen.getByRole("adjustable")).toHaveAccessibilityValue({ now: 60 });
		});

		test("the value clamps at the maximum and at the minimum", async () => {
			const onChange = jest.fn();
			await renderWithProviders(<Single defaultValue={98} onChange={onChange} step={5} />);
			const thumb = screen.getByRole("adjustable");
			await fireEvent(thumb, "accessibilityAction", increment);
			expect(thumb).toHaveAccessibilityValue({ now: 100 });
			await fireEvent(thumb, "accessibilityAction", increment);
			expect(onChange).toHaveBeenCalledTimes(1);
			await fireEvent(thumb, "accessibilityAction", decrement);
			await fireEvent(thumb, "accessibilityAction", decrement);
			await fireEvent(thumb, "accessibilityAction", decrement);
			expect(thumb).toHaveAccessibilityValue({ now: 85 });
		});

		test("min and max bound the value", async () => {
			await renderWithProviders(<Single defaultValue={12} maxValue={20} minValue={10} step={5} />);
			const thumb = screen.getByRole("adjustable");
			await fireEvent(thumb, "accessibilityAction", decrement);
			expect(thumb).toHaveAccessibilityValue({ now: 10 });
		});
	});

	describe("callbacks", () => {
		test("onChange and onChangeEnd report the new value", async () => {
			const onChange = jest.fn();
			const onChangeEnd = jest.fn();
			await renderWithProviders(<Single defaultValue={30} onChange={onChange} onChangeEnd={onChangeEnd} step={5} />);
			await fireEvent(screen.getByRole("adjustable"), "accessibilityAction", increment);
			expect(onChange).toHaveBeenCalledWith(35);
			expect(onChangeEnd).toHaveBeenCalledWith(35);
		});

		test("a disabled slider ignores increment and decrement", async () => {
			const onChange = jest.fn();
			const onChangeEnd = jest.fn();
			await renderWithProviders(
				<Single defaultValue={30} isDisabled onChange={onChange} onChangeEnd={onChangeEnd} step={5} />
			);
			const thumb = screen.getByRole("adjustable");
			expect(thumb).toBeDisabled();
			await fireEvent(thumb, "accessibilityAction", increment);
			await fireEvent(thumb, "accessibilityAction", decrement);
			expect(onChange).not.toHaveBeenCalled();
			expect(onChangeEnd).not.toHaveBeenCalled();
			expect(thumb).toHaveAccessibilityValue({ now: 30 });
		});

		test("a disabled Field disables the thumb and ignores actions", async () => {
			const onChange = jest.fn();
			await renderWithProviders(
				<Field isDisabled>
					<Field.Label>Volume</Field.Label>
					<Slider defaultValue={30} onChange={onChange}>
						<Slider.Track>
							<Slider.Thumb />
						</Slider.Track>
					</Slider>
				</Field>
			);
			const thumb = screen.getByRole("adjustable", { name: "Volume" });
			expect(thumb).toBeDisabled();
			await fireEvent(thumb, "accessibilityAction", increment);
			expect(onChange).not.toHaveBeenCalled();
		});
	});

	describe("user input", () => {
		test("a value passed in from outside moves the thumb and reports nothing", async () => {
			const onChange = jest.fn();
			const onChangeEnd = jest.fn();
			const view = await renderWithProviders(<Single onChange={onChange} onChangeEnd={onChangeEnd} value={30} />);
			await settle();
			await view.rerender(<Single onChange={onChange} onChangeEnd={onChangeEnd} value={60} />);
			await settle();
			expect(slider.positions.value).toEqual([60]);
			expect(onChange).not.toHaveBeenCalled();
			expect(onChangeEnd).not.toHaveBeenCalled();
		});

		test("an assistive step reports once", async () => {
			const onChange = jest.fn();
			const onChangeEnd = jest.fn();
			await renderWithProviders(<Single defaultValue={30} onChange={onChange} onChangeEnd={onChangeEnd} />);
			await settle();
			await fireEvent(screen.getByRole("adjustable"), "accessibilityAction", increment);
			await settle();
			expect(onChange.mock.calls).toEqual([[31]]);
			expect(onChangeEnd.mock.calls).toEqual([[31]]);
		});

		test("a drag reports each step it crosses, and its end once", async () => {
			const onChange = jest.fn();
			const onChangeEnd = jest.fn();
			await renderWithProviders(<Single defaultValue={30} onChange={onChange} onChangeEnd={onChangeEnd} step={10} />);
			await settle();
			await drag(40, 42, 50, 60);
			expect(onChange.mock.calls).toEqual([[40], [50], [60]]);
			expect(onChangeEnd.mock.calls).toEqual([[60]]);
			expect(screen.getByRole("adjustable")).toHaveAccessibilityValue({ now: 60 });
		});

		test("a press that moves nothing reports only its end", async () => {
			const onChange = jest.fn();
			const onChangeEnd = jest.fn();
			await renderWithProviders(<Single defaultValue={30} onChange={onChange} onChangeEnd={onChangeEnd} />);
			await settle();
			await drag(30);
			expect(onChange).not.toHaveBeenCalled();
			expect(onChangeEnd.mock.calls).toEqual([[30]]);
		});

		test("a write that lands mid-drag is not reported as the drag's", async () => {
			const onChange = jest.fn();
			const onChangeEnd = jest.fn();
			await renderWithProviders(<Range onChange={onChange} onChangeEnd={onChangeEnd} />);
			await settle();
			slider.trackSize.value = TRACK_LENGTH;
			slider.thumbSize.value = THUMB_LENGTH;
			await touch(State.BEGAN, State.UNDETERMINED, 70);
			await touch(State.ACTIVE, State.BEGAN, 70);
			slider.positions.value = [0, 100];
			await settle();
			await touch(State.ACTIVE, undefined, 71);
			expect(slider.positions.value).toEqual([20, 71]);
			slider.positions.value = [0, 100];
			await touch(State.ACTIVE, undefined, 71);
			expect(slider.positions.value).toEqual([20, 71]);
			await touch(State.END, State.ACTIVE, 71);
			expect(onChange.mock.calls).toEqual([[[20, 70]], [[20, 71]]]);
			expect(onChangeEnd.mock.calls).toEqual([[[20, 71]]]);
		});

		test("a value passed in as the finger lands waits for the drag to end", async () => {
			const view = await renderWithProviders(<Single value={30} />);
			await settle();
			// Grabbed on the UI thread, before the root has heard of it on the JS thread.
			slider.activeIndex.value = 0;
			await view.rerender(<Single value={60} />);
			await settle();
			expect(slider.positions.value).toEqual([30]);
			await touch(State.END, State.ACTIVE, 30);
			expect(slider.positions.value).toEqual([60]);
		});

		test("a controlled slider that keeps its value takes the thumb back after a drag", async () => {
			const onChange = jest.fn();
			await renderWithProviders(<Single onChange={onChange} step={10} value={30} />);
			await settle();
			await drag(40, 50);
			expect(onChange.mock.calls).toEqual([[40], [50]]);
			expect(slider.positions.value).toEqual([30]);
		});

		test("a controlled slider that keeps its value takes the thumb back after an assistive step", async () => {
			const onChange = jest.fn();
			await renderWithProviders(<Single onChange={onChange} value={30} />);
			await settle();
			await fireEvent(screen.getByRole("adjustable"), "accessibilityAction", increment);
			await settle();
			expect(onChange.mock.calls).toEqual([[31]]);
			expect(slider.positions.value).toEqual([30]);
			await fireEvent(screen.getByRole("adjustable"), "accessibilityAction", increment);
			await settle();
			expect(onChange.mock.calls).toEqual([[31], [31]]);
			expect(slider.positions.value).toEqual([30]);
		});

		test("a drag moves the nearer thumb of a range", async () => {
			const onChange = jest.fn();
			await renderWithProviders(<Range onChange={onChange} step={10} />);
			await settle();
			await drag(10);
			await drag(80);
			expect(onChange.mock.calls).toEqual([[[10, 60]], [[10, 80]]]);
		});
	});

	describe("controlled and uncontrolled", () => {
		test("uncontrolled seeds from defaultValue and updates itself", async () => {
			await renderWithProviders(<Single defaultValue={30} />);
			await fireEvent(screen.getByRole("adjustable"), "accessibilityAction", increment);
			expect(screen.getByRole("adjustable")).toHaveAccessibilityValue({ now: 31 });
		});

		test("controlled reports and waits for the prop", async () => {
			const onChange = jest.fn();
			const view = await renderWithProviders(<Single onChange={onChange} value={30} />);
			await fireEvent(screen.getByRole("adjustable"), "accessibilityAction", increment);
			expect(onChange).toHaveBeenCalledWith(31);
			expect(screen.getByRole("adjustable")).toHaveAccessibilityValue({ now: 30 });
			await view.rerender(<Single onChange={onChange} value={31} />);
			expect(screen.getByRole("adjustable")).toHaveAccessibilityValue({ now: 31 });
		});
	});

	describe("range", () => {
		test("renders one thumb per value", async () => {
			await renderWithProviders(<Range />);
			expect(screen.getAllByRole("adjustable")).toHaveLength(2);
			expect(screen.getByRole("adjustable", { name: "Min" })).toHaveAccessibilityValue({ now: 20 });
			expect(screen.getByRole("adjustable", { name: "Max" })).toHaveAccessibilityValue({ now: 60 });
		});

		test("reports an array and moves only its own thumb", async () => {
			const onChange = jest.fn();
			await renderWithProviders(<Range onChange={onChange} />);
			await fireEvent(screen.getByRole("adjustable", { name: "Max" }), "accessibilityAction", increment);
			expect(onChange).toHaveBeenCalledWith([20, 61]);
			expect(screen.getByRole("adjustable", { name: "Min" })).toHaveAccessibilityValue({ now: 20 });
			expect(screen.getByRole("adjustable", { name: "Max" })).toHaveAccessibilityValue({ now: 61 });
		});

		test("thumbs cannot cross each other", async () => {
			await renderWithProviders(<Range defaultValue={[20, 21]} />);
			const min = screen.getByRole("adjustable", { name: "Min" });
			await fireEvent(min, "accessibilityAction", increment);
			await fireEvent(min, "accessibilityAction", increment);
			expect(min).toHaveAccessibilityValue({ now: 21 });
			const max = screen.getByRole("adjustable", { name: "Max" });
			await fireEvent(max, "accessibilityAction", decrement);
			await fireEvent(max, "accessibilityAction", decrement);
			expect(max).toHaveAccessibilityValue({ now: 21 });
		});

		test("a Field label names each end of the range", async () => {
			await renderWithProviders(
				<Field>
					<Field.Label>Price</Field.Label>
					<Slider defaultValue={[20, 60]}>
						<Slider.Track>
							<Slider.Thumb index={0} />
							<Slider.Thumb index={1} />
						</Slider.Track>
					</Slider>
				</Field>
			);
			expect(screen.getAllByRole("adjustable")).toHaveLength(2);
			expect(screen.getByRole("adjustable", { name: /Price.*minimum/ })).toBeOnTheScreen();
			expect(screen.getByRole("adjustable", { name: /Price.*maximum/ })).toBeOnTheScreen();
		});
	});

	describe("parts outside a Slider", () => {
		let spy: ReturnType<typeof jest.spyOn>;
		beforeEach(() => {
			spy = jest.spyOn(console, "error").mockImplementation(() => {});
		});
		afterEach(() => {
			spy.mockRestore();
		});

		test.each([
			["Slider.Thumb", <Slider.Thumb key="t" />],
			["Slider.Track", <Slider.Track key="k" />],
			["Slider.Fill", <Slider.Fill key="f" />],
			["Slider.Output", <Slider.Output key="o" />],
		])("%s throws", async (name, element) => {
			await expect(renderWithProviders(element)).rejects.toThrow(`${name} must be rendered inside a <Slider>.`);
		});
	});

	describe("inside a Field", () => {
		test("a lone thumb reads required in its name and invalid, error and description in its hint", async () => {
			await renderWithProviders(
				<Field isInvalid isRequired>
					<Field.Label>Volume</Field.Label>
					<Slider defaultValue={30}>
						<Slider.Track>
							<Slider.Fill />
							<Slider.Thumb />
						</Slider.Track>
					</Slider>
					<Field.Description>Keep it low.</Field.Description>
					<Field.Error>Too loud</Field.Error>
				</Field>
			);
			const thumb = screen.getByRole("adjustable");
			expect(thumb).toHaveProp("accessibilityLabel", "Volume, required");
			expect(thumb).toHaveProp("accessibilityHint", "Invalid: Too loud. Keep it low.");
		});

		test("each thumb of a range carries the name, the end it holds and the hint", async () => {
			await renderWithProviders(
				<Field isInvalid isRequired>
					<Field.Label>Price</Field.Label>
					<Slider defaultValue={[20, 60]}>
						<Slider.Track>
							<Slider.Fill />
							<Slider.Thumb index={0} />
							<Slider.Thumb index={1} />
						</Slider.Track>
					</Slider>
					<Field.Error>Too wide</Field.Error>
				</Field>
			);
			const [low, high] = screen.getAllByRole("adjustable");
			expect(low).toHaveProp("accessibilityLabel", "Price, minimum, required");
			expect(high).toHaveProp("accessibilityLabel", "Price, maximum, required");
			expect(low).toHaveProp("accessibilityHint", "Invalid: Too wide");
			expect(high).toHaveProp("accessibilityHint", "Invalid: Too wide");
		});

		test("an explicit thumb label stays verbatim and the hint is still added", async () => {
			await renderWithProviders(
				<Field isInvalid isRequired>
					<Field.Label>Volume</Field.Label>
					<Single />
				</Field>
			);
			const thumb = screen.getByRole("adjustable");
			expect(thumb).toHaveProp("accessibilityLabel", "Volume");
			expect(thumb).toHaveProp("accessibilityHint", "Invalid");
		});

		test("outside a Field the name is the thumb's own and there is no hint", async () => {
			await renderWithProviders(<Single />);
			const thumb = screen.getByRole("adjustable");
			expect(thumb).toHaveProp("accessibilityLabel", "Volume");
			expect(thumb.props.accessibilityHint).toBeUndefined();
		});
	});
});

describe("Slider labels", () => {
	test("the labels prop names an unnamed range's thumbs", async () => {
		await renderWithProviders(<Unnamed labels={{ minimum: "Minimal", maximum: "Maximal" }} />);
		expect(screen.getByLabelText("Minimal")).toBeOnTheScreen();
		expect(screen.getByLabelText("Maximal")).toBeOnTheScreen();
	});

	test("a LabelsProvider names them too, and the prop wins over it", async () => {
		await renderWithProviders(
			<LabelsProvider labels={{ slider: { minimum: "Minimal", maximum: "Maximal" } }}>
				<Unnamed labels={{ maximum: "Oben" }} />
			</LabelsProvider>
		);
		expect(screen.getByLabelText("Minimal")).toBeOnTheScreen();
		expect(screen.getByLabelText("Oben")).toBeOnTheScreen();
	});

	test("a thumb's accessibilityLabel still wins over labels", async () => {
		await renderWithProviders(
			<Slider defaultValue={[20, 60]} labels={{ minimum: "Minimal" }}>
				<Slider.Track>
					<Slider.Thumb accessibilityLabel="Lowest" index={0} />
					<Slider.Thumb index={1} />
				</Slider.Track>
			</Slider>
		);
		expect(screen.getByLabelText("Lowest")).toBeOnTheScreen();
		expect(screen.queryByLabelText("Minimal")).toBeNull();
	});
});

describe("Slider.Thumb and a screen reader's double-tap", () => {
	const originalOS = Platform.OS;
	const setPlatform = (os: typeof Platform.OS): void => {
		Object.defineProperty(Platform, "OS", { configurable: true, get: () => os });
	};
	afterEach(() => setPlatform(originalOS));

	test.each(["ios", "android"] as const)("%s: a double-tap is answered and changes nothing", async (os) => {
		setPlatform(os);
		const onChange = jest.fn();
		await renderWithProviders(
			<Single aria-label="Volume" defaultValue={20} onChange={onChange} onChangeEnd={onChange} />
		);
		const control = screen.getByRole("adjustable");
		if (os === "ios") {
			expect(control.props.onAccessibilityTap).toEqual(expect.any(Function));
			await fireEvent(control, "accessibilityTap");
		} else {
			expect(control.props.accessibilityActions).toContainEqual({ name: "activate" });
			await fireEvent(control, "accessibilityAction", { nativeEvent: { actionName: "activate" } });
		}
		expect(onChange).not.toHaveBeenCalled();
	});
});
