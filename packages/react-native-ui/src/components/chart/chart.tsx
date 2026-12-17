import {
	type AxisLabelFormatter,
	CartesianChart,
	type ChartOrientation,
	type ScrubConfig,
	useChartScrub,
} from "@delacour/react-native-charts";
import { type CurveType, resolveXValues, type YAxisId, type YAxisSide } from "@delacour/react-native-charts/core";
import { Children, isValidElement, type ReactElement, type ReactNode, useMemo, useState } from "react";
import type { LayoutChangeEvent } from "react-native";
import { View } from "react-native";
import { useCSSVariable } from "uniwind";
import { useLabels } from "../../hooks/use-labels";
import { useThemeColor } from "../../hooks/use-theme-color";
import type { ChartLabels } from "../../lib/labels";
import { type ChartContextValue, ChartProvider } from "./chart.context";
import type {
	ChartAreaSpec,
	ChartBarLayout,
	ChartBarSpec,
	ChartCandlestickKeys,
	ChartConfig,
	ChartDatum,
} from "./chart.types";
import {
	CANDLE_SENTIMENT_TOKENS,
	type ChartSeriesAxisSpec,
	type ChartSize,
	type ChartYAxisPlacement,
	type ChartYAxisSpec,
	chartAxisFontSize,
	chartTickCount,
	chartVariants,
	resolveBarLayout,
	resolveBarRadius,
	resolveCategoryTickCount,
	resolveChartKeys,
	resolveChartSeries,
	resolveDomainDefaults,
	resolveSecondaryKeys,
	resolveSecondaryYAxis,
	resolveSecondaryYAxisSide,
	resolveSeriesValueFormat,
	resolveStackedAreaKeys,
	resolveXValueFormat,
	resolveYAxisPlacement,
} from "./chart.variants";
import { ChartArea, type ChartAreaProps } from "./chart-area";
import { ChartBar, type ChartBarProps } from "./chart-bar";
import { ChartBars } from "./chart-bars";
import { ChartCandlestick, type ChartCandlestickProps, candlestickKeysOf } from "./chart-candlestick";
import { ChartFrame, type ChartFrameTooltip } from "./chart-frame";
import { ChartGrid } from "./chart-grid";
import { ChartLegend } from "./chart-legend";
import { ChartLine, type ChartLineProps } from "./chart-line";
import { ChartScatter, type ChartScatterProps } from "./chart-scatter";
import { ChartTooltip, type ChartTooltipProps } from "./chart-tooltip";
import { ChartTooltipDot } from "./chart-tooltip-dot";
import { ChartTooltipX } from "./chart-tooltip-x";
import { ChartTooltipY } from "./chart-tooltip-y";
import { ChartXAxis } from "./chart-x-axis";
import { ChartYAxis, type ChartYAxisProps } from "./chart-y-axis";
import { useChartFont } from "./use-chart-font";
import { useChartPalette } from "./use-chart-palette";

export type ChartProps = {
	/** The series, keyed by the data field each reads. Key order is draw order. */
	config: ChartConfig;
	data: readonly ChartDatum[];
	/** The field every series is plotted against. */
	xKey: string;
	/** Show only these series. Defaults to every key of `config`. */
	yKeys?: readonly string[];
	size?: ChartSize;
	/** The interpolator every mark uses unless it overrides it. */
	curve?: CurveType;
	/**
	 * Explicit value bounds. Either end may be omitted to keep the data's own.
	 * `secondaryY` bounds the axis the `yAxisId="secondary"` series share;
	 * pinning either end turns off its rounding, so its labels may not be round.
	 */
	domain?: {
		y?: readonly [number | undefined, number | undefined];
		secondaryY?: readonly [number | undefined, number | undefined];
	};
	/** Pull zero into the value domains. Defaults on for each axis that holds bars. */
	includeZero?: boolean;
	/**
	 * Categories along x (the default) or along y.
	 *
	 * `horizontal` swaps the axis roles, so bars grow rightward from a category
	 * axis on the left. `Chart.XAxis` and `Chart.YAxis` keep their names — they
	 * label the axis they sit beside, whichever field it now carries.
	 */
	orientation?: ChartOrientation;
	/** How the scrub coexists with a scrolling parent. Defaults to holding. */
	scrubConfig?: ScrubConfig;
	className?: string;
	/**
	 * Merged onto the frame — the view the canvas fills — after the size's
	 * height. `frameClassName="h-16"` is a sparkline; the three `size` heights
	 * are for a chart someone reads with axes.
	 */
	frameClassName?: string;
	/** Named on the frame, so a capture flow or a test can find the plot. */
	testID?: string;
	/**
	 * Replaces the generated summary a screen reader speaks for the chart,
	 * verbatim. By default the chart names its x range and each series' lowest,
	 * highest and latest value. An empty string counts as absent.
	 */
	accessibilityLabel?: string;
	/**
	 * Whether the chart is one element in the accessibility tree. Defaults to
	 * `true`: an image, or an adjustable when a `Chart.Tooltip` is placed.
	 * `false` hides the chart entirely, for a parent that describes it itself.
	 */
	accessible?: boolean;
	/**
	 * Some of the spoken strings: the summary, the readout and the candlestick field names. Laid over
	 * `DelacourProvider`'s `labels`, which sit over the English defaults.
	 */
	labels?: Partial<ChartLabels>;
	children?: ReactNode;
};

/** Parts that draw into the canvas. Everything else is layered around it. */
const CANVAS_PARTS = new Set<unknown>([
	ChartGrid,
	ChartLine,
	ChartArea,
	ChartBar,
	ChartScatter,
	ChartCandlestick,
	ChartXAxis,
	ChartYAxis,
	// The cursor marks are named under `Chart.Tooltip` but drawn in the canvas,
	// not inside the view the tooltip renders.
	ChartTooltipDot,
	ChartTooltipX,
	ChartTooltipY,
]);

function ChartRoot({
	config,
	data,
	xKey,
	yKeys,
	size = "md",
	curve = "monotone",
	domain,
	includeZero,
	orientation = "vertical",
	scrubConfig,
	className,
	frameClassName,
	testID,
	accessibilityLabel,
	accessible = true,
	labels: labelsProp,
	children,
}: ChartProps): ReactElement {
	const labels = useLabels("chart", labelsProp);
	const slots = chartVariants({ size });
	const [frame, setFrame] = useState({ width: 0, height: 0 });

	const declared = useMemo(() => resolveChartSeries(config, yKeys), [config, yKeys]);
	const { canvas, overlay, axes, bars, stackedAreaKeys, candlestick, pointKeys, scatter, tooltip, secondaryKeys } =
		useMemo(() => partitionChildren(children), [children]);

	// Every theme lookup happens here, above the canvas. Skia's renderer is a
	// second React reconciler with no Uniwind provider in it, so a hook called
	// inside would resolve nothing — the marks receive resolved strings instead.
	// The series palette goes through `useChartPalette`, which holds the eight
	// fixed `useThemeColor` slots the ramp resolves into.
	const series = useChartPalette(declared);
	const gridColor = useThemeColor("border");
	const axisColor = useThemeColor("muted-foreground");
	const surfaceColor = useThemeColor("background");

	// The three candle sentiments, as three fixed calls — the same reason the
	// palette hook writes its eight out. Only literal overrides are accepted
	// on the part, so nothing else has to be resolved here.
	const candlePositive = useThemeColor(CANDLE_SENTIMENT_TOKENS.positive);
	const candleNegative = useThemeColor(CANDLE_SENTIMENT_TOKENS.negative);
	const candleNeutral = useThemeColor(CANDLE_SENTIMENT_TOKENS.neutral);
	const candleColors = useMemo(
		() => ({
			positive: candlePositive ?? CANDLE_SENTIMENT_TOKENS.positive,
			negative: candleNegative ?? CANDLE_SENTIMENT_TOKENS.negative,
			neutral: candleNeutral ?? CANDLE_SENTIMENT_TOKENS.neutral,
		}),
		[candlePositive, candleNegative, candleNeutral]
	);

	// `--radius` is the only step of the corner scale that survives to runtime,
	// so a bar's corner is computed from the base — see `resolveBarRadius`.
	const radius = (useCSSVariable("--radius") as number | undefined) ?? 0;
	const barRadius = resolveBarRadius(size, radius);

	// The engine plots every series plus the candle's other three fields; the
	// scrub follows the same list so a candle key has a value to read.
	const keys = useMemo(
		() =>
			resolveChartKeys(
				series.map((entry) => entry.key),
				candlestick
			),
		[series, candlestick]
	);
	const stackKeys = bars.mode === "stacked" ? bars.keys : stackedAreaKeys;
	const scrub = useChartScrub(keys);
	const font = useChartFont(chartAxisFontSize(size));

	// The series bound to the secondary axis, and the axis the engine builds for
	// them. Memoised on what it reads, so a fresh `domain` literal from the caller
	// does not re-plan the chart when its secondary bounds did not change.
	const secondaryLo = domain?.secondaryY?.[0];
	const secondaryHi = domain?.secondaryY?.[1];
	const secondaryYAxis = useMemo(
		() =>
			resolveSecondaryYAxis({
				keys: secondaryKeys,
				bars,
				includeZero,
				domain: secondaryLo === undefined && secondaryHi === undefined ? undefined : [secondaryLo, secondaryHi],
				axis: {
					placed: axes.secondaryY,
					formatLabel: axes.formats.secondary,
					tickPadding: axes.secondaryTickPadding,
				},
			}),
		[secondaryKeys, bars, includeZero, secondaryLo, secondaryHi, axes]
	);
	const yAxisOf = useMemo<Readonly<Record<string, YAxisId>>>(
		() => Object.fromEntries(secondaryKeys.map((key) => [key, "secondary" as const])),
		[secondaryKeys]
	);
	const formatSeriesValue = useMemo(
		() => resolveSeriesValueFormat(undefined, yAxisOf, axes.formats, orientation),
		[yAxisOf, axes.formats, orientation]
	);
	const primaryLo = domain?.y?.[0];
	const primaryHi = domain?.y?.[1];
	const engineDomain = useMemo(
		() => (primaryLo === undefined && primaryHi === undefined ? undefined : { y: [primaryLo, primaryHi] as const }),
		[primaryLo, primaryHi]
	);

	const formatXValue = useMemo(() => resolveXValueFormat(data, xKey), [data, xKey]);
	// Only a categorical x has one label per row to protect; a numeric or a
	// time axis is a scale, and its ticks stay a budget.
	const categoryCount = useMemo(() => (resolveXValues(data, xKey).isCategorical ? data.length : 0), [data, xKey]);

	const value = useMemo<ChartContextValue>(
		() => ({
			series,
			data,
			xKey,
			formatXValue,
			size,
			slots,
			gridColor,
			axisColor,
			surfaceColor,
			scrub,
			frame,
			bars,
			barRadius,
			candlestick,
			candleColors,
			pointKeys,
			orientation,
			formatSeriesValue,
			labels,
		}),
		[
			series,
			data,
			xKey,
			formatXValue,
			size,
			slots,
			gridColor,
			axisColor,
			surfaceColor,
			scrub,
			frame,
			bars,
			barRadius,
			candlestick,
			candleColors,
			pointKeys,
			orientation,
			formatSeriesValue,
			labels,
		]
	);

	const onLayout = (event: LayoutChangeEvent): void => {
		const { width, height } = event.nativeEvent.layout;
		setFrame((current) => (current.width === width && current.height === height ? current : { width, height }));
	};

	// A bar or a candle owns a band; the tooltip's band and the category tick
	// count key on that. What the domain needs — zero pulled in for bars, the
	// data's own extent for candles, half a step of x for anything centred on
	// its datum — is `resolveDomainDefaults`' call.
	const hasBands = bars.mode !== "none" || candlestick !== null;
	const domainDefaults = resolveDomainDefaults({ bars, candlestick, scatter, includeZero, domain, secondaryKeys });

	// The category axis labels every bar; the value axis keeps the size's
	// budget. Which axis is which follows the orientation — the engine puts
	// the categories on y when horizontal.
	const tickCount = chartTickCount(size);
	const categoryTickCount = resolveCategoryTickCount(size, categoryCount, hasBands);
	const xTickCount = orientation === "horizontal" ? tickCount : categoryTickCount;
	const yTickCount = orientation === "horizontal" ? categoryTickCount : tickCount;

	return (
		<ChartProvider value={value}>
			<View className={slots.root({ className })}>
				<ChartFrame
					accessibilityLabel={accessibilityLabel}
					accessible={accessible}
					className={slots.frame({ className: frameClassName })}
					onLayout={onLayout}
					testID={testID}
					tooltip={tooltip}
				>
					<CartesianChart
						curve={curve}
						data={data}
						domain={engineDomain}
						domainPadding={domainDefaults.domainPadding}
						font={font}
						includeZero={domainDefaults.includeZero}
						niceDomain
						orientation={orientation}
						scrub={scrub}
						scrubConfig={scrubConfig}
						stackKeys={stackKeys.length === 0 ? undefined : stackKeys}
						xAxis={{ show: axes.x, tickCount: xTickCount }}
						xKey={xKey}
						secondaryYAxis={secondaryYAxis}
						yAxis={{
							show: axes.y !== null,
							tickCount: yTickCount,
							side: axes.y?.side,
							tickPadding: axes.y?.tickPadding,
							formatLabel: axes.formats.primary,
						}}
						yKeys={keys}
					>
						<ChartProvider value={value}>{canvas}</ChartProvider>
					</CartesianChart>
					{overlay.canvasOverlay}
				</ChartFrame>
				{overlay.below}
			</View>
		</ChartProvider>
	);
}

/**
 * Splits the children by where they have to be mounted.
 *
 * Marks go inside the Skia canvas; a tooltip is absolutely positioned over it;
 * a legend sits under it. The caller writes all three as siblings because that
 * is how a chart reads, and the root puts each where it belongs.
 *
 * It also reports which axes were placed, and that is not bookkeeping: an axis
 * gutter is reserved from the *measured width of its labels*, so a chart with
 * no `Chart.YAxis` would otherwise inset its plot by the width of labels it
 * never draws. On a chart inside a card that reads as the plot failing to line
 * up with the text above it, with nothing on screen to explain the gap. The
 * side is read too: the gutter is reserved on the side each `Chart.YAxis`
 * draws on, so a right-hand axis insets the right and leaves the left alone.
 *
 * The bars are the other thing it has to see whole. A `Chart.Bar` cannot
 * know how many siblings share its step, so every bar's props are collected,
 * resolved into one layout, and drawn by a single internal `ChartBars`
 * spliced in where the first bar stood — the later ones are dropped from the
 * canvas list. Stacked areas and the candlestick's field names are read the
 * same way, because the engine's `stackKeys` and `yKeys` are root props.
 *
 * Matching is by component identity, the same technique `Spinner` uses on its
 * own children. The limit that comes with it: a part has to be a **direct**
 * child of `<Chart>`. An array from `.map()` is fine — `Children.toArray`
 * flattens it — but a mark wrapped in a caller's own component is not, because
 * there is nothing to match against until it renders.
 */
function partitionChildren(children: ReactNode): ChartPartition {
	const collected: PartitionState = {
		canvas: [],
		canvasOverlay: [],
		below: [],
		axes: { x: false, secondaryY: false, formats: {} },
		yAxes: [],
		yAxisMarks: [],
		barProps: [],
		areaSpecs: [],
		pointKeys: [],
		candlestick: null,
		barsAt: -1,
		scatter: false,
		tooltip: null,
	};

	for (const child of Children.toArray(children)) {
		if (isValidElement(child)) collectChild(child, collected);
	}

	const {
		canvas,
		canvasOverlay,
		below,
		axes,
		yAxes,
		yAxisMarks,
		barProps,
		areaSpecs,
		pointKeys,
		candlestick,
		barsAt,
		scatter,
		tooltip,
	} = collected;
	const bars = resolveBarLayout(barProps.map(barSpecOf));
	if (barsAt !== -1) canvas.splice(barsAt, 0, <ChartBars bars={barProps} key="bars" />);

	const y = resolveYAxisPlacement(yAxes);
	if (axes.secondaryY) resolveSecondaryYAxisSide(y, axes.secondarySide);

	return {
		canvas,
		overlay: { canvasOverlay, below },
		axes: { ...axes, y },
		bars,
		stackedAreaKeys: resolveStackedAreaKeys(areaSpecs, bars),
		candlestick,
		pointKeys,
		scatter,
		tooltip,
		secondaryKeys: resolveSecondaryKeys(yAxisMarks),
	};
}

/** Which y axes are placed, and the formatter each was given. */
type PlacedAxes = {
	x: boolean;
	/** Whether a `Chart.YAxis yAxisId="secondary"` is placed. */
	secondaryY: boolean;
	/** The secondary axis' tick padding, which its gutter reserves. */
	secondaryTickPadding?: number;
	/** The secondary axis' own `side`, checked against the primary's. */
	secondarySide?: YAxisSide;
	/** The `formatLabel` each placed y axis was given. */
	formats: Partial<Record<YAxisId, AxisLabelFormatter>>;
};

type ChartPartition = {
	canvas: ReactNode[];
	overlay: { canvasOverlay: ReactNode[]; below: ReactNode[] };
	/** `y` is where the placed primary `Chart.YAxis` parts draw, or `null` for none. */
	axes: PlacedAxes & { y: ChartYAxisPlacement | null };
	bars: ChartBarLayout;
	stackedAreaKeys: readonly string[];
	candlestick: ChartCandlestickKeys | null;
	pointKeys: readonly string[];
	/** Whether any `Chart.Scatter` is placed — its outermost dots need the x padding bars get. */
	scatter: boolean;
	/** The placed `Chart.Tooltip`'s formatters, or `null` when there is none — what makes the frame adjustable. */
	tooltip: ChartFrameTooltip | null;
	/** Keys some mark binds to the secondary y axis. */
	secondaryKeys: readonly string[];
};

type PartitionState = {
	canvas: ReactNode[];
	canvasOverlay: ReactNode[];
	below: ReactNode[];
	axes: PlacedAxes;
	/** The primary `Chart.YAxis` parts' sides and padding. */
	yAxes: ChartYAxisSpec[];
	/** Every series mark's key and axis, for `resolveSecondaryKeys`. */
	yAxisMarks: ChartSeriesAxisSpec[];
	barProps: ChartBarProps[];
	areaSpecs: ChartAreaSpec[];
	pointKeys: string[];
	candlestick: ChartCandlestickKeys | null;
	barsAt: number;
	scatter: boolean;
	tooltip: ChartFrameTooltip | null;
};

/** Files one child by identity. A bar is recorded and not placed — `ChartBars` stands in for all of them. */
function collectChild(child: ReactElement, state: PartitionState): void {
	if (child.type === ChartXAxis) state.axes.x = true;
	if (child.type === ChartYAxis) collectYAxis(child.props as ChartYAxisProps, state);

	if (child.type === ChartBar) {
		const props = child.props as ChartBarProps;
		state.barProps.push(props);
		state.yAxisMarks.push({ yKey: props.yKey, yAxisId: props.yAxisId });
		if (state.barsAt === -1) state.barsAt = state.canvas.length;
		return;
	}
	if (child.type === ChartArea) state.areaSpecs.push(child.props as ChartAreaProps);
	if (child.type === ChartCandlestick && state.candlestick === null) {
		state.candlestick = candlestickKeysOf(child.props as ChartCandlestickProps);
	}
	if (child.type === ChartScatter) state.scatter = true;
	if (child.type === ChartLine || child.type === ChartArea || child.type === ChartScatter) {
		const { yKey, yAxisId } = child.props as ChartLineProps | ChartAreaProps | ChartScatterProps;
		state.pointKeys.push(yKey);
		state.yAxisMarks.push({ yKey, yAxisId });
	}

	if (CANVAS_PARTS.has(child.type)) state.canvas.push(child);
	else if (child.type === ChartTooltip) {
		const { formatHeading, formatValue } = child.props as ChartTooltipProps;
		state.tooltip = { formatHeading, formatValue };
		state.canvasOverlay.push(child);
	} else state.below.push(child);
}

/** Records a placed `Chart.YAxis` — which axis it labels, and how. */
function collectYAxis(props: ChartYAxisProps, state: PartitionState): void {
	const id = props.yAxisId ?? "primary";
	if (id === "secondary") {
		state.axes.secondaryY = true;
		state.axes.secondaryTickPadding = props.tickPadding;
		state.axes.secondarySide = props.side;
	} else state.yAxes.push({ side: props.side, tickPadding: props.tickPadding });
	if (props.formatLabel !== undefined) state.axes.formats[id] = props.formatLabel;
}

/** The part of a bar's props the layout reads. */
function barSpecOf(props: ChartBarProps): ChartBarSpec {
	return props.stackId === undefined ? { yKey: props.yKey } : { yKey: props.yKey, stackId: props.stackId };
}

/**
 * Skia charts, wearing the theme's five-colour series ramp.
 *
 * The `config` is the chart: it names each series, decides the draw order, and
 * assigns the ramp by position, so `<Chart.Line yKey="desktop" />` names the
 * data and never the paint. Its shape is shadcn's on purpose — a chart config
 * written for a web dashboard moves across as a copy rather than a translation.
 *
 * Parts are placed, not configured. `Chart.Grid`, `Chart.Line`, `Chart.Area`,
 * `Chart.Bar`, `Chart.Scatter`, `Chart.Candlestick`, `Chart.XAxis` and
 * `Chart.YAxis` draw into the canvas; `Chart.Tooltip` floats over it and
 * `Chart.Legend` sits beneath, both as ordinary React Native views so they can
 * carry the type scale and a colour token. Sibling bars group; bars sharing a
 * `stackId` stack, and so do areas.
 *
 * A colour may be a theme token or a literal — `lib/color`'s `isLiteralColor`
 * tells them apart, so `color: "#EC4899"` works beside `color: "chart-4"` with
 * no special-casing at the call site. At most eight *distinct* tokens can be
 * resolved in one render; past that, give the extras literals.
 *
 * Touch is opt-in through the parts: without a `Chart.Tooltip` the chart takes
 * a scrub but nothing shows it. The scrub activates on a hold by default, so a
 * chart inside a scrolling list does not steal the scroll.
 *
 * @example
 * <Chart config={{ revenue: { label: "Revenue" } }} data={rows} xKey="month">
 *   <Chart.Grid />
 *   <Chart.YAxis />
 *   <Chart.XAxis />
 *   <Chart.Area yKey="revenue" />
 *   <Chart.Line yKey="revenue" />
 * </Chart>
 *
 * @example
 * <Chart config={config} data={rows} size="lg" xKey="month">
 *   <Chart.Line yKey="desktop" />
 *   <Chart.Line yKey="mobile" />
 *   <Chart.Tooltip />
 *   <Chart.Legend />
 * </Chart>
 *
 * @example
 * <Chart config={config} data={rows} xKey="month">
 *   <Chart.Bar stackId="traffic" yKey="desktop" />
 *   <Chart.Bar stackId="traffic" yKey="mobile" />
 *   <Chart.Tooltip.X />
 *   <Chart.Tooltip />
 * </Chart>
 */
export const Chart = Object.assign(ChartRoot, {
	/** A hairline rule at each tick, painted with `border`. Draws first, under every mark. */
	Grid: ChartGrid,
	/** A stroked line through one series, in that series' colour. */
	Line: ChartLine,
	/** The region under one series, fading out towards the baseline. `stackId` stacks it. */
	Area: ChartArea,
	/** One bar per datum. Siblings group; a shared `stackId` stacks. */
	Bar: ChartBar,
	/** One dot per datum, in the series' colour. */
	Scatter: ChartScatter,
	/** Open-high-low-close candles in `chart-1`, `chart-2` and `muted-foreground`. */
	Candlestick: ChartCandlestick,
	/** Tick labels below the plot, in `muted-foreground`. */
	XAxis: ChartXAxis,
	/** Tick labels beside the plot, right-aligned into a column. */
	YAxis: ChartYAxis,
	/** A floating readout that follows the scrub. A React Native view, over the canvas. */
	Tooltip: ChartTooltip,
	/** A swatch and a label per series, under the chart. */
	Legend: ChartLegend,
	displayName: "DelacourUI.Chart",
});
