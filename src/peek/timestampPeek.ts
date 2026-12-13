import { MarkdownView, TFile, type App } from "obsidian";
import type { EditorView } from "@codemirror/view";
import {
	activeSourceView,
	createHoverPopoverSession,
	sourceEditorView,
	createPeekHeader,
	type HoverPopoverHandle,
	type KeyboardPeekContext,
	type KeyboardPeekSession,
	type KeyboardPeekTarget,
} from "commons/keyboard-peek";
import { formatClock, linkUrlAt, parseYouTubeUrl } from "commons/youtube";
import { excerptForNote, type TranscriptExcerpt } from "./transcriptExcerpt";
import { findScreenshotEmbed } from "./screenshotLink";

const PROVIDER_PRIORITY = 0;
const POPOVER_WIDTH = 400;
const VIEWPORT_MARGIN = 8;
const FALLBACK_TOP = 64;

export interface TimestampPeekData {
	videoId: string;
	seconds: number;
	filePath: string;
	/** Zero-based line of the link, used to locate a paired screenshot. */
	line: number;
}

/** The timestamp link at the caret, if any. Selection must be empty; reading mode is not supported. */
export function timestampAtCursor(view: EditorView): { videoId: string; seconds: number; line: number } | null {
	if (view.composing || view.state.selection.ranges.length !== 1 || !view.state.selection.main.empty) {
		return null;
	}
	const head = view.state.selection.main.head;
	const line = view.state.doc.lineAt(head);
	const url = linkUrlAt(line.text, head - line.from);
	const parsed = url ? parseYouTubeUrl(url) : null;
	if (!parsed || parsed.seconds === null) return null;
	return { videoId: parsed.videoId, seconds: parsed.seconds, line: line.number - 1 };
}

function peekViewAt(context: KeyboardPeekContext): { view: MarkdownView; cm: EditorView } | null {
	const view = activeSourceView(context, MarkdownView);
	if (!view?.file) return null;
	const cm = sourceEditorView(view);
	return cm ? { view, cm } : null;
}

/** Scroll the transcript so the active cue is centred. Offsets are taken inside the transcript, so popover chrome (the image) does not skew them. */
function centerActiveCue(transcript: HTMLElement): void {
	const active = transcript.querySelector<HTMLElement>(".watchword-peek-cue.is-active");
	if (!active) return;
	const rowTop = active.getBoundingClientRect().top - transcript.getBoundingClientRect().top + transcript.scrollTop;
	transcript.scrollTop = Math.max(0, rowTop - transcript.clientHeight / 2 + active.offsetHeight / 2);
}

function resolveAnchorRect(cm: EditorView, head: number): { top: number; left: number; bottom: number } | null {
	try {
		const rect = cm.coordsAtPos(head);
		if (rect) return { top: rect.top, left: rect.left, bottom: rect.bottom };
	} catch {
		// Fall through to the content-box fallback.
	}
	const box = cm.dom.getBoundingClientRect();
	return { top: box.top, left: box.left, bottom: box.top + 24 };
}

function positionPopover(
	root: HTMLElement,
	anchor: { top: number; left: number; bottom: number },
	win: Window,
): void {
	const width = Math.min(POPOVER_WIDTH, Math.max(200, win.innerWidth - VIEWPORT_MARGIN * 2));
	root.style.width = `${width}px`;
	const left = Math.min(
		Math.max(VIEWPORT_MARGIN, anchor.left),
		Math.max(VIEWPORT_MARGIN, win.innerWidth - width - VIEWPORT_MARGIN),
	);
	const estimatedHeight = Math.min(360, Math.round(win.innerHeight * 0.6));
	let top = anchor.bottom + 6;
	if (top + estimatedHeight > win.innerHeight - VIEWPORT_MARGIN) {
		top = Math.max(VIEWPORT_MARGIN, anchor.top - estimatedHeight - 6);
	}
	root.style.left = `${Math.round(left)}px`;
	root.style.top = `${Math.round(top)}px`;
}

function renderCueRow(
	doc: Document,
	cue: { startSec: number; text: string },
	active: boolean,
): HTMLElement {
	const row = doc.createElement("div");
	row.className = active ? "watchword-peek-cue is-active" : "watchword-peek-cue";
	const time = doc.createElement("span");
	time.className = "watchword-peek-cue-time";
	time.textContent = formatClock(cue.startSec);
	const text = doc.createElement("span");
	text.className = "watchword-peek-cue-text";
	text.textContent = cue.text;
	row.append(time, text);
	return row;
}

function renderEmpty(container: HTMLElement, message: string): void {
	container.empty();
	const row = container.ownerDocument.createElement("div");
	row.className = "watchword-peek-empty";
	row.textContent = message;
	container.appendChild(row);
}

export interface WatchwordPeekOptions {
	/** Live read of the configured transcript heading. */
	transcriptHeading: () => string;
	/**
	 * Open the timestamp the way a click on the link would. When omitted, Enter and
	 * Mod+Enter do nothing. `modifier` is true for Mod+Enter (mirrors Ctrl/Cmd+click).
	 */
	openTimestamp?: (videoId: string, seconds: number, target: Element, modifier: boolean) => void;
}

export function createTimestampPeekProvider(options: WatchwordPeekOptions) {
	return {
		priority: PROVIDER_PRIORITY,
		findTarget(context: KeyboardPeekContext): KeyboardPeekTarget<TimestampPeekData> | null {
			const found = peekViewAt(context);
			if (!found) return null;
			const hit = timestampAtCursor(found.cm);
			if (!hit) return null;
			const file = found.view.file;
			if (!file) return null;
			return {
				key: `watchword:${file.path}:${hit.line}:${hit.videoId}@${Math.floor(hit.seconds)}`,
				data: { videoId: hit.videoId, seconds: hit.seconds, filePath: file.path, line: hit.line },
			};
		},
		open(
			target: KeyboardPeekTarget<TimestampPeekData>,
			context: KeyboardPeekContext,
		): KeyboardPeekSession | null {
			const { app } = context;
			const found = peekViewAt(context);
			if (!found) return null;
			const hit = timestampAtCursor(found.cm);
			if (!hit) return null;
			const data = target.data;
			if (hit.videoId !== data.videoId || Math.floor(hit.seconds) !== Math.floor(data.seconds)) return null;
			const file = found.view.file;
			if (!file || file.path !== data.filePath) return null;
			const win = context.window;
			const doc = win.document;

			const root = doc.createElement("div");
			root.className = "watchword-peek";
			root.setAttribute("role", "dialog");
			root.setAttribute("aria-label", `Timestamp ${formatClock(data.seconds)}`);
			const { header, hintHost, title } = createPeekHeader(doc, {
				title: formatClock(data.seconds),
				label: `Timestamp ${formatClock(data.seconds)}`,
			});
			title.title = file.path;
			const transcript = doc.createElement("div");
			transcript.className = "watchword-peek-transcript";
			transcript.setAttribute("aria-label", "Transcript excerpt");
			const pending = doc.createElement("div");
			pending.className = "watchword-peek-empty";
			pending.textContent = "Loading transcript…";
			transcript.appendChild(pending);
			root.append(header, transcript);
			const anchor = resolveAnchorRect(found.cm, found.cm.state.selection.main.head);
			if (anchor) positionPopover(root, anchor, win);
			else root.style.top = `${FALLBACK_TOP}px`;
			doc.body.appendChild(root);

			let closed = false;
			const handle: HoverPopoverHandle = {
				getElement: () => (closed || !root.isConnected ? null : root),
				hide: () => {
					closed = true;
					root.remove();
				},
			};

			void fillPeek(app, root, transcript, file, data, () => closed || !root.isConnected, options.transcriptHeading);

			return createHoverPopoverSession({
				app,
				owner: win,
				popover: handle,
				surface: (element) => element.querySelector<HTMLElement>(".watchword-peek-transcript"),
				hintHost,
				...(options.openTimestamp
					? {
							openTarget: (newLeaf: boolean) =>
								options.openTimestamp?.(data.videoId, data.seconds, found.view.containerEl, newLeaf),
						}
					: {}),
			});
		},
	};
}

async function fillPeek(
	app: App,
	root: HTMLElement,
	transcript: HTMLElement,
	file: TFile,
	data: TimestampPeekData,
	isStale: () => boolean,
	heading: () => string,
): Promise<void> {
	let content: string;
	try {
		content = await app.vault.cachedRead(file);
	} catch {
		renderEmpty(transcript, "Could not read this note.");
		return;
	}
	if (isStale()) return;

	// The paired screenshot inserts before the transcript so the layout is stable even if the transcript fails.
	try {
		const lines = content.split("\n").map((line) => (line.endsWith("\r") ? line.slice(0, -1) : line));
		const shot = findScreenshotEmbed(lines, data.line, data.seconds);
		if (shot) {
			const resolved = app.metadataCache.getFirstLinkpathDest(shot, file.path);
			if (resolved instanceof TFile) {
				const img = root.ownerDocument.createElement("img");
				img.className = "watchword-peek-image";
				img.src = app.vault.getResourcePath(resolved);
				img.alt = `Screenshot at ${formatClock(data.seconds)}`;
				img.addEventListener("load", () => centerActiveCue(transcript));
				root.insertBefore(img, transcript);
			}
		}
	} catch {
		// A missing or unreadable screenshot never blocks the transcript.
	}
	if (isStale()) return;

	const headings = app.metadataCache.getFileCache(file)?.headings;
	let excerpt: TranscriptExcerpt;
	try {
		excerpt = excerptForNote(content, headings, heading(), data.videoId, data.seconds);
	} catch (error) {
		console.error("Watchword peek: could not read the transcript", error);
		renderEmpty(transcript, "Could not read the transcript.");
		return;
	}
	if (isStale()) return;

	if (excerpt.kind === "cues" && excerpt.excerpt.cues.length > 0) {
		transcript.empty();
		const doc = root.ownerDocument;
		excerpt.excerpt.cues.forEach((cue, index) => {
			transcript.appendChild(renderCueRow(doc, cue, index === excerpt.excerpt.activeIndex));
		});
		centerActiveCue(transcript);
		return;
	}
	if (excerpt.kind === "other-video") {
		renderEmpty(transcript, "This note’s transcript is for a different video.");
		return;
	}
	renderEmpty(transcript, "No transcript for this video.");
}
