import { Modal, type App } from "obsidian";
import { applyModalAppearance } from "commons/modal";

export type NoteDecision = "overwrite" | "create" | "unlock" | "rename" | "import" | "cancel";
interface DecisionButton {
	label: string;
	value: NoteDecision;
	cta?: boolean;
	warning?: boolean;
}

let decisionChain: Promise<unknown> = Promise.resolve();

export function askNoteDecision(
	app: App,
	title: string,
	message: string,
	buttons: DecisionButton[]
): Promise<NoteDecision> {
	const run = () =>
		new Promise<NoteDecision>((resolve) => {
			const modal = new (class extends Modal {
				onOpen(): void {
					this.titleEl.setText(title);
					applyModalAppearance(this, { size: "standard" });
					const intro = this.contentEl.createDiv({ cls: "commons-modal-intro" });
					for (const paragraph of message.split("\n\n"))
						intro.createEl("p", { text: paragraph });
					const row = this.contentEl.createDiv({
						cls: "modal-button-container commons-modal-actions",
					});
					for (const button of buttons) {
						const el = row.createEl("button", { text: button.label });
						if (button.cta) el.addClass("mod-cta");
						if (button.warning) el.addClass("mod-warning");
						el.addEventListener("click", () => {
							resolve(button.value);
							this.close();
						});
					}
				}
				onClose(): void {
					resolve("cancel");
					this.contentEl.empty();
				}
			})(app);
			modal.open();
		});
	const result = decisionChain.then(run, run);
	decisionChain = result;
	return result;
}
