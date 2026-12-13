import { MarkdownView } from "obsidian";
import {
	activeSourceView,
	cursorAnchorElement,
	openNativeHoverPreview,
	type KeyboardPeekContext,
	type KeyboardPeekSession,
	type KeyboardPeekTarget,
} from "commons/keyboard-peek";
import { screenshotAtCursor, type ScreenshotAtCursor } from "./screenshotLink";
import type { WatchwordPeekOptions } from "./timestampPeek";

const PROVIDER_PRIORITY = 0;

export interface ScreenshotPeekData extends ScreenshotAtCursor {
	filePath: string;
}

function screenshotInView(context: KeyboardPeekContext): { view: MarkdownView; target: KeyboardPeekTarget<ScreenshotPeekData> } | null {
	const view = activeSourceView(context, MarkdownView);
	if (!view?.file) return null;
	const cursor = view.editor.getCursor();
	const found = screenshotAtCursor(view.editor.getValue().split("\n"), cursor.line, cursor.ch);
	if (!found) return null;
	return {
		view,
		target: {
			key: `screenshot:${view.file.path}:${cursor.line}:${found.linktext}`,
			data: { ...found, filePath: view.file.path },
		},
	};
}

/** Peek a Watchword screenshot embed with Obsidian's native image preview; Enter opens its paired timestamp. */
export function createScreenshotPeekProvider(options: WatchwordPeekOptions) {
	return {
		priority: PROVIDER_PRIORITY,
		findTarget(context: KeyboardPeekContext): KeyboardPeekTarget<ScreenshotPeekData> | null {
			return screenshotInView(context)?.target ?? null;
		},
		open(target: KeyboardPeekTarget<ScreenshotPeekData>, context: KeyboardPeekContext): KeyboardPeekSession | null {
			const found = screenshotInView(context);
			if (!found || found.target.key !== target.key) return null;
			const { view } = found;
			const data = target.data;
			const doc = view.containerEl.ownerDocument;
			const win = doc.defaultView;
			if (!win) return null;
			const targetEl = cursorAnchorElement(view);
			if (!targetEl) return null;
			const videoId = data.videoId;
			const openTimestamp = options.openTimestamp;
			return openNativeHoverPreview({
				app: context.app,
				view,
				win,
				linktext: data.linktext,
				targetEl,
				openTarget: videoId && openTimestamp
					? (newLeaf: boolean) => openTimestamp(videoId, data.seconds, view.containerEl, newLeaf)
					: undefined,
			});
		},
	};
}
