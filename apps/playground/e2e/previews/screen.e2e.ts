// screen previews: one capture() per captured demo. A body is that demo's flow and runs while the
// screen records; keep it under about three seconds and end where it began, because the clip loops.
import { capture } from "./capture";

capture("screen/inbox", async (f) => {
	// Scrolling the list under the navbar
	await f.swipe({ x: 0.5, y: 0.7 }, { y: -0.35 }, { durationMs: 700, momentum: false });
	await f.wait(600);
	// And back to the top, so the clip loops without a jump cut
	await f.swipe({ x: 0.5, y: 0.35 }, { y: 0.35 }, { durationMs: 700, momentum: false });
});

capture("screen/a-floating-tab-bar", async (f) => {
	// Scrolling the feed under the floating bar, the fade riding above it
	await f.swipe({ x: 0.5, y: 0.7 }, { y: -0.35 }, { durationMs: 700, momentum: false });
	await f.wait(600);
	// And back to the top, so the clip loops without a jump cut
	await f.swipe({ x: 0.5, y: 0.35 }, { y: 0.35 }, { durationMs: 700, momentum: false });
});

capture("screen/floating-bar", async (f) => {
	// Scrolling down slides the bar away, and the fade follows it to the screen edge
	await f.swipe({ x: 0.5, y: 0.7 }, { y: -0.35 }, { durationMs: 700, momentum: false });
	await f.wait(700);
	// And back to the top, where it returns, so the clip loops without a jump cut
	await f.swipe({ x: 0.5, y: 0.35 }, { y: 0.35 }, { durationMs: 700, momentum: false });
	await f.wait(400);
});

capture("screen/footer-pass-through", async (f) => {
	// A drag that starts beside the pill, level with it, scrolls the list
	await f.swipe({ x: 0.12, y: 0.91 }, { y: -0.35 }, { durationMs: 700, momentum: false });
	await f.wait(600);
	// And back to the top, so the clip loops without a jump cut
	await f.swipe({ x: 0.12, y: 0.55 }, { y: 0.35 }, { durationMs: 700, momentum: false });
});

capture("screen/a-pushed-screen", async (f) => {
	// Going back to the contacts list
	await f.tap("back");
	await f.wait(900);
	// And tapping the row again, so the clip loops on the pushed screen
	await f.tap("row-ada");
});

capture("screen/hide-on-scroll", async (f) => {
	// Scrolling down: the bar slides away
	await f.swipe({ x: 0.5, y: 0.75 }, { y: -0.4 }, { durationMs: 700, momentum: false });
	await f.wait(500);
	// A small scroll up, still far from the top: it comes back
	await f.swipe({ x: 0.5, y: 0.45 }, { y: 0.08 }, { durationMs: 350, momentum: false });
	await f.wait(500);
	// And back to the top, so the clip loops without a jump cut
	await f.swipe({ x: 0.5, y: 0.4 }, { y: 0.4 }, { durationMs: 500, momentum: false });
});

capture("screen/no-border");

capture("screen/loading-and-error");

capture("screen/showcase");
