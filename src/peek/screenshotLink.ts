/**
 * Watchword screenshot embeds and their pairing with timestamp links.
 *
 * Watchword's screenshot flow (`timestampedScreenshotItem`) inserts the embed
 * directly under the timestamp link in the same list item; the clipboard
 * fallback yields `![[image]]` on the line before the link. A screenshot is
 * only trusted when its file name carries Watchword's screenshot pattern
 * (`<note> <date> @<m>m<ss>s.png`, optionally with hours) and its encoded time
 * matches a YouTube timestamp in the same block, so unrelated images are never
 * previewed or paired. Link syntax comes from commons; only the image and
 * screenshot policy is defined here.
 */

import { detectLinkAtCursor, findLinks, parseLinkDestination, type LinkSyntax } from "commons/links";
import { findYouTubeLinks } from "commons/youtube";

const IMAGE_EXT = /\.(png|jpe?g|gif|webp|bmp|svg|avif)$/i;
const REMOTE = /^(?:https?:)?\/\/|^data:/i;
const SCREENSHOT_NAME = /@(?:(\d+)h)?(\d+)m(\d{1,2})s\.(?:png|jpe?g|gif|webp|bmp|svg|avif)$/i;
const LIST_MARKER = /^(\s*)(?:[-*+]|\d{1,9}[.)])\s/;

/** An image embed in a line: `target` is the local path, `start`/`end` the column span. */
export interface ImageEmbed {
	target: string;
	start: number;
	end: number;
}

/** A Watchword screenshot embed the caret sits on, with the timestamp and video it was taken at, when paired. */
export interface ScreenshotAtCursor {
	/** Link text to preview: the embed target as written, decoded. */
	linktext: string;
	seconds: number;
	/** The video of the timestamp link in the same block at the same time; null when none is paired. */
	videoId: string | null;
}

function isBlank(line: string): boolean {
	return /^\s*$/.test(line);
}

function indentWidth(line: string): number {
	const match = /^([ \t]*)/.exec(line);
	return match ? match[1].replace(/\t/g, "  ").length : 0;
}

/** The block of lines that travels with line `index`: its list item, or the paragraph it sits in. */
export function surroundingBlock(lines: string[], index: number): { start: number; end: number } {
	const marker = LIST_MARKER.exec(lines[index]);
	if (marker) {
		const indent = marker[1].length;
		const continuation = (line: string): boolean => !isBlank(line) && indentWidth(line) > indent;
		let start = index;
		while (start > 0 && continuation(lines[start - 1])) start--;
		let end = index;
		while (end + 1 < lines.length && continuation(lines[end + 1])) end++;
		return { start, end };
	}
	let start = index;
	while (start > 0 && !isBlank(lines[start - 1])) start--;
	let end = index;
	while (end + 1 < lines.length && !isBlank(lines[end + 1])) end++;
	return { start, end };
}

/** The local image path an embed points at, or null for a link, a remote or data URL, or a non-image. */
function localImageTarget(link: LinkSyntax): string | null {
	if (!link.isEmbed) return null;
	const { path } = parseLinkDestination(link);
	if (!path || REMOTE.test(path) || !IMAGE_EXT.test(path)) return null;
	return path;
}

/** Local image embeds in `line` with their column spans. Remote, data and non-image targets are excluded. */
export function imageEmbeds(line: string): ImageEmbed[] {
	const out: ImageEmbed[] = [];
	for (const span of findLinks(line)) {
		const target = localImageTarget(span.link);
		if (target) out.push({ target, start: span.start, end: span.end });
	}
	return out;
}

/** Local image targets embedded in `line`, in order of appearance. */
export function imageEmbedsInLine(line: string): string[] {
	return imageEmbeds(line).map((embed) => embed.target);
}

/** Basename after splitting on both path separators. */
export function baseName(path: string): string {
	const idx = Math.max(path.lastIndexOf("/"), path.lastIndexOf("\\"));
	return idx === -1 ? path : path.slice(idx + 1);
}

/** Seconds encoded in a Watchword screenshot file name, or null when the name is not one. */
export function parseScreenshotName(name: string): { seconds: number } | null {
	const match = SCREENSHOT_NAME.exec(name);
	if (!match) return null;
	const hours = match[1] ? Number(match[1]) : 0;
	const seconds = hours * 3600 + Number(match[2]) * 60 + Number(match[3]);
	return Number.isFinite(seconds) ? { seconds } : null;
}

/** The video of a YouTube timestamp in the block of `lines[lineIndex]` at `seconds`, or null. */
export function pairedVideoId(lines: string[], lineIndex: number, seconds: number): string | null {
	const { start, end } = surroundingBlock(lines, lineIndex);
	for (let i = start; i <= end; i++) {
		for (const link of findYouTubeLinks(lines[i])) {
			if (link.seconds !== null && Math.floor(link.seconds) === Math.floor(seconds)) return link.videoId;
		}
	}
	return null;
}

/**
 * The paired screenshot on `lines[lineIndex]`, or null. Only same-block embeds whose
 * file name carries the screenshot time matching `seconds` are accepted.
 */
export function findScreenshotEmbed(lines: string[], lineIndex: number, seconds: number): string | null {
	if (lineIndex < 0 || lineIndex >= lines.length) return null;
	const want = Math.floor(seconds);
	const { start, end } = surroundingBlock(lines, lineIndex);
	for (let i = start; i <= end; i++) {
		for (const embed of imageEmbeds(lines[i])) {
			const parsed = parseScreenshotName(baseName(embed.target));
			if (parsed && parsed.seconds === want) return embed.target;
		}
	}
	return null;
}

/**
 * The Watchword screenshot embed under the caret at (`line`, `ch`), with its paired
 * timestamp video, or null when the caret is not on a Watchword screenshot embed.
 */
export function screenshotAtCursor(lines: string[], line: number, ch: number): ScreenshotAtCursor | null {
	const text = lines[line];
	if (typeof text !== "string") return null;
	const hit = detectLinkAtCursor(text, ch);
	const target = hit ? localImageTarget(hit.link) : null;
	if (!target) return null;
	const parsed = parseScreenshotName(baseName(target));
	if (!parsed) return null;
	return { linktext: target, seconds: parsed.seconds, videoId: pairedVideoId(lines, line, parsed.seconds) };
}
