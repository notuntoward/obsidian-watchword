// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { App, Setting, SettingDefinitionGroup, SettingGroup } from "obsidian";
import WatchwordPlugin from "../../src/main";
import { WatchwordSettingTab } from "../../src/settingsTab";
import { createdNotices } from "../__mocks__/obsidian";

const callbacks = vi.hoisted(() => [] as ((event: KeyboardEvent) => unknown)[]);

vi.mock("obsidian", async (original) => ({
	...(await original<Record<string, unknown>>()),
	Scope: class {
		register(_modifiers: unknown, _key: unknown, callback: (event: KeyboardEvent) => unknown): void {
			callbacks.push(callback);
		}
	},
}));

beforeEach(() => {
	callbacks.length = 0;
	createdNotices.length = 0;
});

describe("transcript shortcut recorder", () => {
	it.each([false, true])("records keys and releases its capture scope (popout=%s)", async (popout) => {
		const doc = popout ? document.implementation.createHTMLDocument() : document;
		if (popout) Object.defineProperty(doc, "defaultView", { value: window });
		const keymap = { pushScope: vi.fn(), popScope: vi.fn() };
		const app = { keymap, workspace: { getLeavesOfType: () => [] } } as unknown as App;
		const plugin = new WatchwordPlugin(app, { id: "watchword", name: "Watchword", version: "1", minAppVersion: "1.14.0", author: "", description: "" });
		vi.spyOn(plugin, "saveSettings").mockResolvedValue();
		const tab = new WatchwordSettingTab(app, plugin);
		vi.spyOn(tab, "refreshDomState").mockImplementation(() => {});
		const group = tab.getSettingDefinitions().find((item): item is SettingDefinitionGroup =>
			"type" in item && item.type === "group" && item.heading === "Transcript panel");
		const definition = group?.items?.find((item) => item.name === "Transcript search forward shortcut");
		expect(definition && "render" in definition && typeof definition.render === "function").toBe(true);
		if (!definition || !("render" in definition) || !definition.render) throw new Error("Missing recorder.");
		const input = doc.createElement("input");
		const clear = doc.createElement("button");
		const text = {
			inputEl: input,
			setValue(value: string) { input.value = value; return this; },
			setPlaceholder(value: string) { input.placeholder = value; return this; },
		};
		const button = {
			setIcon() { return this; },
			setTooltip() { return this; },
			onClick(callback: () => void) { clear.addEventListener("click", callback); return this; },
		};
		const setting = {
			addText(callback: (component: typeof text) => void) { callback(text); return this; },
			addExtraButton(callback: (component: typeof button) => void) { callback(button); return this; },
		} as unknown as Setting;
		const cleanup = definition.render(setting, {} as SettingGroup);
		expect(input.readOnly).toBe(true);
		input.dispatchEvent(new FocusEvent("focus"));
		expect(keymap.pushScope).toHaveBeenCalledOnce();
		expect(callbacks[0](new KeyboardEvent("keydown", { key: "Control", ctrlKey: true }))).toBe(false);
		expect(callbacks[0](new KeyboardEvent("keydown", { key: "s", ctrlKey: true }))).toBe(false);
		await vi.waitFor(() => expect(input.value).toBe("Ctrl+S"));
		expect(plugin.settings.transcriptSearchForwardShortcut).toBe("Ctrl+S");
		expect(plugin.saveSettings).toHaveBeenCalledOnce();
		plugin.settings.transcriptSearchBackwardShortcut = "Ctrl+R";
		callbacks[0](new KeyboardEvent("keydown", { key: "r", ctrlKey: true }));
		expect(createdNotices.at(-1)?.message).toContain("different");
		expect(plugin.settings.transcriptSearchForwardShortcut).toBe("Ctrl+S");
		callbacks[0](new KeyboardEvent("keydown", { key: "f", ctrlKey: true }));
		expect(createdNotices.at(-1)?.message).toContain("reserved");
		callbacks[0](new KeyboardEvent("keydown"));
		expect(createdNotices.at(-1)?.message).toContain("Press a shortcut");
		expect(plugin.settings.transcriptSearchForwardShortcut).toBe("Ctrl+S");
		expect(callbacks[0](new KeyboardEvent("keydown", { key: "Tab" }))).toBe(true);
		callbacks[0](new KeyboardEvent("keydown", { key: "S", ctrlKey: true, shiftKey: true }));
		await vi.waitFor(() => expect(input.value).toBe("Ctrl+Shift+S"));
		window.dispatchEvent(new Event("blur"));
		expect(keymap.popScope).toHaveBeenCalledOnce();
		input.dispatchEvent(new FocusEvent("focus"));
		expect(keymap.pushScope).toHaveBeenCalledTimes(2);
		input.dispatchEvent(new FocusEvent("blur"));
		expect(keymap.popScope).toHaveBeenCalledTimes(2);
		clear.click();
		await vi.waitFor(() => expect(input.value).toBe(""));
		expect(plugin.settings.transcriptSearchForwardShortcut).toBe("");
		input.dispatchEvent(new FocusEvent("focus"));
		expect(keymap.pushScope).toHaveBeenCalledTimes(3);
		vi.mocked(plugin.saveSettings).mockRejectedValueOnce(new Error("Disk unavailable"));
		const error = vi.spyOn(console, "error").mockImplementation(() => {});
		callbacks[0](new KeyboardEvent("keydown", { key: "x", ctrlKey: true }));
		await vi.waitFor(() => expect(createdNotices.at(-1)?.message).toBe("Could not save transcript shortcut."));
		expect(plugin.settings.transcriptSearchForwardShortcut).toBe("");
		expect(input.value).toBe("");
		expect(error).toHaveBeenCalledOnce();
		error.mockRestore();
		window.dispatchEvent(new Event("pagehide"));
		expect(keymap.popScope).toHaveBeenCalledTimes(3);
		input.dispatchEvent(new FocusEvent("focus"));
		expect(keymap.pushScope).toHaveBeenCalledTimes(4);
		const blur = vi.spyOn(input, "blur");
		expect(callbacks[0](new KeyboardEvent("keydown", { key: "Escape" }))).toBe(false);
		expect(blur).toHaveBeenCalledOnce();
		if (typeof cleanup === "function") cleanup();
		expect(keymap.popScope).toHaveBeenCalledTimes(4);
	});
});
