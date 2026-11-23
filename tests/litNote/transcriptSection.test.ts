import { describe, expect, it } from "vitest";
import { parseStoredTranscript, prepareTranscript } from "commons/youtube";
import { transcriptRows } from "../../src/litNote/transcriptView";
const URL = "https://www.youtube.com/watch?v=dQw4w9WgXcQ";


describe("transcriptRows", () => {
	it("reads language annotations without including them in caption text or timing fingerprints", () => {
		const plain = '[0:00](https://youtu.be/abcdefghijk?t=0 "0-5") Bonjour. Au revoir.\n';
		const known = parseStoredTranscript("<!-- saver-transcript-language: fr-FR -->\n" + plain);
		expect(known[0].language).toBe("fr-FR");
		expect(known[0].text).toBe("Bonjour. Au revoir.");
		expect(prepareTranscript(known).hash).toBe(prepareTranscript(parseStoredTranscript(plain)).hash);
		const conflict = parseStoredTranscript(plain + "<!-- saver-transcript-language: en -->\n<!-- saver-transcript-language: fr -->");
		expect(conflict[0].language).toBeUndefined();
		expect(conflict[0].text).toBe(known[0].text);
		const invalid = parseStoredTranscript(plain + "<!-- saver-transcript-language: not a locale -->");
		expect(invalid[0].language).toBeUndefined();
		expect(invalid[0].text).toBe(known[0].text);
	});

	it("groups intact caption cues when punctuation supplies no sentence boundaries", () => {
		const cues = Array.from({ length: 30 }, (_, i) => ({
			startSec: i * 2, url: `https://youtu.be/abcdefghijk?t=${i * 2}`, text: "bonjour tout le monde sans ponctuation",
			language: "fr",
		}));
		const rows = transcriptRows(cues, "readable-paragraphs");
		expect(rows).toHaveLength(cues.length);
		expect(rows.filter((row) => row.paragraphStart).length).toBeGreaterThan(1);
		expect(rows.map(({ text, startSec, url }) => ({ text, startSec, url }))).toEqual(cues.map(({ language: _language, ...cue }) => cue));
	});

	it("splits marked turns even within a sentence, without changing original captions", () => {
		const cues = [
			{ startSec: 0, url: `${URL}&t=0`, text: "We can do it. >> [clears throat] >> She too is private." },
			{ startSec: 10, url: `${URL}&t=10`, text: "Obviously I think >> your Grand Theft Auto? >> Yeah, exactly." },
		];
		const sentences = transcriptRows(cues, "sentences");
		expect(sentences.map((row) => row.text)).toEqual([
			"We can do it.", "[clears throat]", "She too is private.",
			"Obviously I think", "your Grand Theft Auto?", "Yeah, exactly.",
		]);
		expect(sentences.map((row) => !!row.captionTurn)).toEqual([false, true, true, false, true, true]);
		expect(sentences.filter((row) => row.captionTurn).every((row) => row.timingUncertain)).toBe(true);
		const paragraphs = transcriptRows(cues, "readable-paragraphs");
		expect(paragraphs.filter((row) => row.captionTurn).every((row) => row.paragraphStart)).toBe(true);
		expect(transcriptRows(cues, "lines").map((row) => row.text)).toEqual(cues.map((cue) => cue.text));
	});

	it("uses cue or word timing at a turn and leaves code-like shifts alone", () => {
		const cues = [
			{ startSec: 0, url: `${URL}&t=0`, text: "An answer >> another answer." },
			{ startSec: 10, url: `${URL}&t=10`, text: ">> New speaker." },
			{ startSec: 20, url: `${URL}&t=20`, text: "Use `x >> 2`." },
			{ startSec: 30, url: `${URL}&t=30`, text: "a >> b." },
			{ startSec: 40, url: `${URL}&t=40`, text: ">> 2024 was memorable." },
		];
		const prepared = prepareTranscript(cues);
		const words = prepared.words.map((word) => word.text === "another" ? [3, 3.5, 1] as [number, number, number] : null);
		const alignment = { sourceHash: prepared.hash, videoId: "dQw4w9WgXcQ", words, wordSources: words.map(() => "unmatched" as const) };
		const rows = transcriptRows(cues, "sentences", alignment);
		const inner = rows.find((row) => row.text === "another answer.")!;
		expect(inner).toMatchObject({ startSec: 3, timingUncertain: false, captionTurn: true });
		const cue = rows.find((row) => row.text === "New speaker.")!;
		expect(cue).toMatchObject({ startSec: 10, timingUncertain: false, captionTurn: true });
		expect(rows.map((row) => row.text).join(" ")).toContain("Use `x >> 2`. a >> b.");
		expect(rows.at(-1)).toMatchObject({ text: "2024 was memorable.", captionTurn: true });
	});

	it("carries a marker-only caption to the next caption and leaves triple chevrons intact", () => {
		const cues = [
			{ startSec: 0, url: `${URL}&t=0`, text: "Earlier words" },
			{ startSec: 2, url: `${URL}&t=2`, text: ">>" },
			{ startSec: 3, url: `${URL}&t=3`, text: "Next speaker" },
			{ startSec: 4, url: `${URL}&t=4`, text: ">>> All together" },
		];
		const rows = transcriptRows(cues, "readable-paragraphs");
		expect(rows.map((row) => row.text)).toEqual(["Earlier words", "Next speaker", ">>> All together"]);
		expect(rows[1]).toMatchObject({ captionTurn: true, paragraphStart: true, startSec: 3 });
		expect(rows[2].captionTurn).toBeUndefined();
	});

	const lines = Array.from({ length: 10 }, (_, i) => ({
		startSec: i * 12,
		url: `${URL}&t=${i * 12}`,
		text: i === 4 ? `sentence ${i}.` : `words ${i}`,
	}));

	it("preserves stored lines and includes source offsets in lines mode", () => {
		const starts = [0, 8, 16, 24, 32, 44, 52, 60, 68, 76];
		expect(transcriptRows(lines, "lines")).toEqual(lines.map((line, i) => ({ ...line, sourceStart: starts[i] })));
	});

	it("groups lines into timestamped paragraphs in paragraphs mode", () => {
		const rows = transcriptRows(lines, "paragraphs");
		// Line 4 ends at 60s, exactly at the cap, so the first paragraph ends there.
		expect(rows.map((r) => r.startSec)).toEqual([0, 60]);
		expect(rows[0].text).toBe("words 0 words 1 words 2 words 3 sentence 4.");
		expect(rows[1].url).toBe(`${URL}&t=60`);
	});
});
