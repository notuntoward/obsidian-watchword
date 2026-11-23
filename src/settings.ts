import { DEFAULT_TRANSCRIPT_HEADING, type TimestampCopyFormat } from "commons/youtube";
import { LINE_FLASH_DEFAULT_PROFILE, type LineFlashMode } from "commons/flash";
import type { TimestampClickAction } from "./video/timestampLinks";
import type { VideoViewerLocation, VideoToolbarCaptureAction } from "./video/videoView";
import type { TimestampListStyle } from "./video/noteInsertion";
import {
	isSavedVideoWorkspace,
	type PreferredVideoWorkspace,
	type SavedVideoWorkspace,
	type VideoPlaybackPosition,
} from "./video/workspaceLayout";
import type { TranscriptPanelLocation, TranscriptSearchSettings } from "./litNote/transcriptView";
import { parseTranscriptShortcut } from "./litNote/transcriptShortcuts";

export interface WatchwordSettings {
	saverSettingsImported: boolean;
	transcriptHeading: string;
	collapseTranscriptOnOpen: boolean;
	timestampClickAction: TimestampClickAction;
	videoViewerLocation: VideoViewerLocation;
	timestampCopyFormat: TimestampCopyFormat;
	timestampListStyle: TimestampListStyle;
	pausePlaybackOnMediaActions: boolean;
	showInsertionTarget: boolean;
	insertFlashMode: LineFlashMode | "off";
	insertFlashDuration: number;
	insertFlashSize: number;
	insertFlashUseThemeColors: boolean;
	insertFlashColorLight: string;
	insertFlashColorDark: string;
	videoToolbarCaptureAction: VideoToolbarCaptureAction;
	showYoutubeCaptions: boolean;
	videoNoteFocusIndicator: boolean;
	preferredVideoWorkspace: PreferredVideoWorkspace;
	videoPlayback: Record<string, VideoPlaybackPosition>;
	videoWorkspaces: Record<string, SavedVideoWorkspace>;
	transcriptPanelLocation: TranscriptPanelLocation;
	followTranscript: boolean;
	transcriptSearchBehavior: TranscriptSearchSettings["keyboard"];
	transcriptSearchMatching: TranscriptSearchSettings["matching"];
	transcriptSearchHighlights: TranscriptSearchSettings["highlights"];
	transcriptSearchForwardShortcut: string;
	transcriptSearchBackwardShortcut: string;
}

export const DEFAULT_SETTINGS: WatchwordSettings = {
	saverSettingsImported: false,
	transcriptHeading: DEFAULT_TRANSCRIPT_HEADING,
	collapseTranscriptOnOpen: true,
	timestampClickAction: "viewer",
	videoViewerLocation: "split",
	timestampCopyFormat: "link",
	timestampListStyle: "match",
	pausePlaybackOnMediaActions: true,
	showInsertionTarget: true,
	insertFlashMode: LINE_FLASH_DEFAULT_PROFILE.mode,
	insertFlashDuration: LINE_FLASH_DEFAULT_PROFILE.durationMs,
	insertFlashSize: LINE_FLASH_DEFAULT_PROFILE.sizeChars,
	insertFlashUseThemeColors: true,
	insertFlashColorLight: "#6496ff",
	insertFlashColorDark: "#6496ff",
	videoToolbarCaptureAction: "insert",
	showYoutubeCaptions: false,
	videoNoteFocusIndicator: true,
	preferredVideoWorkspace: "video",
	videoPlayback: {},
	videoWorkspaces: {},
	transcriptPanelLocation: "sidebar",
	followTranscript: true,
	transcriptSearchBehavior: "obsidian",
	transcriptSearchMatching: "all-words",
	transcriptSearchHighlights: "always",
	transcriptSearchForwardShortcut: "",
	transcriptSearchBackwardShortcut: "",
};

const choices: Record<string, readonly string[]> = {
	timestampClickAction: ["viewer", "browser"],
	videoViewerLocation: ["split", "window"],
	timestampCopyFormat: ["link", "unordered", "ordered", "task"],
	timestampListStyle: ["match", "link", "unordered", "ordered", "task"],
	insertFlashMode: ["off", "left", "right", "centered"],
	videoToolbarCaptureAction: ["insert", "copy"],
	preferredVideoWorkspace: ["video", "transcript", "both"],
	transcriptPanelLocation: ["sidebar", "viewer", "beside"],
	transcriptSearchBehavior: ["obsidian", "emacs"],
	transcriptSearchMatching: ["all-words", "phrase"],
	transcriptSearchHighlights: ["always", "on-demand", "off"],
};

function isRecord(value: unknown): value is Record<string, unknown> {
	return !!value && typeof value === "object" && !Array.isArray(value);
}

/** Read only Watchword's own keys; legacy Saver fields are never imported. */
export function readSettings(value: unknown): WatchwordSettings {
	if (value !== null && value !== undefined && !isRecord(value))
		throw new Error("Saved settings must be an object.");
	const stored = value ?? {};
	const settings: WatchwordSettings = {
		...DEFAULT_SETTINGS,
		videoPlayback: {},
		videoWorkspaces: {},
	};
	for (const [key, fallback] of Object.entries(DEFAULT_SETTINGS)) {
		if (!(key in stored)) continue;
		let saved = stored[key];
		if (key === "timestampCopyFormat" && saved === "list") saved = "unordered";
		if (key === "videoPlayback") {
			if (!isRecord(saved)) throw new Error("Invalid saved video playback positions.");
			for (const [file, position] of Object.entries(saved)) {
				if (
					!isRecord(position) ||
					typeof position.videoId !== "string" ||
					!position.videoId ||
					typeof position.seconds !== "number" ||
					!Number.isFinite(position.seconds) ||
					position.seconds < 0
				) {
					throw new Error(`Invalid saved video playback position for ${file}.`);
				}
				settings.videoPlayback[file] = {
					videoId: position.videoId,
					seconds: position.seconds,
				};
			}
		} else if (key === "videoWorkspaces") {
			if (!isRecord(saved)) throw new Error("Invalid saved video workspaces.");
			for (const [file, workspace] of Object.entries(saved)) {
				if (!isSavedVideoWorkspace(workspace))
					throw new Error(`Invalid saved video workspace for ${file}.`);
				settings.videoWorkspaces[file] = structuredClone(workspace);
			}
		} else {
			if (
				typeof saved !== typeof fallback ||
				(typeof saved === "number" && !Number.isFinite(saved)) ||
				(choices[key] && (typeof saved !== "string" || !choices[key].includes(saved)))
			) {
				throw new Error(`Invalid saved setting: ${key}.`);
			}
			if (key === "transcriptSearchForwardShortcut" || key === "transcriptSearchBackwardShortcut") {
				if (typeof saved !== "string") throw new Error(`Invalid saved setting: ${key}.`);
				parseTranscriptShortcut(saved);
			}
			Object.assign(settings, { [key]: saved });
		}
	}
	if (settings.transcriptSearchForwardShortcut && settings.transcriptSearchForwardShortcut === settings.transcriptSearchBackwardShortcut)
		throw new Error("Transcript search shortcuts must be different.");
	return settings;
}
