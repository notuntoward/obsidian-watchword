import { describe, expect, it } from "vitest";
import {
	baseName,
	imageEmbeds,
	findScreenshotEmbed,
	imageEmbedsInLine,
	pairedVideoId,
	parseScreenshotName,
	screenshotAtCursor,
	surroundingBlock,
} from "../../src/peek/screenshotLink";

describe("parseScreenshotName", () => {
	it("parses minutes and seconds", () => {
		expect(parseScreenshotName("Note 2026-12-13 @2m05s.png")).toEqual({ seconds: 125 });
	});
	it("parses hours", () => {
		expect(parseScreenshotName("Note 2026-12-13 @1h02m03s.jpeg")).toEqual({ seconds: 3723 });
	});
	it("rejects names without the pattern", () => {
		expect(parseScreenshotName("random photo.png")).toBeNull();
		expect(parseScreenshotName("Note @2m05s.txt")).toBeNull();
	});
});

describe("imageEmbedsInLine", () => {
	it("finds wiki embeds and strips aliases and fragments", () => {
		expect(imageEmbedsInLine("  ![[shots/My Shot.png|300]]")).toEqual(["shots/My Shot.png"]);
		expect(imageEmbedsInLine("![[shot.png#xywh=1,2,3,4]]")).toEqual(["shot.png"]);
	});
	it("finds markdown embeds, including angle-bracket destinations with spaces", () => {
		expect(imageEmbedsInLine('![alt](<my shots/shot.png> "title")')).toEqual(["my shots/shot.png"]);
		expect(imageEmbedsInLine("![alt](shot.png)")).toEqual(["shot.png"]);
	});
	it("ignores remote and non-image embeds", () => {
		expect(imageEmbedsInLine("![[https://example.com/x.png]]")).toEqual([]);
		expect(imageEmbedsInLine("![[note.md]]")).toEqual([]);
		expect(imageEmbedsInLine("![alt](https://example.com/x.png)")).toEqual([]);
	});
	it("returns multiple embeds in order", () => {
		expect(imageEmbedsInLine("![[a @1m00s.png]] and ![[b @2m00s.png]]")).toEqual(["a @1m00s.png", "b @2m00s.png"]);
	});
});

describe("surroundingBlock", () => {
	it("covers the list item around the index", () => {
		const lines = ["intro", "", "- [1:00](https://youtu.be/x?t=60):", "  ![[shot @1m00s.png]]", "- next"];
		expect(surroundingBlock(lines, 2)).toEqual({ start: 2, end: 3 });
	});
	it("covers a paragraph block", () => {
		const lines = ["before", "text with ![[shot @1m00s.png]]", "[1:00](https://youtu.be/x?t=60)", "", "after"];
		expect(surroundingBlock(lines, 2)).toEqual({ start: 0, end: 2 });
	});
});

describe("findScreenshotEmbed", () => {
	const linkLine = (t: number) => `- [${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}](https://youtu.be/dQw4w9WgXcQ?t=${t}):`;

	it("finds the embed inserted under the timestamp line", () => {
		const lines = [linkLine(125), "  ![[Note 2026-12-13 @2m05s.png]]"];
		expect(findScreenshotEmbed(lines, 0, 125)).toBe("Note 2026-12-13 @2m05s.png");
	});

	it("finds a markdown embed on the same line", () => {
		const lines = [`- ![shot](<Note 2026-12-13 @1h02m03s.png>) ${linkLine(3723)}`];
		expect(findScreenshotEmbed(lines, 0, 3723)).toBe("Note 2026-12-13 @1h02m03s.png");
	});

	it("finds the embed above the link in a pasted block", () => {
		const lines = ["![[Note 2026-12-13 @2m05s.png]]", "[2:05](https://youtu.be/dQw4w9WgXcQ?t=125)"];
		expect(findScreenshotEmbed(lines, 1, 125)).toBe("Note 2026-12-13 @2m05s.png");
	});

	it("rejects an embed whose screenshot time does not match the link", () => {
		const lines = [linkLine(125), "  ![[Note 2026-12-13 @5m05s.png]]"];
		expect(findScreenshotEmbed(lines, 0, 125)).toBeNull();
	});

	it("rejects non-screenshot image names", () => {
		const lines = [linkLine(125), "  ![[holiday.png]]"];
		expect(findScreenshotEmbed(lines, 0, 125)).toBeNull();
	});

	it("rejects embeds from a neighbouring block", () => {
		const lines = ["- ![[Note 2026-12-13 @2m05s.png]]", "", linkLine(125)];
		expect(findScreenshotEmbed(lines, 2, 125)).toBeNull();
	});

	it("handles an out-of-range line index", () => {
		expect(findScreenshotEmbed([], 0, 0)).toBeNull();
	});
});

describe("baseName", () => {
	it("splits on both separators", () => {
		expect(baseName("a/b/c.png")).toBe("c.png");
		expect(baseName("a\\b\\c.png")).toBe("c.png");
		expect(baseName("c.png")).toBe("c.png");
	});
});

describe("screenshotAtCursor", () => {
	const shot = "Note 2026-12-13 @2m05s.png";

	it("finds the embed under the caret with its paired video and time", () => {
		const lines = ["- [2:05](https://youtu.be/dQw4w9WgXcQ?t=125):", `  ![[${shot}]]`];
		expect(screenshotAtCursor(lines, 1, 6)).toEqual({ linktext: shot, seconds: 125, videoId: "dQw4w9WgXcQ" });
	});

	it("returns null with the caret outside the embed", () => {
		const lines = [`  ![[${shot}]] trailing`];
		expect(screenshotAtCursor(lines, 0, 0)).toBeNull();
		expect(screenshotAtCursor(lines, 0, 40)).toBeNull();
	});

	it("reports no paired video when the block has no matching timestamp", () => {
		const lines = [`- ![[${shot}]]`, "- [9:00](https://youtu.be/dQw4w9WgXcQ?t=540)"];
		expect(screenshotAtCursor(lines, 0, 4)).toEqual({ linktext: shot, seconds: 125, videoId: null });
	});

	it("ignores images that are not Watchword screenshots", () => {
		expect(screenshotAtCursor(["![[holiday.png]]"], 0, 4)).toBeNull();
	});

	it("ignores a bare timestamp that is not on the embed", () => {
		const lines = [`![[${shot}]] https://youtu.be/dQw4w9WgXcQ?t=125`];
		expect(screenshotAtCursor(lines, 0, 40)).toBeNull();
	});
});

describe("pairedVideoId", () => {
	it("pairs a bare YouTube URL with the same time in the block", () => {
		const lines = ["- watch https://youtu.be/dQw4w9WgXcQ?t=125", "  ![[Note @2m05s.png]]"];
		expect(pairedVideoId(lines, 1, 125)).toBe("dQw4w9WgXcQ");
	});

	it("returns null when no timestamp in the block matches", () => {
		expect(pairedVideoId(["plain text"], 0, 125)).toBeNull();
	});
});

describe("imageEmbeds positions", () => {
	it("reports the column span of each embed", () => {
		expect(imageEmbeds("x ![[a.png]] y")).toEqual([{ target: "a.png", start: 2, end: 12 }]);
	});
});
