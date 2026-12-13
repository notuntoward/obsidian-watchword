import { Plugin } from "obsidian";
import { VideoController } from "./video/videoController";
import { DEFAULT_SETTINGS, readSettings, type WatchwordSettings } from "./settings";
import { WatchwordSettingTab } from "./settingsTab";
import { TRANSCRIPT_VIEW_TYPE, TranscriptView } from "./litNote/transcriptView";
import { registerWatchwordPeeks } from "./peek/register";

export type { WatchwordSettings };

const FRAME_PENDING_CLASS = "perplexity-saver-frame-pending";

export default class WatchwordPlugin extends Plugin {
	settings: WatchwordSettings = { ...DEFAULT_SETTINGS, videoPlayback: {}, videoWorkspaces: {} };
	readonly video = new VideoController(this);
	private framePendingBody: HTMLElement | null = null;

	async onload(): Promise<void> {
		await this.loadSettings();
		const body = this.app.workspace.containerEl.ownerDocument.body;
		body.addClass(FRAME_PENDING_CLASS);
		this.framePendingBody = body;
		this.app.workspace.onLayoutReady(() => {
			body.removeClass(FRAME_PENDING_CLASS);
			this.framePendingBody = null;
		});
		this.video.registerEditorFeatures();
		this.video.registerViews();
		registerWatchwordPeeks(this, {
			transcriptHeading: () => this.settings.transcriptHeading,
			openTimestamp: (videoId, seconds, target, modifier) =>
				this.video.openTimestampLink(videoId, seconds, target, modifier),
		});
		this.registerEvent(
			this.app.vault.on("rename", (file, oldPath) => {
				this.video.renameNote(oldPath, file.path);
			})
		);
		this.registerEvent(
			this.app.vault.on("delete", (file) => {
				this.video.forgetNote(file.path);
			})
		);
		this.addSettingTab(new WatchwordSettingTab(this.app, this));
	}

	onunload(): void {
		this.framePendingBody?.removeClass(FRAME_PENDING_CLASS);
		this.video.dispose();
	}

	async loadSettings(): Promise<void> {
		this.settings = readSettings(await this.loadData());
	}

	async saveSettings(): Promise<void> {
		await this.saveData(this.settings);
		this.video.refreshSettings();
	}

	applyTranscriptHeading(): void {
		for (const leaf of this.app.workspace.getLeavesOfType(TRANSCRIPT_VIEW_TYPE)) {
			if (leaf.view instanceof TranscriptView) void leaf.view.reload();
		}
	}
}
