import { defineDemoGroup } from "../define-demo-group";
import * as amountEntry from "./amount-entry";
import * as dialler from "./dialler";
import * as inCallTones from "./in-call-tones";
import * as pinEntry from "./pin-entry";
import * as sizes from "./sizes";
import * as states from "./states";
import * as variantsAndMaterials from "./variants-and-materials";

/**
 * Key order is the gallery's reading order: the four things people build with a
 * pad, then its axes, then its states.
 */
export const numberPadDemos = defineDemoGroup("number-pad", {
	dialler,
	"pin-entry": pinEntry,
	"amount-entry": amountEntry,
	"in-call-tones": inCallTones,
	sizes,
	"variants-and-materials": variantsAndMaterials,
	states,
});
