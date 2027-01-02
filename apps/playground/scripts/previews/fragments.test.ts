import { describe, expect, test } from "bun:test";
import { relative } from "node:path";
import { MEDIA_DIR, THEMES } from "./config";
import { PREVIEWS_STATE_DIR, rawClipPath } from "./fragments";

describe("rawClipPath", () => {
	// The site serves the media directory, and a killed run cleans nothing up.
	test("records outside the published media", () => {
		const path = rawClipPath("combobox/custom-value", "dark");
		expect(relative(MEDIA_DIR, path)).toStartWith("..");
		expect(relative(PREVIEWS_STATE_DIR, path)).not.toStartWith("..");
	});

	test("gives each demo and theme its own file", () => {
		const paths = ["switch/sizes", "switch/colours", "chip/sizes"].flatMap((id) =>
			THEMES.map((theme) => rawClipPath(id, theme))
		);
		expect(new Set(paths).size).toBe(paths.length);
	});
});
