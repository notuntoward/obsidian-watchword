import { describe, expect, it } from "vitest";
import { headingsFromText } from "commons/youtube";
import {
	cuesForVideo,
	excerptForNote,
	selectCueWindow,
} from "../../src/peek/transcriptExcerpt";
import type { StoredTranscriptCue } from "commons/youtube";

const VIDEO = "dQw4w9WgXcQ";

function cue(seconds: number, text: string, url?: string): StoredTranscriptCue {
	return { startSec: seconds, endSec: seconds + 5, url: url ?? `https://youtu.be/${VIDEO}?t=${Math.floor(seconds)}`, text };
}

function note(timestamps: number[]): string {
	const lines = ["# Note", "", "## Transcript", ""];
	for (const t of timestamps) lines.push(`[${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}](https://youtu.be/${VIDEO}?t=${t}) cue at ${t}`);
	return lines.join("\n");
}

describe("selectCueWindow", () => {
	const cues = Array.from({ length: 21 }, (_, i) => cue(i * 10, `t=${i * 10}`));

	it("centres the window on the active cue", () => {
		const window_ = selectCueWindow(cues, 85);
		expect(window_.cues.map((c) => c.startSec)).toEqual([20, 30, 40, 50, 60, 70, 80, 90, 100, 110, 120, 130, 140, 150, 160, 170, 180]);
		expect(window_.activeIndex).toBe(6); // cue at 80
		expect(window_.hasMoreBefore).toBe(true);
		expect(window_.hasMoreAfter).toBe(true);
	});

	it("highlights no cue when t is before the first cue", () => {
		const window_ = selectCueWindow(cues, -5);
		expect(window_.activeIndex).toBe(-1);
		expect(window_.cues[0].startSec).toBe(0);
	});

	it("clamps the window at the end of the transcript", () => {
		const window_ = selectCueWindow(cues, 1000);
		expect(window_.cues[window_.cues.length - 1].startSec).toBe(200);
		expect(window_.activeIndex).toBe(window_.cues.length - 1);
		expect(window_.hasMoreAfter).toBe(false);
		expect(window_.hasMoreBefore).toBe(true);
	});

	it("handles an empty transcript", () => {
		const window_ = selectCueWindow([], 42);
		expect(window_).toEqual({ cues: [], activeIndex: -1, hasMoreBefore: false, hasMoreAfter: false, total: 0 });
	});
});

describe("cuesForVideo", () => {
	it("keeps cues for the requested video and drops others", () => {
		const cues = [cue(0, "a"), cue(5, "b", "https://youtu.be/otherVideo1?t=5"), cue(10, "c")];
		const kept = cuesForVideo(cues, VIDEO);
		expect(kept?.map((c) => c.text)).toEqual(["a", "c"]);
	});

	it("returns null when every parsed cue belongs to another video", () => {
		const cues = [cue(0, "a", "https://youtu.be/otherVideo1?t=0")];
		expect(cuesForVideo(cues, VIDEO)).toBeNull();
	});

	it("keeps unparseable legacy cues and drops foreign parsed ones", () => {
		const cues = [cue(0, "keep", "ftp://example.invalid/x"), cue(5, "drop", "https://youtu.be/otherVideo1?t=5")];
		expect(cuesForVideo(cues, VIDEO)).toBeNull();
		const legacyOnly = [cue(0, "keep", "ftp://example.invalid/x")];
		expect(cuesForVideo(legacyOnly, VIDEO)?.map((c) => c.text)).toEqual(["keep"]);
	});
});

describe("excerptForNote", () => {
	const content = note([5, 30, 60, 120]);
	const headings = headingsFromText(content);

	it("returns the window around t for the matching video", () => {
		const result = excerptForNote(content, headings, "Transcript", VIDEO, 65);
		expect(result.kind).toBe("cues");
		if (result.kind !== "cues") return;
		expect(result.excerpt.cues.map((c) => c.startSec)).toEqual([5, 30, 60, 120]);
		expect(result.excerpt.activeIndex).toBe(2);
	});

	it("reports no-transcript when the note has no transcript section", () => {
		expect(excerptForNote("# Just a note\n", headingsFromText("# Just a note\n"), "Transcript", VIDEO, 0).kind).toBe("no-transcript");
	});

	it("reports other-video when the transcript belongs to a different video", () => {
		const other = note([5, 30]);
		const headings2 = headingsFromText(other);
		expect(excerptForNote(other, headings2, "Transcript", "zzzzzzzzzzz", 5).kind).toBe("other-video");
	});

	it("returns an empty cue list when the transcript section has no cues", () => {
		const empty = "# Note\n\n## Transcript\n\nnothing here\n";
		const result = excerptForNote(empty, headingsFromText(empty), "Transcript", VIDEO, 0);
		expect(result.kind).toBe("no-transcript");
	});
});
