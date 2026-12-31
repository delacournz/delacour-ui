// number-pad previews: one capture() per captured demo. A body is that demo's flow and runs while the
// screen records; keep it under about three seconds and end where it began, because the clip loops.
import { capture } from "./capture";

capture("number-pad/dialler", async (f) => {
	// Typing the start of a number, grouped as it grows
	for (const key of ["5", "5", "5", "0", "1"]) {
		await f.tap(`dialler-${key}`);
		await f.wait(120);
	}
	await f.wait(500);
	// Holding the backspace: it deletes, repeats and empties the value, so the clip loops
	await f.longPress("dialler-backspace", 1100);
});

capture("number-pad/pin-entry", async (f) => {
	// Three digits fill three dots
	for (const key of ["1", "2", "3"]) {
		await f.tap(`pin-${key}`);
		await f.wait(200);
	}
	await f.wait(400);
	// And the backspace takes them away again, so the clip loops
	await f.longPress("pin-backspace", 900);
});

capture("number-pad/amount-entry", async (f) => {
	// An amount with its thousands grouped as they arrive
	for (const key of ["1", "2", "5", "0"]) {
		await f.tap(`amount-${key}`);
		await f.wait(150);
	}
	await f.wait(500);
	await f.longPress("amount-backspace", 1000);
});

capture("number-pad/sizes");

capture("number-pad/variants-and-materials");
