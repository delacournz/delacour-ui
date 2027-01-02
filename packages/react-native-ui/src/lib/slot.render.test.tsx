import { describe, expect, jest, test } from "@jest/globals";
import { createElement, Fragment, type ReactElement } from "react";
import { View } from "react-native";
import { render } from "../test/render";
import { Slot } from "./slot";

type OptionalPressChildProps = { onPress?: () => void; onReceive: (onPress: (() => void) | undefined) => void };

/**
 * A child whose `onPress` is optional, like `Button`. It reports the handler it
 * receives instead of being pressed, because a press in the test renderer walks
 * up to the `Slot`'s own `onPress` prop and passes whether or not the child got it.
 */
function OptionalPressChild({ onPress, onReceive }: OptionalPressChildProps): ReactElement | null {
	onReceive(onPress);
	return null;
}

describe("Slot", () => {
	test("rejects a fragment child, which cannot receive props", async () => {
		jest.spyOn(console, "error").mockImplementation(() => {});
		const fragment = createElement(Fragment, null, <OptionalPressChild onReceive={() => {}} />);
		await expect(render(<Slot onPress={jest.fn()}>{fragment}</Slot>)).rejects.toThrow(
			"Slot expects a single React element child; text and fragments cannot receive props."
		);
		jest.restoreAllMocks();
	});

	test("an unmount detaches a plain callback ref beside a child ref that returns a cleanup", async () => {
		const attached: boolean[] = [];
		const cleanup = jest.fn();
		const view = await render(
			<Slot
				ref={(node: unknown) => {
					attached.push(node !== null);
				}}
			>
				<View
					ref={() => () => {
						cleanup();
					}}
				/>
			</Slot>
		);
		expect(attached).toEqual([true]);

		await view.unmount();
		expect(attached).toEqual([true, false]);
		expect(cleanup).toHaveBeenCalledTimes(1);
	});
});
