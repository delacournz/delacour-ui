import { Alert } from "@delacour/react-native-ui/alert";
import { Countdown } from "@delacour/react-native-ui/countdown";
import { Feedback } from "@delacour/react-native-ui/feedback";
import { Field } from "@delacour/react-native-ui/field";
import { useAnnounce } from "@delacour/react-native-ui/hooks/use-announce";
import { NumberInput } from "@delacour/react-native-ui/number-input";
import { ProgressButton } from "@delacour/react-native-ui/progress-button";
import { Screen } from "@delacour/react-native-ui/screen";
import { SlideButton } from "@delacour/react-native-ui/slide-button";
import { Spinner } from "@delacour/react-native-ui/spinner";
import { Splitter } from "@delacour/react-native-ui/splitter";
import { Support } from "@delacour/react-native-ui/support";
import { Text } from "@delacour/react-native-ui/text";
import { Textarea } from "@delacour/react-native-ui/textarea";
import { toast } from "@delacour/react-native-ui/toast";
import { Stack, useLocalSearchParams } from "expo-router";
import { type ReactElement, type ReactNode, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { ANNOUNCE_CASES, type AnnounceCase, FIXTURE, isAnnounceCase } from "@/lib/announce-fixture";

/**
 * A trigger the `a11y` suite can find on both platforms.
 *
 * A plain `Pressable`, not the library's `Button`: the suite drives the component under test, and
 * the trigger must not be one more thing that announces. It is `accessible` with a role and a
 * label, because a `testID` reaches the uiautomator tree only on an accessibility element. Every
 * press bumps the visible `fired` count, so a spec can tell "tapped twice" from "announced twice".
 */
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

/** The visible proof a trigger ran: `fired:<n>`, read by the spec before it counts announcements. */
function Fired({ id, count }: { id: string; count: number }): ReactElement {
	return (
		<Text accessibilityLabel={`fired:${count}`} accessible testID={`${id}-fired`}>
			{`fired:${count}`}
		</Text>
	);
}

/** A trigger and its counter, wired together. */
function useFired(): [number, () => void] {
	const [count, setCount] = useState(0);
	return [count, () => setCount((n) => n + 1)];
}

function AlertCase({ silent }: { silent: boolean }): ReactElement {
	const [fired, bump] = useFired();
	const text = silent ? FIXTURE.alertSilent : FIXTURE.alert;
	return (
		<>
			<Trigger
				id="alert-show"
				label="Show alert"
				onPress={() => {
					bump();
				}}
			/>
			<Fired count={fired} id="alert-show" />
			{fired > 0 ? (
				<Alert announce={!silent} status="info" testID="alert-shown">
					<Alert.Content>
						<Alert.Title>{text.title}</Alert.Title>
						<Alert.Description>{text.description}</Alert.Description>
					</Alert.Content>
				</Alert>
			) : null}
		</>
	);
}

function ToastCase(): ReactElement {
	const [fired, bump] = useFired();
	return (
		<>
			<Trigger
				id="toast-show"
				label="Show toast"
				onPress={() => {
					bump();
					toast.show(FIXTURE.toast);
				}}
			/>
			<Fired count={fired} id="toast-show" />
		</>
	);
}

function FieldErrorCase(): ReactElement {
	const [fired, bump] = useFired();
	return (
		<>
			<Trigger id="field-error-show" label="Show field error" onPress={bump} />
			<Fired count={fired} id="field-error-show" />
			<Field isInvalid={fired > 0}>
				<Field.Label>Fixture email</Field.Label>
				{fired > 0 ? <Field.Error testID="field-error-shown">{FIXTURE.fieldError}</Field.Error> : null}
			</Field>
		</>
	);
}

function HandoffCase(): ReactElement {
	const [fired, bump] = useFired();
	return (
		<>
			<Trigger id="handoff-show" label="Hand off" onPress={bump} />
			<Fired count={fired} id="handoff-show" />
			{fired > 0 ? <Support.Handoff testID="handoff-shown">{FIXTURE.handoff}</Support.Handoff> : null}
		</>
	);
}

/**
 * `Support.Status` speaks a change of availability on Android's default channel — a live region —
 * and as an announcement on iOS. Every other case here uses the announcement channel on both.
 */
function StatusCase(): ReactElement {
	const [fired, bump] = useFired();
	return (
		<>
			<Trigger id="status-away" label="Go away" onPress={bump} />
			<Fired count={fired} id="status-away" />
			<Support availability={fired > 0 ? "away" : "online"}>
				<Support.Status replyTime={FIXTURE.statusReplyTime} testID="status-shown" />
			</Support>
		</>
	);
}

/**
 * The announcer itself, driven faster than any finger: ten messages on one key in one JS turn,
 * so the whole burst lands inside a single 500 ms window and must be heard as first and last.
 */
function BurstCase(): ReactElement {
	const [fired, bump] = useFired();
	const speak = useAnnounce();
	return (
		<>
			<Trigger
				id="burst-run"
				label="Announce a burst"
				onPress={() => {
					bump();
					for (let step = 1; step <= FIXTURE.burstSteps; step += 1) speak(FIXTURE.burst(step));
				}}
			/>
			<Fired count={fired} id="burst-run" />
		</>
	);
}

/** The stepper, with its value mirrored as plain text: Android folds a slider's value into its name. */
function StepperCase(): ReactElement {
	const [value, setValue] = useState<number | null>(0);
	return (
		<>
			<NumberInput
				accessibilityLabel="Fixture distance"
				className="w-48"
				defaultValue={0}
				max={1000}
				min={0}
				onValueChange={setValue}
			>
				<NumberInput.Decrement testID="stepper-decrement" />
				<NumberInput.Field testID="stepper-field" />
				<NumberInput.Increment testID="stepper-increment" />
			</NumberInput>
			<Text accessibilityLabel={`value:${value ?? ""}`} accessible testID="stepper-value">
				{`value:${value ?? ""}`}
			</Text>
		</>
	);
}

function CountdownCase(): ReactElement {
	const [fired, bump] = useFired();
	const [endsAt, setEndsAt] = useState<number | null>(null);
	return (
		<>
			<Trigger
				id="countdown-start"
				label="Start countdown"
				onPress={() => {
					bump();
					setEndsAt(Date.now() + FIXTURE.countdownMs);
				}}
			/>
			<Fired count={fired} id="countdown-start" />
			{endsAt === null ? null : <Countdown testID="countdown-shown" to={endsAt} />}
		</>
	);
}

/** A controlled `Textarea`, moved across its thresholds by buttons rather than a keyboard. */
function TextareaCase(): ReactElement {
	const [value, setValue] = useState("");
	return (
		<>
			{FIXTURE.textareaLengths.map((length) => (
				<Trigger
					id={`textarea-set-${length}`}
					key={length}
					label={`Set ${length} characters`}
					onPress={() => setValue("x".repeat(length))}
				/>
			))}
			<Textarea
				maxLength={FIXTURE.textareaMax}
				onChangeText={setValue}
				rows={2}
				showCount
				testID="textarea-field"
				value={value}
			/>
		</>
	);
}

function ProgressCase(): ReactElement {
	const [fired, bump] = useFired();
	return (
		<>
			<Trigger id="progress-complete" label="Complete progress" onPress={bump} />
			<Fired count={fired} id="progress-complete" />
			<ProgressButton
				completedAnnouncement={FIXTURE.progressDone}
				isCompleted={fired > 0}
				onComplete={bump}
				testID="progress-button"
			>
				<ProgressButton.Label>Hold to finish</ProgressButton.Label>
			</ProgressButton>
		</>
	);
}

function SlideCase(): ReactElement {
	const [fired, bump] = useFired();
	return (
		<>
			<Trigger id="slide-complete" label="Complete slide" onPress={bump} />
			<Fired count={fired} id="slide-complete" />
			<SlideButton isCompleted={fired > 0} isFullWidth onComplete={bump} testID="slide-button">
				<SlideButton.Label>Slide to finish</SlideButton.Label>
			</SlideButton>
		</>
	);
}

/** A two-pane splitter whose handle the spec double-taps: a reset is the one result a tap reaches. */
function SplitterCase(): ReactElement {
	return (
		<Splitter className="h-48 rounded-lg border border-border bg-card overflow-hidden" defaultLayout={[35, 65]}>
			<Splitter.Pane defaultSize={35} minSize={20}>
				<View className="flex-1" />
			</Splitter.Pane>
			<Splitter.Handle accessibilityLabel="Resize fixture panes" testID="splitter-handle" />
			<Splitter.Pane minSize={20}>
				<View className="flex-1" />
			</Splitter.Pane>
		</Splitter>
	);
}

/** Feedback with a draft already in place, so Send is enabled without a keyboard. */
function FeedbackCase(): ReactElement {
	const [fired, bump] = useFired();
	const [isOpen, setOpen] = useState(false);
	return (
		<>
			<Trigger
				id="feedback-open"
				label="Open feedback"
				onPress={() => {
					bump();
					setOpen(true);
				}}
			/>
			<Fired count={fired} id="feedback-open" />
			<Feedback defaultValue={FIXTURE.feedbackDraft} isOpen={isOpen} onOpenChange={setOpen}>
				<Feedback.Content>
					<Feedback.Panel>
						<Feedback.Title>Fixture feedback</Feedback.Title>
						<Feedback.Field placeholder="What happened?" testID="feedback-field" />
					</Feedback.Panel>
					<Feedback.Footer>
						<Feedback.Cancel />
						<Feedback.Submit
							onSubmit={() => new Promise<void>((resolve) => setTimeout(resolve, FIXTURE.feedbackSendMs))}
							sentMessage={FIXTURE.feedbackSent}
							testID="feedback-send"
						/>
					</Feedback.Footer>
				</Feedback.Content>
			</Feedback>
		</>
	);
}

function SpinnerCase(): ReactElement {
	return <Spinner testID="fixture-spinner" />;
}

type ScreenState = "loading" | "error";

/** The two whole-screen states. The trigger asks the route to swap the fixture page for one of them. */
function ScreenStateCase({ state, show }: { state: ScreenState; show: (state: ScreenState) => void }): ReactElement {
	return (
		<Trigger
			id={`screen-${state}-show`}
			label={state === "loading" ? "Show loading screen" : "Show error screen"}
			onPress={() => show(state)}
		/>
	);
}

const CASES: Record<AnnounceCase, (props: { show: (state: ScreenState) => void }) => ReactNode> = {
	alert: () => <AlertCase silent={false} />,
	"alert-silent": () => <AlertCase silent />,
	toast: () => <ToastCase />,
	"field-error": () => <FieldErrorCase />,
	handoff: () => <HandoffCase />,
	status: () => <StatusCase />,
	burst: () => <BurstCase />,
	stepper: () => <StepperCase />,
	countdown: () => <CountdownCase />,
	textarea: () => <TextareaCase />,
	progress: () => <ProgressCase />,
	slide: () => <SlideCase />,
	splitter: () => <SplitterCase />,
	feedback: () => <FeedbackCase />,
	spinner: () => <SpinnerCase />,
	"screen-loading": ({ show }) => <ScreenStateCase show={show} state="loading" />,
	"screen-error": ({ show }) => <ScreenStateCase show={show} state="error" />,
};

/**
 * The `a11y` suite's fixture: one announcement pattern at a time, chosen by `?case=`.
 *
 * Reached only by deep link (`dlc-ui-playground://e2e/announce?case=toast`) and listed nowhere,
 * like `/preview`. It is a plain route rather than a gallery page because the gallery's pager
 * pre-mounts its pages, and an Alert or a Field.Error on a page nobody is looking at announces on
 * mount — which would make every count in the suite depend on what else was in the pager. Here
 * nothing announces until a trigger is pressed, and the spec reads with a cursor taken just before.
 *
 * The ready marker names the case, so a spec can tell a deep link that landed from one that left
 * the previous case (or home) on screen. The panel sits at the top: the floating theme trigger owns
 * the bottom-right corner. The two whole-screen states replace the page outright, as a route would.
 */
export default function AnnounceFixture(): ReactElement {
	const params = useLocalSearchParams<{ case?: string }>();
	const id: AnnounceCase = isAnnounceCase(params.case) ? params.case : ANNOUNCE_CASES[0];
	return (
		<>
			<Stack.Screen options={{ headerShown: false }} />
			<CasePage id={id} key={id} />
		</>
	);
}

/** One case, keyed by its id: a deep link to another case merges params in place, and must not keep this one's state. */
function CasePage({ id }: { id: AnnounceCase }): ReactElement {
	const Case = CASES[id];
	const [screen, setScreen] = useState<ScreenState | null>(null);

	if (screen === "loading") return <Screen.Loading title={FIXTURE.screenLoadingTitle} />;
	if (screen === "error")
		return <Screen.Error message={FIXTURE.screenError.message} title={FIXTURE.screenError.title} />;

	return (
		<ScrollView contentContainerClassName="gap-4 px-5 pt-24 pb-40">
			<Text accessibilityLabel={`announce-ready:${id}`} accessible testID={`announce-ready:${id}`}>
				{`case: ${id}`}
			</Text>
			<Case show={setScreen} />
		</ScrollView>
	);
}
