import { describe, expect, it, vi } from "vitest";
import type { App } from "obsidian";
import WatchwordPlugin from "../src/main";
import { readSettings } from "../src/settings";
import { WatchwordSettingTab } from "../src/settingsTab";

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
	return { app, instance, adapter };
}

describe("independent Watchword settings", () => {
	it("loads existing settings without reading Saver or importing unrelated preferences", async () => {
		const { instance, adapter } = plugin();
		vi.spyOn(instance, "loadData").mockResolvedValue({
			saverSettingsImported: true,
			followTranscript: false,
		});
		await instance.loadSettings();
		expect(adapter.read).not.toHaveBeenCalled();
		expect(adapter.exists).not.toHaveBeenCalled();
		expect(instance.settings.followTranscript).toBe(false);
		expect(instance.settings).not.toHaveProperty("saverSettingsImported");
		expect(
			readSettings({ searchesFolder: "private", zoteroPort: 23119, captionWordTiming: false })
		).not.toHaveProperty("zoteroPort");
		expect(instance.settings).not.toHaveProperty("searchesFolder");
	});

	it("does not offer the Saver settings import", () => {
		const { app, instance } = plugin();
		const definitions = new WatchwordSettingTab(app, instance).getSettingDefinitions();
		expect(JSON.stringify(definitions)).not.toContain("Import video settings");
	});
});
