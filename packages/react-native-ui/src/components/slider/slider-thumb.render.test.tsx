import { describe, expect, jest, test } from "@jest/globals";
import { fireEvent, renderWithProviders, screen } from "../../test/render";
import { Slider } from "./slider";
import { type SliderContextValue, useSlider } from "./slider.context";

describe("Slider.Thumb", () => {
	test.each([
		["with no onLayout", {}],
		["with an undefined onLayout", { onLayout: undefined }],
		["with a caller's onLayout, which hears every layout", { onLayout: jest.fn() }],
	])("measures itself, %s", async (_name, props: { onLayout?: ReturnType<typeof jest.fn> }) => {
		let slider: SliderContextValue | undefined;
		function Probe() {
			slider = useSlider();
			return null;
		}
		await renderWithProviders(
			<Slider defaultValue={40}>
				<Slider.Track>
					<Slider.Thumb testID="thumb" {...props} />
				</Slider.Track>
				<Probe />
			</Slider>
		);
		const first = { nativeEvent: { layout: { height: 20, width: 20, x: 0, y: 0 } } };
		const second = { nativeEvent: { layout: { height: 28, width: 28, x: 0, y: 0 } } };
		await fireEvent(screen.getByTestId("thumb"), "layout", first);
		await fireEvent(screen.getByTestId("thumb"), "layout", second);

		expect(slider?.thumbSize.value).toBe(28);
		if (props.onLayout) expect(props.onLayout.mock.calls).toEqual([[first], [second]]);
	});
});
