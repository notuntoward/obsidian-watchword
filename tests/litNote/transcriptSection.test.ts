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
