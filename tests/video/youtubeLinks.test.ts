import { describe, expect, it } from "vitest";
import {
	clampPan,
	screenshotClipboardText,
	screenshotFileName,
	compactNoteName,
	snipRect,
	zoomAt,
} from "../../src/video/youtubeLinks";
const ID = "dQw4w9WgXcQ";
describe("screenshot formatting", () => {
it("names screenshots safely and pairs the embed with a timestamp link", () => {
		const day = new Date(2026, 10, 6, 12, 30);
		expect(screenshotFileName('Talk: "AI" [part 1]', 65, day)).toBe("Talk AI part 1 2026-11-06 @1m05s.png");
		expect(screenshotFileName("", 5, day)).toBe("video 2026-11-06 @0m05s.png");
		expect(screenshotFileName("Lecture", 3725, new Date(2027, 0, 2))).toBe("Lecture 2027-01-02 @1h02m05s.png");
		expect(
			screenshotFileName("Feynman1964 - The Character of Physical Law, Lecture 1: The Law of Gravitation", 90, day)
		).toBe("Feynman1964 - The Character of Physical 2026-11-06 @1m30s.png");
		expect(compactNoteName("Supercalifragilisticexpialidocious".repeat(2), 20)).toBe("Supercalifragilistic");
		expect(compactNoteName("Alpha beta, gamma delta", 12)).toBe("Alpha beta");
		expect(screenshotClipboardText("![[a.png]]", ID, 65)).toBe(
			`![[a.png]]\n[1:05](https://www.youtube.com/watch?v=${ID}&t=65)`
		);
	});
});


describe("snipRect", () => {
	it("normalizes a drag in any direction and clamps it to the stage", () => {
		expect(snipRect(100, 80, 20, 10, 400, 200)).toEqual({ x: 20, y: 10, width: 80, height: 70 });
		expect(snipRect(350, 150, 500, -20, 400, 200)).toEqual({ x: 350, y: 0, width: 50, height: 150 });
	});

	it("treats a click or a sliver as the whole picture", () => {
		expect(snipRect(50, 50, 51, 52, 400, 200)).toBeNull();
		expect(snipRect(10, 10, 300, 12, 400, 200)).toBeNull();
	});
});


describe("zoom", () => {
	it("keeps the point under the pointer fixed while zooming", () => {
		const z = zoomAt({ zoom: 1, x: 0, y: 0 }, 2, 100, 50, 400, 200);
		expect(z).toEqual({ zoom: 2, x: -100, y: -50 });
		// The stage point (100, 50) maps back to the same picture point.
		expect((100 - z.x) / z.zoom).toBe(100);
	});

	it("clamps zoom and pan so the picture always covers the stage", () => {
		expect(zoomAt({ zoom: 1, x: 0, y: 0 }, 0.5, 10, 10, 400, 200)).toEqual({ zoom: 1, x: 0, y: 0 });
		expect(clampPan({ zoom: 2, x: 50, y: -999 }, 400, 200)).toEqual({ zoom: 2, x: 0, y: -200 });
		expect(zoomAt({ zoom: 5, x: 0, y: 0 }, 10, 0, 0, 400, 200).zoom).toBe(6);
	});
});
