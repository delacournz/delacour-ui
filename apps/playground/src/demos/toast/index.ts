import { defineDemoGroup } from "../define-demo-group";
import * as chromeOffset from "./chrome-offset";
import * as custom from "./custom";
import * as measuredBar from "./measured-bar";
import * as notSwipeable from "./not-swipeable";
import * as persistent from "./persistent";
import * as placement from "./placement";
import * as pressable from "./pressable";
import * as promise from "./promise";
import * as shake from "./shake";
import * as stacking from "./stacking";
import * as statuses from "./statuses";
import * as withAction from "./with-action";

/** Key order is the gallery's reading order — what a toast says, what it offers, where it goes, then how it behaves. */
export const toastDemos = defineDemoGroup("toast", {
	statuses,
	"with-action": withAction,
	pressable,
	shake,
	placement,
	"chrome-offset": chromeOffset,
	"measured-bar": measuredBar,
	promise,
	stacking,
	persistent,
	"not-swipeable": notSwipeable,
	custom,
});
