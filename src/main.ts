import { Notice, Plugin, normalizePath } from "obsidian";
import { VideoController } from "./video/videoController";
import { DEFAULT_SETTINGS, readSettings, type WatchwordSettings } from "./settings";
import { WatchwordSettingTab } from "./settingsTab";
import { TRANSCRIPT_VIEW_TYPE, TranscriptView } from "./litNote/transcriptView";
import { askNoteDecision } from "./litNote/decisionModal";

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
		this.addCommand({
			id: "import-saver-video-settings",
			name: "Import video settings from Perplexity Saver",
			callback: () => {
				void this.importSaverSettings();
			},
		});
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

	async importSaverSettings(): Promise<void> {
		try {
			if (this.settings.saverSettingsImported) {
				new Notice("Perplexity Saver video settings have already been imported.");
				return;
			}
			const file = normalizePath(
				`${this.app.vault.configDir}/plugins/perplexity-saver/data.json`
			);
			if (!(await this.app.vault.adapter.exists(file))) {
				throw new Error("Perplexity Saver's saved settings were not found in this vault.");
			}
			const saved: unknown = JSON.parse(await this.app.vault.adapter.read(file));
			const next = readSettings(saved);
			const choice = await askNoteDecision(
				this.app,
				"Import video preferences?",
				"Replace Watchword's video preferences, saved playback positions and viewing workspaces with Perplexity Saver's? Saver's settings and your notes will not be changed. Reassign video hotkeys to Watchword in Obsidian's Hotkeys settings.",
				[
					{ label: "Cancel", value: "cancel" },
					{ label: "Import", value: "import", cta: true },
				]
			);
			if (choice !== "import") return;
			next.saverSettingsImported = true;
			await this.saveData(next);
			this.settings = next;
			this.video.refreshSettings();
			this.applyTranscriptHeading();
			new Notice(
				"Imported video settings into Watchword. Reassign your video hotkeys in Settings → Hotkeys."
			);
		} catch (error: unknown) {
			console.error("Watchword: settings import failed", error);
			new Notice(
				`Could not import video settings: ${error instanceof Error ? error.message : String(error)}`
			);
		}
	}
}
