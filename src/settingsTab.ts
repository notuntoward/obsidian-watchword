import { App, Notice, PluginSettingTab, Scope, type SettingDefinitionItem, type SettingDefinitionRender } from "obsidian";
import { createLineFlashSettingsGroup } from "commons/flash";
import { DEFAULT_TRANSCRIPT_HEADING } from "commons/youtube";
import type WatchwordPlugin from "./main";
import {
	TRANSCRIPT_VIEW_TYPE,
	TranscriptView,
	TRANSCRIPT_LOCATIONS,
} from "./litNote/transcriptView";
import { insertionThemeFlashAppearance } from "./video/noteInsertion";
import { VIDEO_WORKSPACE_LABELS } from "./video/workspaceLayout";
import { parseTranscriptShortcut } from "./litNote/transcriptShortcuts";

export class WatchwordSettingTab extends PluginSettingTab {
	plugin: WatchwordPlugin;

	constructor(app: App, plugin: WatchwordPlugin) {
		super(app, plugin);
		this.plugin = plugin;
	}

	async setControlValue(key: string, value: unknown): Promise<void> {
		(this.plugin.settings as unknown as Record<string, unknown>)[key] = value;
		if (key === "transcriptHeading") this.plugin.applyTranscriptHeading();
		if (
			key === "transcriptSearchBehavior" ||
			key === "transcriptSearchMatching" ||
			key === "transcriptSearchHighlights" ||
			key === "transcriptSearchForwardShortcut" ||
			key === "transcriptSearchBackwardShortcut"
		) {
			for (const leaf of this.app.workspace.getLeavesOfType(TRANSCRIPT_VIEW_TYPE)) {
				if (leaf.view instanceof TranscriptView) leaf.view.refreshSearchSettings();
			}
		}
		await this.plugin.saveSettings();
		if (key === "insertFlashMode") this.update();
		else this.refreshDomState();
	}

	private shortcutSetting(direction: "forward" | "backward"): SettingDefinitionRender {
		const key = direction === "forward" ? "transcriptSearchForwardShortcut" : "transcriptSearchBackwardShortcut";
		const other = direction === "forward" ? "transcriptSearchBackwardShortcut" : "transcriptSearchForwardShortcut";
		return {
			name: `Transcript search ${direction === "forward" ? "forward" : "reverse"} shortcut`,
			desc: "Click the field and press a shortcut. It works only in the transcript pane and can reuse a note shortcut.",
			render: (setting) => {
				let cleanup = (): void => {};
				setting.addText((text) => {
					const input = text.inputEl;
					input.readOnly = true;
					input.setAttribute("aria-label", `Record transcript search ${direction} shortcut`);
					text.setValue(this.plugin.settings[key]).setPlaceholder("Unassigned");
					const scope = new Scope();
					const win = input.ownerDocument.defaultView;
					let active = false;
					let saving = false;
					const stop = (): void => {
						if (!active) return;
						active = false;
						this.app.keymap.popScope(scope);
					};
					const start = (): void => {
						if (active) return;
						active = true;
						this.app.keymap.pushScope(scope);
					};
					const save = async (value: string): Promise<void> => {
						if (saving) return;
						saving = true;
						const previous = this.plugin.settings[key];
						try {
							await this.setControlValue(key, value);
							text.setValue(value);
						} catch (error: unknown) {
							this.plugin.settings[key] = previous;
							for (const leaf of this.app.workspace.getLeavesOfType(TRANSCRIPT_VIEW_TYPE)) {
								if (leaf.view instanceof TranscriptView) leaf.view.refreshSearchSettings();
							}
							console.error("Watchword: could not save transcript shortcut", error);
							new Notice("Could not save transcript shortcut.");
						} finally {
							saving = false;
						}
					};
					scope.register(null, null, (event) => {
						if (event.key === "Tab" && !event.ctrlKey && !event.metaKey && !event.altKey) return true;
						if (event.key === "Escape" && !event.ctrlKey && !event.metaKey && !event.altKey && !event.shiftKey) {
							input.blur();
							return false;
						}
						if (saving || event.isComposing || ["Control", "Meta", "Alt", "Shift"].includes(event.key)) return false;
						const modifiers = [
							event.ctrlKey && "Ctrl",
							event.metaKey && "Meta",
							event.altKey && "Alt",
							event.shiftKey && "Shift",
						].filter((modifier): modifier is string => !!modifier);
						const value = [...modifiers, event.key.toUpperCase()].join("+");
						try {
							if (!parseTranscriptShortcut(value)) throw new Error("Press a shortcut to record it.");
							if (value === this.plugin.settings[other]) throw new Error("Forward and reverse shortcuts must be different.");
							void save(value);
						} catch (error: unknown) {
							new Notice(error instanceof Error ? error.message : String(error));
						}
						return false;
					});
					input.addEventListener("focus", start);
					input.addEventListener("blur", stop);
					const restore = (): void => {
						if (input.ownerDocument.activeElement === input) start();
					};
					win?.addEventListener("blur", stop);
					win?.addEventListener("focus", restore);
					win?.addEventListener("pagehide", stop);
					win?.addEventListener("unload", stop);
					setting.addExtraButton((button) => button.setIcon("x").setTooltip("Clear shortcut").onClick(() => {
						void save("");
					}));
					cleanup = (): void => {
						stop();
						input.removeEventListener("focus", start);
						input.removeEventListener("blur", stop);
						win?.removeEventListener("blur", stop);
						win?.removeEventListener("focus", restore);
						win?.removeEventListener("pagehide", stop);
						win?.removeEventListener("unload", stop);
					};
				});
				return () => cleanup();
			},
		};
	}

	getSettingDefinitions(): SettingDefinitionItem[] {
		return [
			{
				name: "Import video settings from Perplexity Saver",
				desc: "One-time import of video preferences, playback positions and saved workspaces. Notes, Saver settings and hotkeys are not changed.",
				render: (setting) => {
					setting.addButton((button) =>
						button
							.setButtonText("Import video settings")
							.setDisabled(this.plugin.settings.saverSettingsImported)
							.onClick(async () => {
								await this.plugin.importSaverSettings();
								this.update();
							})
					);
				},
			},
			{
				type: "group",
				heading: "YouTube transcripts",
				items: [
					{
						name: "Initial video workspace",
						desc: "Pane combination for a note with no saved viewing session. Timestamp links and Open or change workspace restore that note's last pane combination and geometry first. Picker choices do not change this initial default.",
						control: {
							type: "dropdown",
							key: "preferredVideoWorkspace",
							options: {
								video: VIDEO_WORKSPACE_LABELS.video,
								transcript: VIDEO_WORKSPACE_LABELS.transcript,
								both: VIDEO_WORKSPACE_LABELS.both,
							},
						},
					},
					{
						name: "Video note focus indicator",
						desc: "Mark the focused video or transcript pane, or its literature note while the player or transcript is visible. Unrelated notes are not marked.",
						control: {
							type: "toggle",
							key: "videoNoteFocusIndicator",
						},
					},
					{
						name: "Collapse transcript on open",
						desc: "Start each note with its transcript heading folded, in editing and reading view. Click the heading arrow to expand it; it stays open while you work.",
						control: {
							type: "toggle",
							key: "collapseTranscriptOnOpen",
						},
					},

					{
						name: "Transcript heading",
						desc: "Text of the heading that YouTube transcripts are stored under in literature notes, and that the transcript side panel reads. Leading '#' characters are ignored. Notes that still use the default 'Transcript' heading are also found, and so is a single section that is recognizably a Saver transcript under any other name. To rename older headings, run the command 'Transcript: rename other transcript headings to the current name'.",
						control: {
							type: "text",
							key: "transcriptHeading",
							placeholder: DEFAULT_TRANSCRIPT_HEADING,
						},
					},
				],
			},
			{
				type: "group",
				heading: "Transcript panel",
				items: [
					{
						name: "Search keyboard behavior",
						desc: "Emacs: Enter accepts and Escape cancels. Assign transcript-only shortcuts below, or use directional search commands in Settings → Hotkeys. Obsidian: Enter next; Shift+Enter previous; Escape accepts. Tab accepts without playing; Ctrl/Cmd+G cancels; Ctrl/Cmd+Enter plays.",
						control: {
							type: "dropdown",
							key: "transcriptSearchBehavior",
							options: { emacs: "Emacs-style", obsidian: "Obsidian-style (default)" },
						},
					},
					this.shortcutSetting("forward"),
					this.shortcutSetting("backward"),
					{
						name: "Transcript matching",
						desc: "All words matches each word in any order. Literal phrase requires the exact phrase. Both ignore case.",
						control: {
							type: "dropdown",
							key: "transcriptSearchMatching",
							options: {
								"all-words": "All words (default)",
								phrase: "Literal phrase",
							},
						},
					},
					{
						name: "Highlight all matches",
						desc: "Always highlights every matching row. On demand uses the search bar's highlighter button. Off highlights only the current match. Filtering is independent.",
						control: {
							type: "dropdown",
							key: "transcriptSearchHighlights",
							options: {
								always: "Always (default)",
								"on-demand": "On demand",
								off: "Off",
							},
						},
					},
					{
						name: "Initial transcript panel location",
						desc: "Placement when no saved workspace geometry is being restored. Use the transcript's below/beside icon or orientation toggle command to change the current note's layout without changing this initial default.",
						control: {
							type: "dropdown",
							key: "transcriptPanelLocation",
							options: TRANSCRIPT_LOCATIONS,
						},
					},
					{
						name: "Follow playback in transcript",
						desc: "While the video viewer plays, highlight the current line in the transcript panel and scroll to keep it in view. Scrolling stops for a few seconds after you scroll the panel yourself, and while a search is active.",
						control: {
							type: "toggle",
							key: "followTranscript",
						},
					},
				],
			},
			{
				type: "group",
				heading: "Video viewer",
				items: [
					{
						name: "Timestamp link click",
						desc: "Open this note's viewing workspace and play at the clicked time, or open the link in your browser. Existing media panes stay as arranged; otherwise the last workspace is restored, falling back to Initial video workspace. Ctrl/Cmd-click does the other.",
						control: {
							type: "dropdown",
							key: "timestampClickAction",
							options: {
								viewer: "Play in the note's video workspace (default)",
								browser: "Open in the browser",
							},
						},
					},
					{
						name: "Initial video viewer location",
						desc: "Placement when no saved workspace geometry is being restored. Reopening restores the note's saved placement; an already-open associated viewer is reused.",
						control: {
							type: "dropdown",
							key: "videoViewerLocation",
							options: {
								split: "Split next to the note (default)",
								window: "New window",
							},
						},
					},
					{
						name: "Toolbar screenshot action",
						desc: "Default click action for the camera. Right-click it or use its alternatives button for both destinations. Shift-click captures the whole picture. Timestamp insert and copy buttons are always explicit. Insert requires the associated note in editing view.",
						control: {
							type: "dropdown",
							key: "videoToolbarCaptureAction",
							options: {
								insert: "Insert into note (default)",
								copy: "Copy to clipboard",
							},
						},
					},
					{
						name: "Show YouTube captions",
						desc: "Show closed captions over the video picture. Off by default for clearer screenshots. Applies to open viewers without restarting playback. Separate from the transcript panel; cannot remove captions burned into the video.",
						control: { type: "toggle", key: "showYoutubeCaptions" },
					},
					{
						name: "Insert timestamp format",
						desc: "Format used by timestamp insertion commands and buttons. Match current list keeps the marker and follows ordered numbering. Unordered, ordered, and task start that list form; plain timestamp inserts only the link with no list marker or description suffix. Inserts never split text or steal sub-items. Unsafe blocks continue an adjacent list or get a new item immediately below, without crossing a heading. Properties, the transcript and the opening source area use the initial notes area. Ordinary Markdown notes do not require a callout or quote.",
						control: {
							type: "dropdown",
							key: "timestampListStyle",
							options: {
								match: "Match current list (default)",
								unordered: "Unordered list (-)",
								ordered: "Ordered list (1.)",
								task: "Task list (- [ ])",
								link: "Plain timestamp only",
							},
						},
					},
					{
						name: "Copy timestamp format",
						desc: "Format for timestamp copy commands and buttons, including transcript-row copy. Copy writes Markdown to the clipboard only; it does not insert into the note or move focus. The copied time is resolved like timestamp insertion: a selected transcript time when available, otherwise current playback. Link-only, unordered, ordered and task formats are available. List items end with a trailing space for a description. This setting does not affect insertion or screenshot copying.",
						control: {
							type: "dropdown",
							key: "timestampCopyFormat",
							options: {
								link: "Timestamp link only (default)",
								unordered: "Unordered list (-)",
								ordered: "Ordered list (1.)",
								task: "Task list (- [ ])",
							},
						},
					},
					{
						name: "Pause playback for timestamp and screenshot actions",
						desc: "On by default. Pause playback when a timestamp or screenshot is copied or inserted, and while selecting or capturing any screenshot. Turn off to let playback continue through these actions.",
						control: {
							type: "toggle",
							key: "pausePlaybackOnMediaActions",
						},
					},
				],
			},
			{
				type: "group",
				heading: "Insertion marking",
				items: [
					{
						name: "Show insertion target",
						desc: "Mark the safe insertion location while the associated note editor is unfocused. The marker does not change note text or move the cursor.",
						control: { type: "toggle", key: "showInsertionTarget" },
					},
				],
			},
			createLineFlashSettingsGroup(
				{
					heading: "Insertion flash",
					mode: {
						key: "insertFlashMode",
						aliases: ["Highlight inserted line", "Insertion flash direction"],
						desc: "Briefly highlight the note line where a timestamp or screenshot was inserted, so you can see where it went.",
					},
					duration: {
						key: "insertFlashDuration",
						aliases: ["Inserted line highlight duration"],
						disabled: () => this.plugin.settings.insertFlashMode === "off",
					},
					size: {
						key: "insertFlashSize",
						aliases: ["Inserted line highlight width", "Inserted line highlight size"],
						disabled: () => this.plugin.settings.insertFlashMode === "off",
					},
					colors: {
						desc: "Use Obsidian's accent color, or choose separate insertion-flash colors for light and dark themes.",
						disabled: () => this.plugin.settings.insertFlashMode === "off",
						themeFlash: insertionThemeFlashAppearance,
						useTheme: {
							get: () => this.plugin.settings.insertFlashUseThemeColors,
							set: (value) =>
								this.setControlValue("insertFlashUseThemeColors", value),
						},
						light: {
							get: () => this.plugin.settings.insertFlashColorLight,
							set: (value) => this.setControlValue("insertFlashColorLight", value),
						},
						dark: {
							get: () => this.plugin.settings.insertFlashColorDark,
							set: (value) => this.setControlValue("insertFlashColorDark", value),
						},
					},
				},
				this.containerEl?.ownerDocument
			),
		];
	}
}
