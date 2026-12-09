import type { ChartOrientation } from "../chart.types";
import type { ScaleDescriptor } from "../scale/scale.types";

/** Which value axis a series is measured against. */
export type YAxisId = "primary" | "secondary";

export type ResolveYAxisBindingOptions = {
	readonly yKeys: readonly string[];
	/** The keys measured against the secondary axis. Any not in `yKeys` are ignored. */
	readonly secondaryKeys?: readonly string[];
	readonly stackKeys?: readonly string[];
	readonly orientation?: ChartOrientation;
};

/**
 * Each plotted key's value axis.
 *
 * Throws rather than drawing something wrong. A stacked key cannot move to
 * the secondary axis — a stack's running totals are one domain, and half of
 * it on another scale draws segments that do not meet. A horizontal chart has
 * no secondary axis: its values run along x, and a second x axis along the top
 * is a different feature nobody has asked for yet.
 */
export function resolveYAxisBinding(options: ResolveYAxisBindingOptions): Readonly<Record<string, YAxisId>> {
	const { yKeys, secondaryKeys = [], stackKeys = [], orientation = "vertical" } = options;
	const secondary = secondaryKeys.filter((key) => yKeys.includes(key));

	if (secondary.length > 0 && orientation === "horizontal") {
		throw new Error(
			`[@delacour/react-native-charts] a secondary y axis is vertical-only, but ${quoted(secondary)} ` +
				"were bound to it on a horizontal chart."
		);
	}
	const stacked = secondary.filter((key) => stackKeys.includes(key));
	if (stacked.length > 0) {
		throw new Error(
			`[@delacour/react-native-charts] ${quoted(stacked)} cannot be both stacked and on the secondary y axis. ` +
				"A stack's totals share one scale."
		);
	}

	const binding: Record<string, YAxisId> = {};
	for (const key of yKeys) binding[key] = secondary.includes(key) ? "secondary" : "primary";
	return binding;
}

/** What `valueScaleOf` reads off a chart. */
export type ValueScales = {
	readonly xScale: ScaleDescriptor;
	readonly yScale: ScaleDescriptor;
	readonly secondaryYScale: ScaleDescriptor | null;
	readonly yAxisOf: Readonly<Record<string, YAxisId>>;
	readonly orientation: ChartOrientation;
};

/**
 * The scale a key's values are measured on.
 *
 * A mark that needs a value position of its own — a bar's baseline, a scatter
 * gap's resting place — asks here, so a series on the secondary axis stands
 * on the secondary's zero rather than the primary's.
 */
export function valueScaleOf(chart: ValueScales, key: string | undefined): ScaleDescriptor {
	if (chart.orientation === "horizontal") return chart.xScale;
	if (key !== undefined && chart.yAxisOf[key] === "secondary" && chart.secondaryYScale !== null) {
		return chart.secondaryYScale;
	}
	return chart.yScale;
}

function quoted(keys: readonly string[]): string {
	return keys.map((key) => `"${key}"`).join(", ");
}
