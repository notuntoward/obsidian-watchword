import type { HeadingCache } from "obsidian";
import {
	findTranscriptRange,
	parseStoredTranscript,
	parseYouTubeUrl,
	storedLinesToCues,
	type StoredTranscriptCue,
} from "commons/youtube";

export interface CueExcerpt {
	/** The window of cues to render, in note order. */
	cues: StoredTranscriptCue[];
	/** Index into `cues` of the cue active at `seconds`, or -1 when t falls before the first cue. */
	activeIndex: number;
	/** True when cues were dropped before the window. */
	hasMoreBefore: boolean;
	/** True when cues were dropped after the window. */
	hasMoreAfter: boolean;
	/** Number of cues for the video in total. */
	total: number;
}

/** How many cues to show before and after the active cue. */
export const EXCERPT_BEFORE = 6;
export const EXCERPT_AFTER = 10;

/**
 * Cues belonging to `videoId`. Unparseable cue URLs are kept (legacy notes);
 * when at least one cue names a (possibly different) video and none match,
 * the transcript belongs to another video and null is returned.
 */
export function cuesForVideo(cues: StoredTranscriptCue[], videoId: string): StoredTranscriptCue[] | null {
	let anyParseable = false;
	let anyMatch = false;
	const kept: StoredTranscriptCue[] = [];
	for (const cue of cues) {
		const parsed = cue.url ? parseYouTubeUrl(cue.url) : null;
		if (!parsed) {
			kept.push(cue);
			continue;
		}
		anyParseable = true;
		if (parsed.videoId === videoId) {
			anyMatch = true;
			kept.push(cue);
		}
	}
	if (anyParseable && !anyMatch) return null;
	return kept;
}

/** Window of cues around `seconds`; the cue active at `seconds` is the last one starting at or before it. */
export function selectCueWindow(
	cues: StoredTranscriptCue[],
	seconds: number,
	before: number = EXCERPT_BEFORE,
	after: number = EXCERPT_AFTER,
): CueExcerpt {
	if (cues.length === 0) {
		return { cues: [], activeIndex: -1, hasMoreBefore: false, hasMoreAfter: false, total: 0 };
	}
	let active = -1;
	for (let i = 0; i < cues.length; i++) {
		if (cues[i].startSec <= seconds) active = i;
		else break;
	}
	const anchor = active === -1 ? 0 : active;
	const start = Math.max(0, anchor - before);
	const end = Math.min(cues.length, anchor + after + 1);
	return {
		cues: cues.slice(start, end),
		activeIndex: active === -1 ? -1 : active - start,
		hasMoreBefore: start > 0,
		hasMoreAfter: end < cues.length,
		total: cues.length,
	};
}

export type TranscriptExcerpt =
	| { kind: "cues"; excerpt: CueExcerpt }
	| { kind: "no-transcript" }
	| { kind: "other-video" };

/**
 * Read the transcript section of `content` and return the cues around
 * `seconds` for `videoId`, or a discriminated failure. Pure apart from the
 * caller supplying the cached file text and heading cache.
 */
export function excerptForNote(
	content: string,
	headings: HeadingCache[] | undefined,
	headingName: string,
	videoId: string,
	seconds: number,
): TranscriptExcerpt {
	const range = findTranscriptRange(content, headings, headingName);
	if (!range) return { kind: "no-transcript" };
	const cues = storedLinesToCues(parseStoredTranscript(content.slice(range.start, range.end)));
	const forVideo = cuesForVideo(cues, videoId);
	if (!forVideo) return { kind: "other-video" };
	if (forVideo.length === 0) return { kind: "no-transcript" };
	return { kind: "cues", excerpt: selectCueWindow(forVideo, seconds) };
}
