import { Calendar } from "@delacour/react-native-ui/calendar";
import { Input } from "@delacour/react-native-ui/input";
import { Screen } from "@delacour/react-native-ui/screen";
import { Tabs } from "@delacour/react-native-ui/tabs";
import { Text } from "@delacour/react-native-ui/text";
import { Textarea } from "@delacour/react-native-ui/textarea";
import { useLocalSearchParams } from "expo-router";
import { type ReactElement, useRef, useState } from "react";
import { Pressable, View } from "react-native";
import {
	isLayoutCase,
	LAYOUT_FIXTURE,
	LAYOUT_GROWING_MAX_ROWS,
	LAYOUT_INITIAL_SECTION,
	LAYOUT_MAX_ROWS,
	LAYOUT_SECTIONS,
	LAYOUT_YEAR,
	type LayoutCase,
} from "@/lib/layout-fixture";

/** React Native's own `Pressable`, so the control that sets a case up is not the library under test. */
function Trigger({ id, label, onPress }: { id: string; label: string; onPress: () => void }): ReactElement {
	return (
		<Pressable
			accessibilityLabel={label}
			accessibilityRole="button"
			accessible
			className="rounded-lg border border-border px-4 py-3"
			onPress={onPress}
			testID={id}
		>
			<Text>{label}</Text>
		</Pressable>
	);
}

/**
 * The indicator, exposed to the accessibility tree.
 *
 * `Tabs.Indicator` hides itself, being a decoration, and a spec reads frames from that tree. Its props are
 * spread last, so a caller can undo the hiding.
 */
function VisibleIndicator(): ReactElement {
	return (
		<Tabs.Indicator
			accessibilityElementsHidden={false}
			accessibilityLabel="Indicator"
			accessible
			importantForAccessibility="yes"
			testID={LAYOUT_FIXTURE.indicator}
		/>
	);
}

function Panel({ value }: { value: string }): ReactElement {
	return (
		<View className="h-40 items-center justify-center rounded-lg bg-secondary">
			<Text>{value}</Text>
		</View>
	);
}

const BAR_TABS = ["one", "two", "three"] as const;

function TabsCase(): ReactElement {
	return (
		<Tabs>
			<Tabs.List>
				<VisibleIndicator />
				{BAR_TABS.map((value) => (
					<Tabs.Trigger key={value} testID={LAYOUT_FIXTURE.tab(value)} value={value}>
						{value}
					</Tabs.Trigger>
				))}
			</Tabs.List>
			{BAR_TABS.map((value) => (
				<Tabs.Content key={value} value={value}>
					<Panel value={value} />
				</Tabs.Content>
			))}
		</Tabs>
	);
}

function TabsScrollCase(): ReactElement {
	const [isWide, setIsWide] = useState(false);
	return (
		<>
			<Tabs defaultValue={LAYOUT_INITIAL_SECTION}>
				<Tabs.List>
					<Tabs.ScrollView>
						<VisibleIndicator />
						{LAYOUT_SECTIONS.map((value, index) => (
							<Tabs.Trigger key={value} testID={LAYOUT_FIXTURE.tab(value)} value={value}>
								{index === 0 && isWide ? "a much wider first section" : value}
							</Tabs.Trigger>
						))}
					</Tabs.ScrollView>
				</Tabs.List>
				{LAYOUT_SECTIONS.map((value) => (
					<Tabs.Content key={value} value={value}>
						<Panel value={value} />
					</Tabs.Content>
				))}
			</Tabs>
			<Trigger id={LAYOUT_FIXTURE.widen} label="Widen the first tab" onPress={() => setIsWide(true)} />
		</>
	);
}

/**
 * Two live tabs around a disabled one.
 *
 * Armed, the next touch on the panels selects the last tab as it lands, so the drag that follows picks the pager
 * up in the first frames of its spring. A spec cannot time a tap and a grab that closely by itself.
 */
function TabsSwipeCase(): ReactElement {
	const [value, setValue] = useState("one");
	const [presses, setPresses] = useState(0);
	const isArmed = useRef(false);

	const handleTouchStart = (): void => {
		if (!isArmed.current) return;
		isArmed.current = false;
		setValue("three");
	};

	return (
		<>
			<View onTouchStart={handleTouchStart} testID={LAYOUT_FIXTURE.panel}>
				<Tabs onValueChange={setValue} value={value}>
					<Tabs.List>
						<VisibleIndicator />
						{BAR_TABS.map((tab) => (
							<Tabs.Trigger isDisabled={tab === "two"} key={tab} testID={LAYOUT_FIXTURE.tab(tab)} value={tab}>
								{tab}
							</Tabs.Trigger>
						))}
					</Tabs.List>
					{BAR_TABS.map((tab) => (
						<Tabs.Content key={tab} value={tab}>
							{tab === "one" ? (
								<View className="h-40 justify-end rounded-lg bg-secondary p-4">
									<Trigger
										id={LAYOUT_FIXTURE.panelButton}
										label={`pressed ${presses}`}
										onPress={() => setPresses((count) => count + 1)}
									/>
								</View>
							) : (
								<Panel value={tab} />
							)}
						</Tabs.Content>
					))}
				</Tabs>
			</View>
			<Text accessibilityLabel={`selected ${value}`} accessible testID={LAYOUT_FIXTURE.selected}>
				{`selected ${value}`}
			</Text>
			<Trigger
				id={LAYOUT_FIXTURE.arm}
				label="Arm"
				onPress={() => {
					isArmed.current = true;
				}}
			/>
		</>
	);
}

function CalendarCase(): ReactElement {
	return (
		<Calendar
			defaultMonth={{ day: 1, month: 6, year: LAYOUT_YEAR }}
			endMonth={{ day: 1, month: 12, year: LAYOUT_YEAR + 30 }}
			initialView="years"
			mode="single"
			startMonth={{ day: 1, month: 1, year: LAYOUT_YEAR - 80 }}
			testID={LAYOUT_FIXTURE.calendar}
		/>
	);
}

/** No `value`: what is typed lives in the native field, which React Native does not always measure. */
function TextareaCase(): ReactElement {
	const [isMuted, setIsMuted] = useState(false);
	return (
		<>
			<Textarea
				accessibilityLabel="Notes"
				autoGrow
				className={isMuted ? "text-muted-foreground" : undefined}
				maxRows={LAYOUT_GROWING_MAX_ROWS}
				rows={1}
				testID={LAYOUT_FIXTURE.growingField}
			/>
			<Trigger id={LAYOUT_FIXTURE.recolour} label="Change the colour" onPress={() => setIsMuted((value) => !value)} />
		</>
	);
}

/**
 * The fixture's column has a definite height, as a composer's screen does. In a scroll view the field grew anyway.
 *
 * Controlled, as a composer's field is. `TextareaCase` covers a field with no `value`.
 */
function GroupTextareaCase(): ReactElement {
	const [value, setValue] = useState("");
	return (
		<Input.Group>
			<Textarea
				accessibilityLabel="Message"
				autoGrow
				maxRows={LAYOUT_MAX_ROWS}
				onChangeText={setValue}
				rows={1}
				testID={LAYOUT_FIXTURE.groupField}
				value={value}
			/>
			<Input.Group.Button testID={LAYOUT_FIXTURE.groupRowButton}>Beside</Input.Group.Button>
			<Input.Group.Block position="end">
				<Input.Group.Button testID={LAYOUT_FIXTURE.groupBlockButton}>Under</Input.Group.Button>
			</Input.Group.Block>
		</Input.Group>
	);
}

const CASES: Record<LayoutCase, () => ReactElement> = {
	calendar: CalendarCase,
	"group-textarea": GroupTextareaCase,
	tabs: TabsCase,
	"tabs-scroll": TabsScrollCase,
	"tabs-swipe": TabsSwipeCase,
	textarea: TextareaCase,
};

/**
 * The `components` suite's fixture: one component per `?case=`, laid out so a spec can compare frames.
 *
 * Reached by deep link only; nothing in the gallery links here. What it checks needs a real layout engine and a
 * real finger, which is what the render suites do not have.
 */
export default function LayoutFixture(): ReactElement {
	const { case: name } = useLocalSearchParams<{ case?: string }>();
	const Case = isLayoutCase(name) ? CASES[name] : null;

	return (
		<Screen>
			<View className="flex-1 justify-center gap-6 px-screen-gutter">
				{Case ? <Case /> : <Text>{`No layout case named ${name ?? "nothing"}`}</Text>}
			</View>
		</Screen>
	);
}
