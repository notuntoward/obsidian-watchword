import type { Plugin } from "obsidian";
import { registerKeyboardPeekProvider, type KeyboardPeekProvider } from "commons/keyboard-peek";
import { createScreenshotPeekProvider } from "./screenshotPeek";
import { createTimestampPeekProvider, type WatchwordPeekOptions } from "./timestampPeek";

function registerPeek<T>(plugin: Plugin, provider: KeyboardPeekProvider<T>): void {
	const registration = registerKeyboardPeekProvider(plugin.app, provider);
	plugin.register(() => registration.unregister());
}

/** Register Watchword's keyboard peeks (timestamp links and screenshot embeds). Independent of the click-action setting. */
export function registerWatchwordPeeks(plugin: Plugin, options: WatchwordPeekOptions): void {
	registerPeek(plugin, createTimestampPeekProvider(options));
	registerPeek(plugin, createScreenshotPeekProvider(options));
}
