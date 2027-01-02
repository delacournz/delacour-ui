import { defineDemoGroup } from "../define-demo-group";
import * as aFloatingTabBar from "./a-floating-tab-bar";
import * as aPushedScreen from "./a-pushed-screen";
import * as floatingBar from "./floating-bar";
import * as footerPassThrough from "./footer-pass-through";
import * as hideOnScroll from "./hide-on-scroll";
import * as inbox from "./inbox";
import * as loadingAndError from "./loading-and-error";
import * as noBorder from "./no-border";
import * as showcase from "./showcase";

/**
 * Key order is the reading order — the whole composition first, then a long
 * list under a floating footer, a bar drawn outside every screen, and what a
 * footer's margins do with a touch, then the chrome a pushed screen adds, then
 * the bar's own options, then the states a route returns instead, and last the
 * catalogue the documentation site puts in its hero.
 *
 * These are purpose-built rather than migrated from `src/app/(components)/screen/`.
 * Those routes stay hand-written: they are the harness, they wire a real router
 * into every back control, and a demo cannot — the import allowlist keeps
 * `expo-router` out so the published snippet compiles in a reader's app.
 */
export const screenDemos = defineDemoGroup("screen", {
	inbox,
	"a-floating-tab-bar": aFloatingTabBar,
	"floating-bar": floatingBar,
	"footer-pass-through": footerPassThrough,
	"a-pushed-screen": aPushedScreen,
	"hide-on-scroll": hideOnScroll,
	"no-border": noBorder,
	"loading-and-error": loadingAndError,
	showcase,
});
