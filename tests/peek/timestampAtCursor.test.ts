// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { EditorState } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { timestampAtCursor } from "../../src/peek/timestampPeek";

function viewWithCursor(doc: string, pos: number): EditorView {
	const parent = document.createElement("div");
	document.body.appendChild(parent);
	const view = new EditorView({
		state: EditorState.create({ doc, selection: { anchor: pos, head: pos } }),
		parent,
	});
	return view;
}

const LINE = "see [2:05](https://youtu.be/dQw4w9WgXcQ?t=125) for this";

describe("timestampAtCursor", () => {
	it("detects a timestamp link under the caret", () => {
		const view = viewWithCursor(LINE, LINE.indexOf("2:05") + 2);
		expect(timestampAtCursor(view)).toEqual({ videoId: "dQw4w9WgXcQ", seconds: 125, line: 0 });
		view.destroy();
	});

	it("returns null outside the link", () => {
		const view = viewWithCursor(LINE, 1);
		expect(timestampAtCursor(view)).toBeNull();
		view.destroy();
	});

	it("returns null for a timestamp link without a time", () => {
		const line = "[video](https://youtu.be/dQw4w9WgXcQ)";
		const view = viewWithCursor(line, 5);
		expect(timestampAtCursor(view)).toBeNull();
		view.destroy();
	});

	it("returns null with a non-empty selection", () => {
		const parent = document.createElement("div");
		document.body.appendChild(parent);
		const view = new EditorView({
			state: EditorState.create({ doc: LINE, selection: { anchor: 5, head: 12 } }),
			parent,
		});
		expect(timestampAtCursor(view)).toBeNull();
		view.destroy();
	});

	it("detects bare timestamp URLs", () => {
		const line = "watch https://youtu.be/dQw4w9WgXcQ?t=90 now";
		const view = viewWithCursor(line, line.indexOf("youtu.be") + 3);
		expect(timestampAtCursor(view)?.seconds).toBe(90);
		view.destroy();
	});

	it("reports the zero-based line number", () => {
		const doc = `intro\n${LINE}`;
		const view = viewWithCursor(doc, doc.indexOf("2:05"));
		expect(timestampAtCursor(view)?.line).toBe(1);
		view.destroy();
	});
});
