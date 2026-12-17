// spinner previews: one capture() per captured demo. A body is that demo's flow and runs while the
// screen records; keep it under about three seconds and end where it began, because the clip loops.
import { capture } from "./capture";

capture("spinner/sizes", async (f) => {
	// Nothing to touch — a spinner is its motion, so this only holds the camera on it
	await f.wait(2000);
});

capture("spinner/colours", async (f) => {
	// Nothing to touch — a spinner is its motion, so this only holds the camera on it
	await f.wait(2000);
});

capture("spinner/removed-with-its-card", async (f) => {
	// The card goes and the report takes its place, with no spinner fading over it
	await f.tap("spinner-card-finish");
	await f.wait(1200);
	// And back, so the clip loops without a jump cut
	await f.tap("spinner-card-reload");
	await f.wait(1200);
});
