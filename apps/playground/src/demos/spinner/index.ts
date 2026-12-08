import { defineDemoGroup } from "../define-demo-group";
import * as colours from "./colours";
import * as customGlyph from "./custom-glyph";
import * as hiddenInPlace from "./hidden-in-place";
import * as removedWithItsCard from "./removed-with-its-card";
import * as sizes from "./sizes";

/**
 * Key order is the gallery's reading order — the scale, the colours, the glyph
 * slot, then the two ways a spinner leaves: hidden in place, which fades, and
 * removed with its parent, which does not.
 */
export const spinnerDemos = defineDemoGroup("spinner", {
	sizes,
	colours,
	"custom-glyph": customGlyph,
	"hidden-in-place": hiddenInPlace,
	"removed-with-its-card": removedWithItsCard,
});
