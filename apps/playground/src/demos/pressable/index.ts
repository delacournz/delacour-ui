import { defineDemoGroup } from "../define-demo-group";
import * as asChild from "./as-child";
import * as disabledAndBusy from "./disabled-and-busy";
import * as haptics from "./haptics";
import * as namedFeedback from "./named-feedback";
import * as pressRetention from "./press-retention";

/** Key order is the gallery's reading order — the feedback scale, then the states, then the haptic vocabulary, then how a press follows the finger, then composition. */
export const pressableDemos = defineDemoGroup("pressable", {
	"named-feedback": namedFeedback,
	"disabled-and-busy": disabledAndBusy,
	haptics,
	"press-retention": pressRetention,
	"as-child": asChild,
});
