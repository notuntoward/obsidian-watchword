import { beforeEach, describe, expect, it, vi } from "vitest";
import type { App } from "obsidian";
import WatchwordPlugin from "../src/main";
import { readSettings } from "../src/settings";
import { askNoteDecision } from "../src/litNote/decisionModal";
import { createdNotices } from "./__mocks__/obsidian";

vi.mock("../src/litNote/decisionModal", () => ({ askNoteDecision: vi.fn() }));

function plugin(saved: unknown = {}) {
	const adapter = {
		exists: vi.fn(async () => true),
		read: vi.fn(async () => JSON.stringify(saved)),
	};
	const app = {
		vault: { configDir: "custom-config", adapter },
		workspace: { getLeavesOfType: () => [] },
	} as unknown as App;
	const instance = new WatchwordPlugin(app, {
		id: "watchword",
		name: "Watchword",
		version: "0.1.0",
		minAppVersion: "1.14.0",
		author: "",
		description: "",
	});
	vi.spyOn(instance, "saveData").mockResolvedValue();
	vi.spyOn(instance.video, "refreshSettings").mockImplementation(() => {});
	return { instance, adapter };
}

beforeEach(() => {
	vi.restoreAllMocks();
	vi.mocked(askNoteDecision).mockReset().mockResolvedValue("import");
	createdNotices.length = 0;
});

describe("independent Watchword settings and explicit Saver migration", () => {
	it("loads without reading Saver or importing dialog and Zotero preferences", async () => {
		const { instance, adapter } = plugin();
		vi.spyOn(instance, "loadData").mockResolvedValue(null);
		await instance.loadSettings();
		expect(adapter.read).not.toHaveBeenCalled();
		expect(adapter.exists).not.toHaveBeenCalled();
		expect(instance.settings.saverSettingsImported).toBe(false);
		expect(
			readSettings({ searchesFolder: "private", zoteroPort: 23119, captionWordTiming: false })
		).not.toHaveProperty("zoteroPort");
		expect(instance.settings).not.toHaveProperty("searchesFolder");
	});

	it("imports video preferences and saved positions once, using the configured Obsidian directory", async () => {
		const { instance, adapter } = plugin({
			timestampCopyFormat: "list",
			followTranscript: false,
			videoPlayback: { "note.md": { videoId: "abcdefghijk", seconds: 42 } },
			videoWorkspaces: { "note.md": { videoId: "abcdefghijk", layout: "both" } },
			zoteroPort: 23119,
		});
		instance.settings.transcriptSearchForwardShortcut = "Ctrl+S";
		await instance.importSaverSettings();
		expect(adapter.read).toHaveBeenCalledExactlyOnceWith(
			"custom-config/plugins/perplexity-saver/data.json"
		);
		expect(instance.settings).toMatchObject({
			timestampCopyFormat: "unordered",
			followTranscript: false,
			videoPlayback: { "note.md": { seconds: 42 } },
			videoWorkspaces: { "note.md": { layout: "both" } },
			saverSettingsImported: true,
			transcriptSearchForwardShortcut: "Ctrl+S",
		});
		expect(instance.settings).not.toHaveProperty("zoteroPort");
		expect(instance.saveData).toHaveBeenCalledOnce();
		await instance.importSaverSettings();
		expect(adapter.read).toHaveBeenCalledOnce();
	});

	it("does not persist anything when import is cancelled", async () => {
		const { instance } = plugin({ followTranscript: false });
		vi.mocked(askNoteDecision).mockResolvedValue("cancel");
		const before = instance.settings;
		await instance.importSaverSettings();
		expect(instance.settings).toBe(before);
		expect(instance.saveData).not.toHaveBeenCalled();
	});

	it.each(["missing", "invalid-json", "invalid-setting", "save-failed"])(
		"reports %s and leaves current settings unchanged",
		async (failure) => {
			const { instance, adapter } = plugin(
				failure === "invalid-setting"
					? { followTranscript: "no" }
					: { followTranscript: false }
			);
			const error = vi.spyOn(console, "error").mockImplementation(() => {});
			if (failure === "missing") adapter.exists.mockResolvedValue(false);
			if (failure === "invalid-json") adapter.read.mockResolvedValue("{");
			if (failure === "save-failed")
				vi.mocked(instance.saveData).mockRejectedValue(new Error("Disk unavailable"));
			const before = instance.settings;
			await instance.importSaverSettings();
			expect(instance.settings).toBe(before);
			expect(error).toHaveBeenCalled();
			expect(createdNotices.at(-1)?.message).toContain("Could not import video settings");
		}
	);
});
