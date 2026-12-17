import { describe, expect, jest, test } from "@jest/globals";
import type { ReactElement } from "react";
import { Text, View } from "react-native";
import { LayoutAnimationConfig } from "react-native-reanimated";
import { renderWithProviders, screen } from "../../test/render";
import { Spinner } from "./spinner";
import { useSpinner } from "./spinner.context";

type ConfigUnmount = { skipExiting: boolean | undefined; tracksChild: boolean };

/**
 * Records each `LayoutAnimationConfig` unmount as it happens, then runs the real
 * one. The child ref is read at call time: React clears it straight after.
 */
function spyOnConfigUnmounts(): { calls: ConfigUnmount[]; restore: () => void } {
	const calls: ConfigUnmount[] = [];
	const original = LayoutAnimationConfig.prototype.componentWillUnmount;
	const spy = jest.spyOn(LayoutAnimationConfig.prototype, "componentWillUnmount").mockImplementation(function (
		this: LayoutAnimationConfig
	) {
		calls.push({ skipExiting: this.props.skipExiting, tracksChild: this._childInstance !== null });
		original.call(this);
	});
	return { calls, restore: () => spy.mockRestore() };
}

function ContextProbe(): ReactElement {
	const { speed, isLoading } = useSpinner();
	return <Text testID="probe">{`speed:${speed} loading:${isLoading}`}</Text>;
}

describe("Spinner", () => {
	test("is announced as a busy progressbar", async () => {
		await renderWithProviders(<Spinner accessibilityLabel="Saving" />);
		const bar = screen.getByRole("progressbar", { name: "Saving" });
		expect(bar).toBeOnTheScreen();
		expect(bar).toBeBusy();
	});

	test("is named Loading when no label is given, and does not announce on mount", async () => {
		await renderWithProviders(<Spinner />);
		expect(screen.getByRole("progressbar", { name: "Loading" })).toBeBusy();
	});

	test("forwards testID and accessibility props to the root", async () => {
		await renderWithProviders(<Spinner accessibilityLabel="Loading results" testID="spin" />);
		expect(screen.getByTestId("spin")).toBe(screen.getByLabelText("Loading results"));
	});

	test("isLoading false renders nothing", async () => {
		const view = await renderWithProviders(<Spinner accessibilityLabel="Saving" isLoading={false} />);
		expect(screen.queryByRole("progressbar")).not.toBeOnTheScreen();

		await view.rerender(<Spinner accessibilityLabel="Saving" isLoading />);
		expect(screen.getByRole("progressbar", { name: "Saving" })).toBeOnTheScreen();
	});

	// Jest runs no layout animations, so these pin the signal Reanimated acts on: a
	// `LayoutAnimationConfig skipExiting` unmounting tells native to drop its child's
	// exiting animation. Hiding must leave that config mounted, so the fade plays;
	// unmounting must take it down, tracking the root view, so nothing lingers.
	test("hiding while mounted keeps the exiting fade", async () => {
		const unmounts = spyOnConfigUnmounts();
		try {
			const view = await renderWithProviders(<Spinner accessibilityLabel="Saving" />);
			expect(screen.getByRole("progressbar").props.exiting).toBeDefined();

			await view.rerender(<Spinner accessibilityLabel="Saving" isLoading={false} />);
			expect(screen.queryByRole("progressbar")).not.toBeOnTheScreen();
			expect(unmounts.calls).toEqual([]);
		} finally {
			unmounts.restore();
		}
	});

	test("unmounting with its parent skips the exiting fade", async () => {
		const unmounts = spyOnConfigUnmounts();
		try {
			const view = await renderWithProviders(
				<View testID="card">
					<Spinner accessibilityLabel="Saving" />
				</View>
			);
			await view.rerender(<Text>Loaded</Text>);
			expect(screen.queryByRole("progressbar")).not.toBeOnTheScreen();

			expect(unmounts.calls).toEqual([{ skipExiting: true, tracksChild: true }]);
		} finally {
			unmounts.restore();
		}
	});

	test("a custom child is rendered as the glyph", async () => {
		await renderWithProviders(
			<Spinner accessibilityLabel="Syncing">
				<Text>glyph</Text>
			</Spinner>
		);
		expect(screen.getByText("glyph")).toBeOnTheScreen();
	});

	test("an explicit Spinner.Content child is not double-wrapped", async () => {
		await renderWithProviders(
			<Spinner accessibilityLabel="Syncing">
				<Spinner.Content testID="layer">
					<Text>glyph</Text>
				</Spinner.Content>
			</Spinner>
		);
		expect(screen.getAllByTestId("layer")).toHaveLength(1);
		expect(screen.getByText("glyph")).toBeOnTheScreen();
	});

	test("speed and isLoading reach parts through context", async () => {
		await renderWithProviders(
			<Spinner speed={2}>
				<ContextProbe />
			</Spinner>
		);
		expect(screen.getByTestId("probe")).toHaveTextContent("speed:2 loading:true");
	});

	test("speed defaults to 1", async () => {
		await renderWithProviders(
			<Spinner>
				<ContextProbe />
			</Spinner>
		);
		expect(screen.getByTestId("probe")).toHaveTextContent("speed:1 loading:true");
	});

	test("a numeric size is applied as the root's dimensions", async () => {
		await renderWithProviders(<Spinner accessibilityLabel="Saving" size={40} />);
		expect(screen.getByRole("progressbar")).toHaveStyle({ height: 40, width: 40 });
	});

	test("useSpinner outside a Spinner throws its documented error", async () => {
		const spy = jest.spyOn(console, "error").mockImplementation(() => undefined);
		try {
			await expect(renderWithProviders(<ContextProbe />)).rejects.toThrow(
				"useSpinner must be called inside a <Spinner>."
			);
		} finally {
			spy.mockRestore();
		}
	});
});
