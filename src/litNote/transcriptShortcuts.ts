import type { Hotkey, Modifier } from "obsidian";

const MODIFIERS: Modifier[] = ["Ctrl", "Meta", "Alt", "Shift"];

export function parseTranscriptShortcut(value: string): Hotkey | null {
	if (!value) return null;
	const parts = value.split("+");
	const key = parts.pop() ?? "";
	const modifiers = MODIFIERS.filter((modifier) => parts.includes(modifier));
	if (
		parts.length !== modifiers.length ||
		modifiers.join("+") !== parts.join("+") ||
		!modifiers.some((modifier) => modifier !== "Shift") ||
		!/^(?:[A-Z0-9]|F(?:[1-9]|1[0-2]))$/.test(key) ||
		(modifiers.length === 1 && (
			((modifiers[0] === "Ctrl" || modifiers[0] === "Meta") && (key === "F" || key === "G")) ||
			(modifiers[0] === "Ctrl" && (key === "N" || key === "P"))
		))
	) throw new Error("Use Ctrl, Meta or Alt with a letter, number or F1–F12; built-in transcript keys are reserved.");
	return { modifiers, key };
}
