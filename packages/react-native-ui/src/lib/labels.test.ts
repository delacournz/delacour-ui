import { describe, expect, test } from "bun:test";
import {
	areLabelsShallowEqual,
	DELACOUR_DEFAULT_LABELS,
	type DelacourLabelOverrides,
	mergeLabelOverrides,
	resolveLabels,
} from "./labels";

describe("DELACOUR_DEFAULT_LABELS", () => {
	test("alert is today's English", () => {
		const labels = DELACOUR_DEFAULT_LABELS.alert;
		expect(labels.dismiss).toBe("Dismiss");
		expect(labels.announcement("Saved", "All good")).toBe("Saved. All good");
		expect(labels.announcement("Saved!", "All good")).toBe("Saved! All good");
		expect(labels.announcement("Note:", "read")).toBe("Note: read");
	});

	test("attachment is today's English", () => {
		const labels = DELACOUR_DEFAULT_LABELS.attachment;
		expect(labels.kind("image")).toBe("Photo");
		expect(labels.kind("file")).toBe("File");
		expect(labels.fileSize("2.4", "megabyte")).toBe("2.4 MB");
		expect(labels.fileSize("1,023", "byte")).toBe("1,023 B");
		expect(labels.spokenFileSize(1, "1", "kilobyte")).toBe("1 kilobyte");
		expect(labels.spokenFileSize(2.4, "2.4", "megabyte")).toBe("2.4 megabytes");
		expect(labels.spokenDuration({ hours: 0, minutes: 1, seconds: 5 })).toBe("1 minute 5 seconds");
		expect(labels.spokenDuration({ hours: 1, minutes: 0, seconds: 0 })).toBe("1 hour");
		expect(labels.spokenDuration({ hours: 0, minutes: 0, seconds: 0 })).toBe("0 seconds");
		expect(labels.meta(["1:05", "1 KB", "MP3"])).toBe("1:05 · 1 KB · MP3");
		expect(labels.summary(["Photo", "beach.jpg", "uploading"])).toBe("Photo, beach.jpg, uploading");
		expect(labels.notSent).toBe("not sent");
		expect(labels.uploading).toBe("uploading");
		expect(labels.uploadFailed).toBe("upload failed");
		expect(labels.remove("report.pdf")).toBe("Remove report.pdf");
		expect(labels.cancelUpload).toBe("Cancel upload");
		expect(labels.retryUpload).toBe("Retry upload");
		expect(labels.uploadFailedAnnouncement("a.pdf", "Network lost")).toBe("Upload failed, a.pdf, Network lost");
		expect(labels.position(2, 5)).toBe("2 of 5");
		expect(labels.group).toBe("Attachments");
	});

	test("avatar is today's English", () => {
		const labels = DELACOUR_DEFAULT_LABELS.avatar;
		expect(labels.button).toBe("Avatar");
		expect(labels.overflow(37)).toBe("37 more");
		expect(labels.overflowText(37, 99)).toBe("+37");
		expect(labels.overflowText(120, 99)).toBe("99+");
	});

	test("badge, chip, contextMenu and dialog are today's English", () => {
		expect(DELACOUR_DEFAULT_LABELS.badge.remove).toBe("Remove");
		expect(DELACOUR_DEFAULT_LABELS.badge.removeNamed).toBeUndefined();
		expect(DELACOUR_DEFAULT_LABELS.chip.remove).toBe("Remove");
		expect(DELACOUR_DEFAULT_LABELS.contextMenu.show).toBe("Show menu");
		expect(DELACOUR_DEFAULT_LABELS.dialog.close).toBe("Close");
	});

	test("bottomSheet is today's English", () => {
		const labels = DELACOUR_DEFAULT_LABELS.bottomSheet;
		expect(labels.close).toBe("Close");
		expect(labels.overlay).toBe("Close");
		expect(labels.handle).toBe("Bottom sheet");
		expect(labels.closed).toBe("Closed");
		expect(labels.snapPoint(2, 3)).toBe("Snap point 2 of 3");
	});

	test("breadcrumb is today's English", () => {
		const labels = DELACOUR_DEFAULT_LABELS.breadcrumb;
		expect(labels.list).toBe("Breadcrumb");
		expect(labels.currentPage).toBe("current page");
		expect(labels.ellipsis(undefined, true)).toBe("Show hidden levels");
		expect(labels.ellipsis(1, true)).toBe("Show 1 hidden level");
		expect(labels.ellipsis(3, true)).toBe("Show 3 hidden levels");
		expect(labels.ellipsis(undefined, false)).toBe("Hidden levels");
		expect(labels.ellipsis(1, false)).toBe("1 hidden level");
		expect(labels.ellipsis(4, false)).toBe("4 hidden levels");
	});

	test("calendar is today's English", () => {
		const labels = DELACOUR_DEFAULT_LABELS.calendar;
		expect(labels.previousMonth).toBe("Previous month");
		expect(labels.nextYear).toBe("Next year");
		expect(labels.previous).toBe("Previous");
		expect(labels.next).toBe("Next");
		expect(labels.openMonths).toBe("Opens the month and year picker");
		expect(labels.openYears).toBe("Opens the year list");
		expect(labels.returnToMonth).toBe("Returns to the month");
		expect(labels.yearSpan("2020", "2031")).toBe("2020 – 2031");
		expect(labels.caption("Date of birth", "October 2026")).toBe("Date of birth, October 2026");
		expect(labels.day("Monday 5 October 2026", [labels.today, labels.rangeStart])).toBe(
			"Monday 5 October 2026, Today, Range start"
		);
		expect(labels.day("Monday 5 October 2026", [])).toBe("Monday 5 October 2026");
		expect(labels.rangeEnd).toBe("Range end");
		expect(labels.openRange("5 Oct 2026")).toBe("5 Oct 2026 –");
		expect(labels.range("5 Oct 2026", "9 Oct 2026")).toBe("5 Oct 2026 – 9 Oct 2026");
	});

	test("carousel is today's English", () => {
		const labels = DELACOUR_DEFAULT_LABELS.carousel;
		expect(labels.previous).toBe("Previous slide");
		expect(labels.next).toBe("Next slide");
		expect(labels.position(2, 5)).toBe("2 of 5");
	});

	test("chart is today's English", () => {
		const labels = DELACOUR_DEFAULT_LABELS.chart;
		expect(labels.noData).toBe("Chart, no data.");
		expect(labels.range("Jan", "Jun")).toBe("Jan to Jun");
		expect(labels.summary("Jan to Jun", ["A: no data.", "B: no data."])).toBe(
			"Chart, Jan to Jun. A: no data. B: no data."
		);
		expect(labels.seriesNoData("Desktop")).toBe("Desktop: no data.");
		expect(labels.seriesSummary("Desktop", "1", "9", "4")).toBe("Desktop: lowest 1, highest 9, latest 4.");
		expect(
			labels.readout("Jan", [labels.readoutRow("Desktop", "186"), labels.readoutRow("Mobile", labels.noValue)])
		).toBe("Jan: Desktop 186, Mobile no value");
		expect(labels.readout("", ["Desktop 186"])).toBe("Desktop 186");
		expect([labels.open, labels.high, labels.low, labels.close]).toEqual(["Open", "High", "Low", "Close"]);
		expect(labels.pieNoData).toBe("Pie chart, no data.");
		expect(labels.pieSummary([labels.pieSummarySlice("Direct", labels.piePercent(42)), "Search 58%"])).toBe(
			"Pie chart. Direct 42%, Search 58%."
		);
		expect(labels.pieSlice("Direct", "1,200", "42%")).toBe("Direct, 1,200, 42%");
	});

	test("colorPicker is today's English", () => {
		const labels = DELACOUR_DEFAULT_LABELS.colorPicker;
		expect(labels.area).toBe("Saturation and brightness");
		expect(labels.hexInput).toBe("Hex colour");
		expect(labels.partInField("Accent", labels.hue)).toBe("Accent, hue");
		expect(labels.partInField("Accent", labels.area)).toBe("Accent, saturation and brightness");
		expect([labels.brighter, labels.darker]).toEqual(["Brighter", "Darker"]);
		expect(labels.areaValue(60, 80)).toBe("Saturation 60 percent, brightness 80 percent");
		expect(labels.hueValue(210, labels.hueName("blue"))).toBe("Hue 210 degrees, blue");
		expect(labels.opacityValue(50)).toBe("Opacity 50 percent");
		expect(labels.trigger(labels.colour, "#f59e0b")).toBe("Colour, #f59e0b, opens picker");
	});

	test("combobox is today's English", () => {
		const labels = DELACOUR_DEFAULT_LABELS.combobox;
		expect(labels.create("Atlantis")).toBe("Use “Atlantis”");
		expect(labels.createAccessibility("Atlantis")).toBe("Add Atlantis");
		expect(labels.empty).toBe("No results");
		expect(labels.search).toBe("Search");
		expect(labels.searchInField("Country", "Search")).toBe("Country, Search");
		expect(labels.triggerInField("Country", "Choose a country")).toBe("Country, Choose a country");
		expect(labels.clearSearch).toBe("Clear search");
		expect(labels.clear).toBe("Clear");
		expect(labels.triggerHint).toBe("Opens a searchable list of options");
		expect(labels.results(1)).toBe("1 result");
		expect(labels.results(0)).toBe("0 results");
		expect(labels.selected(3)).toBe("3 selected");
		expect(labels.limitReached).toBe("Limit reached");
		expect(labels.done).toBe("Done");
		expect(labels.removeChip("Fiji")).toBe("Remove Fiji");
		expect(labels.moreChips(2)).toBe("2 more");
		expect(labels.moreChipsShort(2)).toBe("+2");
	});

	test("compare is today's English", () => {
		const labels = DELACOUR_DEFAULT_LABELS.compare;
		expect(labels.showingOnly(labels.after)).toBe("Showing only after");
		expect(labels.share(50, labels.before)).toBe("50 percent before");
	});

	test("countdown is today's English", () => {
		const labels = DELACOUR_DEFAULT_LABELS.countdown;
		expect([labels.days, labels.hours, labels.minutes, labels.seconds]).toEqual([
			"Days",
			"Hours",
			"Minutes",
			"Seconds",
		]);
		expect(labels.dayCount(1)).toBe("1 day");
		expect(labels.hourCount(2)).toBe("2 hours");
		expect(labels.minuteCount(1)).toBe("1 minute");
		expect(labels.secondCount(30)).toBe("30 seconds");
		expect(labels.timeUp).toBe("Time is up");
		expect(labels.remaining(["2 days", "3 hours"])).toBe("2 days, 3 hours left");
		expect(labels.inlineDays(2)).toBe("2d");
	});

	test("datePicker is today's English", () => {
		const labels = DELACOUR_DEFAULT_LABELS.datePicker;
		expect(labels.title).toBe("Select date");
		expect([labels.done, labels.clear, labels.trigger]).toEqual(["Done", "Clear", "Date"]);
		expect(labels.triggerHint).toBe("Opens calendar");
		expect(labels.rangePlaceholder).toBe("Start – End");
		expect(labels.multiplePlaceholder).toBe("Select dates");
		expect(labels.rangeEnd).toBe("End");
		expect(labels.dateCount(5)).toBe("5 dates");
		expect(labels.dateList(["5 Oct", "6 Oct"])).toBe("5 Oct, 6 Oct");
		expect(labels.notSet).toBe("not set");
		expect(labels.rangeStarted("5 October")).toBe("From 5 October, no end chosen");
		expect(labels.range("5 October", "9 October")).toBe("5 October to 9 October");
		expect(labels.selected("5 October")).toBe("Selected 5 October");
	});

	test("dateTimePicker is today's English", () => {
		const labels = DELACOUR_DEFAULT_LABELS.dateTimePicker;
		expect(labels.title).toBe("Select date and time");
		expect([labels.done, labels.clear, labels.date, labels.time]).toEqual(["Done", "Clear", "Date", "Time"]);
		expect(labels.trigger).toBe("Date and time");
		expect(labels.triggerHint).toBe("Opens date and time picker");
		expect(labels.placeholder).toBe("Select date and time");
		expect(labels.emptyTime).toBe("–");
		expect(labels.timeRow("Time", labels.notSet)).toBe("Time, not set");
		expect(labels.timeWheelHint(true)).toBe("Hides the time wheel");
		expect(labels.timeWheelHint(false)).toBe("Shows the time wheel");
		expect(labels.dateTime("Monday 5 October 2026", "3:30 PM")).toBe("Monday 5 October 2026 at 3:30 PM");
		expect(labels.selected("x")).toBe("Selected x");
		expect(labels.noneSelected).toBe("No date and time selected");
	});

	test("drawer is today's English", () => {
		expect(DELACOUR_DEFAULT_LABELS.drawer).toEqual({ close: "Close" });
	});

	test("fab is today's English", () => {
		expect(DELACOUR_DEFAULT_LABELS.fab).toEqual({ close: "Close" });
	});

	test("feedback is today's English", () => {
		expect(DELACOUR_DEFAULT_LABELS.feedback).toEqual({
			submit: "Send",
			cancel: "Cancel",
			sent: "Feedback sent",
			failed: "Couldn't send feedback",
		});
	});

	test("flipCard is today's English", () => {
		expect(DELACOUR_DEFAULT_LABELS.flipCard).toEqual({
			action: "Flip card",
			front: "Front of card",
			back: "Back of card",
			showsBack: "Shows the back",
			showsFront: "Shows the front",
		});
	});

	test("flow is today's English", () => {
		const labels = DELACOUR_DEFAULT_LABELS.flow;
		expect(labels.zoomIn).toBe("Zoom in");
		expect(labels.zoomOut).toBe("Zoom out");
		expect(labels.fit).toBe("Fit to view");
		expect(labels.lock).toBe("Lock canvas");
		expect(labels.select).toBe("Select");
		expect([labels.moveUp, labels.moveDown, labels.moveLeft, labels.moveRight]).toEqual([
			"Move up",
			"Move down",
			"Move left",
			"Move right",
		]);
		expect(labels.delete).toBe("Delete");
		expect(labels.connect("out", "Merge", "first input")).toBe("Connect out to Merge, first input");
		expect(labels.connect(null, "Merge", null)).toBe("Connect to Merge");
	});

	test("imageViewer is today's English", () => {
		const labels = DELACOUR_DEFAULT_LABELS.imageViewer;
		expect(labels.open).toBe("Opens full screen image viewer");
		expect(labels.close).toBe("Close image viewer");
		expect([labels.nextImage, labels.previousImage, labels.zoomIn, labels.zoomOut, labels.resetZoom]).toEqual([
			"Next image",
			"Previous image",
			"Zoom in",
			"Zoom out",
			"Reset zoom",
		]);
		expect(labels.position(2, 5)).toBe("2 of 5");
		expect(labels.counter(2, 5)).toBe("2 / 5");
		expect(labels.loadFailed).toBe("This image could not be loaded");
	});

	test("kpi is today's English", () => {
		const labels = DELACOUR_DEFAULT_LABELS.kpi;
		expect(labels.up).toBe("Up");
		expect(labels.down).toBe("Down");
		expect(labels.flat).toBe("No change");
		expect(labels.percent("7.8")).toBe("7.8 percent");
		expect(labels.noTrendData).toBe("No trend data");
		expect(labels.sparkline(12, "4", "9")).toBe("Trend over 12 points, from 4 to 9");
		expect(labels.loading).toBe("Loading");
	});

	test("leaderboard is today's English", () => {
		const labels = DELACOUR_DEFAULT_LABELS.leaderboard;
		expect(labels.empty).toBe("No entries yet");
		expect(labels.rank(2)).toBe("Rank 2");
		expect(labels.tied).toBe("tied");
		expect(labels.moved("up", 3)).toBe("up 3 places");
		expect(labels.moved("down", 1)).toBe("down 1 place");
		expect(labels.noChange).toBe("no change");
	});

	test("map is today's English", () => {
		expect(DELACOUR_DEFAULT_LABELS.map).toEqual({
			name: "Map",
			zoomIn: "Zoom in",
			zoomOut: "Zoom out",
			pointNorth: "Point north",
			recenter: "Recenter map",
			showMyLocation: "Show my location",
		});
	});

	test("markdownEditor is today's English", () => {
		const labels = DELACOUR_DEFAULT_LABELS.markdownEditor;
		const { applied, removed, write, preview, previewPane, empty, bulletItem, openLink, linkText, ...actions } = labels;
		expect(actions).toEqual({
			bold: "Bold",
			bulletList: "Bulleted list",
			code: "Inline code",
			codeBlock: "Code block",
			heading: "Heading",
			italic: "Italic",
			link: "Link",
			orderedList: "Numbered list",
			quote: "Quote",
			strikethrough: "Strikethrough",
		});
		expect(labels.applied("Bold")).toBe("Bold applied");
		expect(labels.removed("Bold")).toBe("Bold removed");
		expect([labels.write, labels.preview, labels.previewPane]).toEqual(["Write", "Preview", "Preview"]);
		expect(labels.empty).toBe("Nothing to preview");
		expect(labels.bulletItem("Milk")).toBe("bullet Milk");
		expect(labels.openLink("docs")).toBe("Open link docs");
		expect(labels.linkText).toBe("link");
	});

	test("menu is today's English", () => {
		expect(DELACOUR_DEFAULT_LABELS.menu).toEqual({ close: "Close menu", triggerHint: "Opens a menu" });
	});

	test("message is today's English", () => {
		const labels = DELACOUR_DEFAULT_LABELS.message;
		const types = ["sending", "sent", "delivered", "read", "failed"] as const;
		expect(types.map((type) => labels.status(type))).toEqual([
			"Sending",
			"Sent",
			"Delivered",
			"Read",
			"Failed to send",
		]);
		expect(labels.status("failed", "No signal")).toBe("Failed: No signal");
		expect(labels.you).toBe("You");
		expect(labels.typing).toBe("Typing");
		expect(labels.typingBy("Aria")).toBe("Aria is typing");
		expect(labels.moreActions).toBe("More actions");
		expect(labels.retry).toBe("Retry");
	});

	test("messageScroller is today's English", () => {
		const labels = DELACOUR_DEFAULT_LABELS.messageScroller;
		expect(labels.list).toBe("Conversation");
		expect(labels.jumpToLatest).toBe("Jump to latest");
		expect(labels.jumpToLatestUnread("Jump to latest", "99+")).toBe("Jump to latest, 99+ unread");
		expect(labels.loadingOlder).toBe("Loading older messages");
		expect([labels.today, labels.yesterday]).toEqual(["Today", "Yesterday"]);
		expect([0, 6].map(labels.weekday)).toEqual(["Sunday", "Saturday"]);
		expect([0, 8, 11].map(labels.month)).toEqual(["Jan", "Sep", "Dec"]);
		expect(labels.date(12, "Sep")).toBe("12 Sep");
		expect(labels.date(12, "Sep", 2025)).toBe("12 Sep 2025");
		expect(labels.unreadDivider(1)).toBe("1 new message");
		expect(labels.unreadDivider(3)).toBe("3 new messages");
		expect(labels.newMessages(1, "Aria")).toBe("New message from Aria");
		expect(labels.newMessages(1)).toBe("New message");
		expect(labels.newMessages(4, "Aria")).toBe("4 new messages");
	});

	test("motion is today's English", () => {
		expect(DELACOUR_DEFAULT_LABELS.motion).toEqual({ pause: "Pause animation", resume: "Resume animation" });
	});

	test("numberInput is today's English", () => {
		const labels = DELACOUR_DEFAULT_LABELS.numberInput;
		expect([labels.decrease, labels.increase]).toEqual(["Decrease", "Increase"]);
		expect(labels.limit("10", "max")).toBe("10, maximum");
		expect(labels.limit("1", "min")).toBe("1, minimum");
	});

	test("numberPad is today's English", () => {
		const labels = DELACOUR_DEFAULT_LABELS.numberPad;
		expect([labels.backspace, labels.clear, labels.value, labels.empty]).toEqual([
			"Delete",
			"Clear",
			"Number",
			"Empty",
		]);
		expect(labels.entered(3, 4)).toBe("3 of 4 digits entered");
		expect([labels.entered(1), labels.entered(2)]).toEqual(["1 digit entered", "2 digits entered"]);
		expect(Array.from("5*#+.", labels.character)).toEqual(["5", "star", "hash", "plus", "point"]);
		expect(labels.typeAlternate("plus")).toBe("Type plus");
	});

	test("otpInput is today's English", () => {
		const labels = DELACOUR_DEFAULT_LABELS.otpInput;
		expect(labels.defaultLabel).toBe("Verification code");
		expect(labels.progress(2, 4, "digit")).toBe("2 of 4 digits entered");
		expect(labels.progress(0, 1, "character")).toBe("0 of 1 characters entered");
		expect(labels.hint(6, "digit")).toBe("Enter the 6 digit code");
	});

	test("pageHeader is today's English", () => {
		const labels = DELACOUR_DEFAULT_LABELS.pageHeader;
		expect(labels.verifiedAvatar("Aria")).toBe("Aria, verified");
		expect(labels.verified).toBe("Verified");
	});

	test("pagination is today's English", () => {
		const labels = DELACOUR_DEFAULT_LABELS.pagination;
		expect(labels.list).toBe("Pagination");
		expect(labels.previous).toBe("Previous");
		expect(labels.next).toBe("Next");
		expect(labels.previousPage).toBe("Previous page");
		expect(labels.nextPage).toBe("Next page");
		expect(labels.page(3)).toBe("Page 3");
		expect(labels.pageOf(3, 12)).toBe("Page 3 of 12");
		expect(labels.jump(1, 5)).toBe("Jump forward 5 pages");
		expect(labels.jump(-1, 1)).toBe("Jump back 1 page");
		expect(labels.status({ from: 41, to: 60, total: 472 })).toBe("41–60 of 472");
	});

	test("planner is today's English", () => {
		const labels = DELACOUR_DEFAULT_LABELS.planner;
		expect([labels.previousMonth, labels.nextMonth, labels.today]).toEqual(["Previous month", "Next month", "Today"]);
		expect([0, 1, 3].map(labels.entryCount)).toEqual(["no entries", "1 entry", "3 entries"]);
		expect(labels.day("Wednesday, October 14", "2 entries", ["Run"], true)).toBe(
			"Wednesday, October 14, 2 entries, Run, today"
		);
		expect(labels.day("Wednesday, October 14", "no entries", [], false)).toBe("Wednesday, October 14, no entries");
		expect(labels.legendCount("Run", 4)).toBe("Run, 4");
		expect(labels.summary(0, "October")).toBe("No entries in October");
		expect(labels.summary(1, "October")).toBe("1 entry in October");
		expect(labels.summary(12, "October")).toBe("12 entries in October");
		expect(labels.more(3)).toBe("+3 more");
	});

	test("popover is today's English", () => {
		expect(DELACOUR_DEFAULT_LABELS.popover.close).toBe("Close");
	});

	test("post is today's English", () => {
		const { post } = DELACOUR_DEFAULT_LABELS;
		expect(post.timeShort({ unit: "now" })).toBe("now");
		expect(post.timeShort({ unit: "minute", count: 3 })).toBe("3m");
		expect(post.timeShort({ unit: "hour", count: 1 })).toBe("1h");
		expect(post.timeShort({ unit: "day", count: 2 })).toBe("2d");
		expect(post.timeShort({ unit: "date", month: 9, day: 5, year: undefined })).toBe("Oct 5");
		expect(post.timeShort({ unit: "date", month: 0, day: 31, year: 2024 })).toBe("Jan 31, 2024");
		expect(post.timeSpoken({ unit: "now" })).toBe("just now");
		expect(post.timeSpoken({ unit: "minute", count: 1 })).toBe("1 minute ago");
		expect(post.timeSpoken({ unit: "minute", count: 3 })).toBe("3 minutes ago");
		expect(post.timeSpoken({ unit: "hour", count: 1 })).toBe("1 hour ago");
		expect(post.timeSpoken({ unit: "hour", count: 5 })).toBe("5 hours ago");
		expect(post.timeSpoken({ unit: "day", count: 1 })).toBe("1 day ago");
		expect(post.timeSpoken({ unit: "day", count: 6 })).toBe("6 days ago");
		expect(post.timeSpoken({ unit: "date", month: 9, day: 5, year: undefined })).toBe("October 5");
		expect(post.timeSpoken({ unit: "date", month: 11, day: 25, year: 2023 })).toBe("December 25, 2023");
		expect(post.author({ name: "Aria", handle: "@aria", isVerified: true, spokenTime: "3 minutes ago" })).toBe(
			"Aria, @aria, verified, 3 minutes ago"
		);
		expect(post.author({ name: "Aria", handle: undefined, isVerified: false, spokenTime: "" })).toBe("Aria");
		expect(post.author({ name: "Aria", handle: "", isVerified: true, spokenTime: "" })).toBe("Aria, verified");
		expect(post.community("r/reactnative", "5h ago · u/aria")).toBe("r/reactnative, 5h ago · u/aria");
		expect(post.community("r/reactnative", undefined)).toBe("r/reactnative");
		expect(post.stat("Like", "216")).toBe("Like, 216");
		expect(post.stat("Like", "1,234")).toBe("Like, 1,234");
		expect(post.stat("Save", "Saved")).toBe("Save, Saved");
		expect(post.score("1,240")).toBe("Score 1,240");
		expect(post.score("Vote")).toBe("Score Vote");
		expect(post.upvote).toBe("Upvote");
		expect(post.downvote).toBe("Downvote");
		expect(post.voteAnnouncement("up", "1,241")).toBe("Upvoted, score 1,241");
		expect(post.voteAnnouncement("down", "1.2K")).toBe("Downvoted, score 1.2K");
		expect(post.voteAnnouncement(null, "0")).toBe("Vote removed, score 0");
		expect(post.more).toBe("more");
		expect(post.less).toBe("less");
		expect(post.showMore).toBe("Show more");
		expect(post.showLess).toBe("Show less");
		expect(post.openPost).toBe("Open post");
		expect(post.moreOptions).toBe("More options");
	});

	test("progress is today's English", () => {
		const { progress } = DELACOUR_DEFAULT_LABELS;
		expect(progress.valueOf("18", "24")).toBe("18 of 24");
		expect(progress.valueOf("1,250", "2,000")).toBe("1,250 of 2,000");
	});

	test("progressButton is today's English", () => {
		const { progressButton } = DELACOUR_DEFAULT_LABELS;
		expect(progressButton.hint).toBe("Press and hold to confirm");
		expect(progressButton.completed).toBe("Done");
	});

	test("qrCode is today's English", () => {
		const labels = DELACOUR_DEFAULT_LABELS.qrCode;
		expect(labels.code("https://delacour.co.nz")).toBe("QR code: https://delacour.co.nz");
		expect(labels.code(`${"a".repeat(60)}…`)).toBe(`QR code: ${"a".repeat(60)}…`);
		expect(labels.unavailable).toBe("QR code unavailable");
	});

	test("questionnaire is today's English", () => {
		const labels = DELACOUR_DEFAULT_LABELS.questionnaire;
		expect(labels.back).toBe("Back");
		expect(labels.next).toBe("Next");
		expect(labels.submit).toBe("Submit");
		expect(labels.skip).toBe("Skip");
		expect(labels.skipQuestion).toBe("Skip this question");
		expect(labels.answerRequired).toBe("Answer required");
		expect(labels.yes).toBe("Yes");
		expect(labels.no).toBe("No");
		expect(labels.otherAnswer).toBe("Other answer");
		expect(labels.otherPlaceholder).toBe("Please specify");
		expect(labels.questionCount(2, 5)).toBe("Question 2 of 5");
		expect(labels.questionAnnouncement("Question 2 of 3", "Do you agree?")).toBe("Question 2 of 3: Do you agree?");
		expect(labels.scaleValue(7, 10)).toBe("7 out of 10");
		expect(labels.errorRequired).toBe("Answer this question to continue.");
		expect(labels.errorRequiredChoice).toBe("Choose at least 1 option.");
		expect(labels.errorMinSelected(1)).toBe("Choose at least 1 option.");
		expect(labels.errorMinSelected(2)).toBe("Choose at least 2 options.");
		expect(labels.errorMaxSelected(1)).toBe("Choose no more than 1 option.");
		expect(labels.errorMaxSelected(3)).toBe("Choose no more than 3 options.");
		expect(labels.errorMinLength(1)).toBe("Enter at least 1 character.");
		expect(labels.errorMinLength(5)).toBe("Enter at least 5 characters.");
		expect(labels.errorMaxLength(1)).toBe("Use no more than 1 character.");
		expect(labels.errorMaxLength(140)).toBe("Use no more than 140 characters.");
		expect(labels.errorOutOfRange(0, 10)).toBe("Choose a value from 0 to 10.");
		expect(labels.errorOtherRequired).toBe("Describe your other answer.");
	});

	test("rating is today's English", () => {
		const labels = DELACOUR_DEFAULT_LABELS.rating;
		expect(labels.name).toBe("Rating");
		expect(labels.value("3.5", 5)).toBe("3.5 out of 5");
		expect(labels.value("0", 10)).toBe("0 out of 10");
	});

	test("screen is today's English", () => {
		const labels = DELACOUR_DEFAULT_LABELS.screen;
		expect(labels.back).toBe("Back");
		expect(labels.loading).toBe("Loading");
		expect(labels.errorTitle).toBe("Something went wrong");
		expect(labels.errorAnnouncement("Something went wrong", "The request timed out.")).toBe(
			"Something went wrong. The request timed out."
		);
		expect(labels.errorAnnouncement("Offline!", "Check your connection.")).toBe("Offline! Check your connection.");
		expect(labels.errorAnnouncement("", "Gone.")).toBe("Gone.");
		expect(labels.errorAnnouncement("Gone", "")).toBe("Gone");
	});

	test("searchBar is today's English", () => {
		const labels = DELACOUR_DEFAULT_LABELS.searchBar;
		expect(labels.cancel).toBe("Cancel");
		expect(labels.clear).toBe("Clear search");
		expect(labels.placeholder).toBe("Search");
		expect(labels.removeToken("Sale")).toBe("Remove Sale");
	});

	test("sectionProgress is today's English", () => {
		const labels = DELACOUR_DEFAULT_LABELS.sectionProgress;
		expect(labels.pill).toBe("Sections");
		expect(labels.value("Pricing", 42)).toBe("Pricing, 42 percent");
		expect(labels.value("", 100)).toBe("100 percent");
		expect(labels.value("Intro", 0)).toBe("Intro, 0 percent");
	});

	test("sectionRail is today's English", () => {
		expect(DELACOUR_DEFAULT_LABELS.sectionRail.trigger).toBe("Sections");
	});

	test("select is today's English", () => {
		const labels = DELACOUR_DEFAULT_LABELS.select;
		expect(labels.opensList).toBe("Opens a list of options");
		expect(labels.searchPlaceholder).toBe("Search");
		expect(labels.empty).toBe("No results");
		expect(labels.selectedCount(1)).toBe("1 selected");
		expect(labels.selectedCount(4)).toBe("4 selected");
		expect(labels.limitReached).toBe("Limit reached");
		expect(labels.done).toBe("Done");
		expect(labels.option("Engineer", "Limit reached")).toBe("Engineer, Limit reached");
		expect(labels.option("Engineer", undefined)).toBe("Engineer");
		expect(labels.option("Engineer", "")).toBe("Engineer");
	});

	test("selectionMode is today's English", () => {
		const labels = DELACOUR_DEFAULT_LABELS.selectionMode;
		expect(labels.title).toBe("Select");
		expect(labels.selectedCount(0)).toBe("0 selected");
		expect(labels.selectedCount(3)).toBe("3 selected");
		expect(labels.progress(3, 12, "Select")).toBe("Select · 3 of 12");
		expect(labels.progress(3, 12, "")).toBe("3 of 12");
		expect(labels.stopSelecting).toBe("Stop selecting");
		expect(labels.selectAll).toBe("Select all");
		expect(labels.deselectAll).toBe("Deselect all");
		expect(labels.itemHint).toBe("Double-tap to select");
		expect(labels.startSelecting).toBe("Start selecting");
	});

	test("signature is today's English", () => {
		const labels = DELACOUR_DEFAULT_LABELS.signature;
		expect(labels.name).toBe("Signature");
		expect(labels.empty("Signature")).toBe("Signature pad, empty");
		expect(labels.drawn("Witness", 1)).toBe("Witness, drawn, 1 stroke");
		expect(labels.drawn("Witness", 3)).toBe("Witness, drawn, 3 strokes");
		expect(labels.placeholder).toBe("Sign here");
		expect(labels.drawHint).toBe("Double tap and hold, then drag to draw.");
		expect(labels.typeHint).toBe("Double tap to type your name instead.");
		expect(labels.undo).toBe("Undo");
		expect(labels.redo).toBe("Redo");
		expect(labels.clear).toBe("Clear signature");
		expect(labels.type).toBe("Type your name instead");
		expect(labels.alternative).toBe("Can't sign? Type your name");
		expect(labels.captured).toBe("Signature captured");
		expect(labels.cleared).toBe("Signature cleared");
	});

	test("sketch is today's English", () => {
		const labels = DELACOUR_DEFAULT_LABELS.sketch;
		expect(labels.tool("pen")).toBe("Pen");
		expect(labels.tool("eraser")).toBe("Eraser");
		expect(labels.tool("shape")).toBe("Shape");
		expect(labels.tool("arrow")).toBe("Arrow");
		expect(labels.tool("diamond")).toBe("Diamond");
		expect(labels.tool("ellipse")).toBe("Ellipse");
		expect(labels.tool("heart")).toBe("Heart");
		expect(labels.tool("line")).toBe("Line");
		expect(labels.tool("rectangle")).toBe("Rectangle");
		expect(labels.tool("star")).toBe("Star");
		expect(labels.tool("triangle")).toBe("Triangle");
		expect(labels.size).toBe("Stroke width");
		expect(labels.drawing(0)).toBe("Drawing, empty");
		expect(labels.drawing(1)).toBe("Drawing, 1 mark");
		expect(labels.drawing(3)).toBe("Drawing, 3 marks");
		expect(labels.swatchToken("muted foreground")).toBe("Muted foreground");
		expect(labels.swatchToken("primary")).toBe("Primary");
		expect(labels.swatchPosition(2, 5)).toBe("Colour 2 of 5");
		expect(labels.undo).toBe("Undo");
		expect(labels.clear).toBe("Clear");
		expect(labels.undone).toBe("Undone");
	});

	test("slideButton is today's English", () => {
		const labels = DELACOUR_DEFAULT_LABELS.slideButton;
		expect(labels.confirm).toBe("Confirm");
		expect(labels.working).toBe("Working");
		expect(labels.confirmed).toBe("Confirmed");
		expect(labels.failed).toBe("Failed. Slide to try again");
	});

	test("slider is today's English", () => {
		const labels = DELACOUR_DEFAULT_LABELS.slider;
		expect(labels.minimum).toBe("Minimum");
		expect(labels.maximum).toBe("Maximum");
		expect(labels.minimumOf("Price range")).toBe("Price range, minimum");
		expect(labels.maximumOf("Price range")).toBe("Price range, maximum");
		expect(labels.positionOf("Stops", 2, 3)).toBe("Stops, 2 of 3");
		expect(labels.position(3, 3)).toBe("Thumb 3 of 3");
	});

	test("sortable is today's English", () => {
		const labels = DELACOUR_DEFAULT_LABELS.sortable;
		expect(labels.handle).toBe("Drag to reorder");
		expect(labels.handleFor("Milk")).toBe("Reorder Milk");
		expect(labels.moveUp).toBe("Move up");
		expect(labels.moveUpFor("Milk")).toBe("Move Milk up");
		expect(labels.moveDown).toBe("Move down");
		expect(labels.moveDownFor("Milk")).toBe("Move Milk down");
		expect(labels.position(2, 5)).toBe("Position 2 of 5");
	});

	test("splitView is today's English", () => {
		const labels = DELACOUR_DEFAULT_LABELS.splitView;
		expect(labels.dragArea).toBe("Resize panes");
		expect(labels.position(2, 3)).toBe("Position 2 of 3");
		expect(labels.nextPosition).toBe("Next position");
	});

	test("splitter is today's English", () => {
		const labels = DELACOUR_DEFAULT_LABELS.splitter;
		expect(labels.handle).toBe("Resize");
		expect(labels.value(35)).toBe("35 percent");
		expect(labels.value(33.333)).toBe("33 percent");
		expect(labels.resetAction).toBe("Reset sizes");
		expect(labels.collapseAction).toBe("Collapse");
		expect(labels.expandAction).toBe("Expand");
		expect(labels.reset).toBe("Sizes reset");
		expect(labels.collapsed).toBe("Pane collapsed");
		expect(labels.expanded).toBe("Pane expanded");
	});

	test("stackCard is today's English", () => {
		const labels = DELACOUR_DEFAULT_LABELS.stackCard;
		expect([labels.swipeDown, labels.swipeLeft, labels.swipeRight, labels.swipeUp]).toEqual([
			"Swipe down",
			"Swipe left",
			"Swipe right",
			"Swipe up",
		]);
		expect(labels.undo).toBe("Undo");
		expect(labels.empty).toBe("No more cards");
		expect(labels.position(2, 3)).toBe("Card 2 of 3");
		expect(labels.throwAnnouncement("Like", "Grace")).toBe("Like. Next: Grace");
		expect(labels.emptyAnnouncement("Like", "No more cards")).toBe("Like. No more cards");
		expect(labels.undoAnnouncement("Grace")).toBe("Undone. Grace");
	});

	test("steps is today's English", () => {
		const labels = DELACOUR_DEFAULT_LABELS.steps;
		expect(labels.position(2, 3)).toBe("Step 2 of 3");
		expect(labels.position(2, 0)).toBe("Step 2");
		expect([labels.completed, labels.current, labels.upcoming, labels.error, labels.loading]).toEqual([
			"completed",
			"current",
			"upcoming",
			"has an error",
			"loading",
		]);
		expect(labels.value(["Step 2 of 3", "current", "loading"])).toBe("Step 2 of 3, current, loading");
	});

	test("support is today's English", () => {
		const labels = DELACOUR_DEFAULT_LABELS.support;
		expect(labels.availability("away")).toBe("Away");
		expect(labels.availabilitySpoken("away")).toBe("away");
		expect(labels.availabilityStatus("online")).toBe("We're online");
		expect(labels.ticketStatus("pending")).toBe("Waiting on you");
		expect(labels.ticketStatusSpoken("pending")).toBe("waiting on you");
		expect(labels.statusSpoken("Away", "Back tomorrow")).toBe("Away. Back tomorrow");
		expect(labels.agentStatusLine("Support", "Online")).toBe("Support · Online");
		expect(labels.agentSpoken(["Omar Haddad", "Support", "online"])).toBe("Omar Haddad, Support, online");
		expect(labels.typing("Omar")).toBe("Omar is typing");
		expect(labels.someone).toBe("Someone");
		expect(labels.meta(["#4821", "2h"])).toBe("#4821 · 2h");
		expect(labels.conversationSpoken(["Refund", "solved", "unread reply", "2h"])).toBe(
			"Refund, solved, unread reply, 2h"
		);
		expect(labels.conversationWithPreview("Refund, solved", "Done.")).toBe("Refund, solved. Done.");
		expect(labels.unreadReply).toBe("unread reply");
		expect(labels.updated).toBe("updated");
		expect(labels.topicSpoken("Billing", "Invoices")).toBe("Billing. Invoices");
		expect(labels.escalateHint).toBe("Talk to a person");
	});

	test("table is today's English", () => {
		const labels = DELACOUR_DEFAULT_LABELS.table;
		expect(labels.sortedAscending).toBe("sorted ascending");
		expect(labels.sortedDescending).toBe("sorted descending");
		expect(labels.notSorted).toBe("not sorted");
		expect(labels.cell("Qty", 3)).toBe("Qty, 3");
		expect(labels.row(["Widget", "3", "$9"])).toBe("Widget, 3, $9");
	});

	test("tagInput is today's English", () => {
		const labels = DELACOUR_DEFAULT_LABELS.tagInput;
		expect(labels.remove("design")).toBe("Remove design");
		expect(labels.clearAll).toBe("Clear all");
		expect(labels.added(["a", "b"])).toBe("Added a, b");
		expect(labels.removed("alice")).toBe("Removed alice");
		expect(labels.rejectDuplicate).toBe("Duplicate, not added");
		expect(labels.rejectEmpty).toBe("Nothing to add");
		expect(labels.rejectInvalid).toBe("Not valid, not added");
		expect(labels.rejectMax).toBe("Limit reached, not added");
		expect([labels.tags(0), labels.tags(1), labels.tags(3)]).toEqual(["No tags", "1 tag", "3 tags"]);
	});

	test("textarea is today's English", () => {
		const labels = DELACOUR_DEFAULT_LABELS.textarea;
		expect(labels.count(12, 280)).toBe("12 of 280 characters");
		expect(labels.remaining(1)).toBe("1 character remaining");
		expect(labels.remaining(19)).toBe("19 characters remaining");
		expect(labels.limitReached).toBe("Character limit reached");
	});

	test("themeSelector is today's English", () => {
		const labels = DELACOUR_DEFAULT_LABELS.themeSelector;
		expect([labels.system, labels.light, labels.dark, labels.group]).toEqual(["System", "Light", "Dark", "Theme"]);
	});

	test("timePicker is today's English", () => {
		const labels = DELACOUR_DEFAULT_LABELS.timePicker;
		expect([labels.title, labels.done, labels.clear, labels.placeholder]).toEqual([
			"Select time",
			"Done",
			"Clear",
			"Select time",
		]);
		expect(labels.trigger).toBe("Time");
		expect(labels.triggerHint).toBe("Opens time picker");
		expect(labels.notSet).toBe("not set");
		expect([labels.hour, labels.minute, labels.second, labels.period]).toEqual([
			"Hour",
			"Minute",
			"Second",
			"AM or PM",
		]);
		expect(labels.column("Reminder", "Hour", undefined)).toBe("Reminder, Hour");
		expect(labels.column("Reminder", "Hour", "required")).toBe("Reminder, Hour, required");
		expect(labels.hourValue(3)).toBe("3 o'clock");
		expect([labels.minuteValue(1), labels.minuteValue(30)]).toEqual(["1 minute", "30 minutes"]);
		expect([labels.secondValue(1), labels.secondValue(15)]).toEqual(["1 second", "15 seconds"]);
	});

	test("timeline is today's English", () => {
		const labels = DELACOUR_DEFAULT_LABELS.timeline;
		expect(labels.itemValue({ position: 2, count: 6, status: labels.completed, tone: labels.toneSuccess })).toBe(
			"Event 2 of 6, completed, success"
		);
		expect(labels.itemValue({ position: 1, count: 3, status: labels.current, tone: undefined })).toBe(
			"Event 1 of 3, current"
		);
		expect(labels.itemValue({ position: 5, count: 0, status: labels.upcoming, tone: undefined })).toBe(
			"Event 5, upcoming"
		);
		expect([labels.toneInfo, labels.toneWarning, labels.toneDestructive]).toEqual(["info", "warning", "error"]);
	});

	test("toast is today's English", () => {
		const labels = DELACOUR_DEFAULT_LABELS.toast;
		expect(labels.dismiss).toBe("Dismiss");
		expect(labels.action).toBe("Action");
		expect(labels.announcement("Saved", "Draft stored")).toBe("Saved. Draft stored");
	});

	test("tour is today's English", () => {
		const labels = DELACOUR_DEFAULT_LABELS.tour;
		expect([labels.next, labels.back, labels.skip, labels.finish]).toEqual(["Next", "Back", "Skip", "Done"]);
		expect(labels.progress(2, 5)).toBe("2 of 5");
		expect(labels.announcement(2, 5)).toBe("Step 2 of 5");
	});

	test("tree is today's English", () => {
		const labels = DELACOUR_DEFAULT_LABELS.tree;
		expect(labels.level(2)).toBe("Level 2");
		expect(labels.expand).toBe("Expand");
		expect(labels.collapse).toBe("Collapse");
	});
});

describe("resolveLabels", () => {
	test("one MarkdownEditor action renamed on each layer leaves the other actions alone", () => {
		const labels = resolveLabels("markdownEditor", { markdownEditor: { bold: "Gras" } }, { italic: "Italique" });
		expect([labels.bold, labels.italic, labels.link]).toEqual(["Gras", "Italique", "Link"]);
	});

	test("no overrides gives the defaults", () => {
		expect(resolveLabels("pagination", undefined, undefined)).toEqual(DELACOUR_DEFAULT_LABELS.pagination);
	});

	test("the provider overrides a default", () => {
		const provider: DelacourLabelOverrides = { pagination: { next: "Suivant" } };
		const labels = resolveLabels("pagination", provider, undefined);
		expect(labels.next).toBe("Suivant");
		expect(labels.previous).toBe("Previous");
	});

	test("the component prop overrides the provider", () => {
		const provider: DelacourLabelOverrides = { pagination: { next: "Suivant", previous: "Précédent" } };
		const labels = resolveLabels("pagination", provider, { next: "Weiter" });
		expect(labels.next).toBe("Weiter");
		expect(labels.previous).toBe("Précédent");
	});

	test("an explicit undefined never clobbers a default or the provider", () => {
		const provider: DelacourLabelOverrides = { pagination: { next: "Suivant", previous: undefined } };
		const labels = resolveLabels("pagination", provider, { next: undefined });
		expect(labels.next).toBe("Suivant");
		expect(labels.previous).toBe("Previous");
	});

	test("function-valued labels survive the merge", () => {
		const page = (n: number): string => `Seite ${n}`;
		const labels = resolveLabels("pagination", { pagination: { page } }, undefined);
		expect(labels.page).toBe(page);
		expect(labels.page(2)).toBe("Seite 2");
		expect(labels.pageOf(2, 4)).toBe("Page 2 of 4");
	});

	test("another component's overrides do not leak", () => {
		const labels = resolveLabels("carousel", { pagination: { next: "Suivant" } }, undefined);
		expect(labels).toEqual(DELACOUR_DEFAULT_LABELS.carousel);
	});

	test("the defaults are never mutated", () => {
		resolveLabels("kpi", { kpi: { up: "Hausse" } }, { down: "Baisse" });
		expect(DELACOUR_DEFAULT_LABELS.kpi.up).toBe("Up");
		expect(DELACOUR_DEFAULT_LABELS.kpi.down).toBe("Down");
	});
});

describe("mergeLabelOverrides", () => {
	test("an inner provider overrides an outer one per key, and keeps the rest", () => {
		const outer: DelacourLabelOverrides = {
			pagination: { next: "Suivant", previous: "Précédent" },
			kpi: { up: "Hausse" },
		};
		const inner: DelacourLabelOverrides = { pagination: { next: "Weiter", previous: undefined } };
		const merged = mergeLabelOverrides(outer, inner);
		expect(merged.pagination?.next).toBe("Weiter");
		expect(merged.pagination?.previous).toBe("Précédent");
		expect(merged.kpi?.up).toBe("Hausse");
	});

	test("an absent inner map returns the outer one unchanged", () => {
		const outer: DelacourLabelOverrides = { kpi: { up: "Hausse" } };
		expect(mergeLabelOverrides(outer, undefined)).toBe(outer);
	});
});

describe("areLabelsShallowEqual", () => {
	const page = (n: number): string => `Seite ${n}`;

	test("two literals with the same keys and values are equal", () => {
		expect(areLabelsShallowEqual({ next: "Weiter", page }, { next: "Weiter", page })).toBe(true);
	});

	test("a changed value is not equal", () => {
		expect(areLabelsShallowEqual({ next: "Weiter" }, { next: "Suivant" })).toBe(false);
	});

	test("a new function is not equal, even with the same body", () => {
		expect(areLabelsShallowEqual({ page }, { page: (n: number) => `Seite ${n}` })).toBe(false);
	});

	test("an added or removed key is not equal", () => {
		expect(areLabelsShallowEqual({ next: "Weiter" }, { next: "Weiter", previous: "Zurück" })).toBe(false);
		expect(areLabelsShallowEqual({ next: "Weiter", previous: "Zurück" }, { next: "Weiter" })).toBe(false);
	});

	test("undefined against undefined is equal; against an object it is not", () => {
		expect(areLabelsShallowEqual(undefined, undefined)).toBe(true);
		expect(areLabelsShallowEqual(undefined, {})).toBe(false);
		expect(areLabelsShallowEqual({}, undefined)).toBe(false);
	});
});
