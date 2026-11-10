import { Component, ItemView, TFile, WorkspaceLeaf, setIcon } from "obsidian";
import type CharacterSheetPlugin from "../../main";
import { renderSheet } from "../sections";
import { resolveView } from "../view-config";

export const VIEW_CHARACTER = "dnd-character-sheet-view";

/**
 * Panel boczny z kartą postaci. Pokazuje przypiętą postać, a bez przypięcia —
 * ostatnio otwartą notatkę z blokiem ```character.
 */
export class CharacterView extends ItemView {
	private file: TFile | null = null;
	private inner: Component | null = null;
	private renderToken = 0;

	constructor(leaf: WorkspaceLeaf, private plugin: CharacterSheetPlugin) {
		super(leaf);
	}

	getViewType() {
		return VIEW_CHARACTER;
	}

	getDisplayText() {
		return this.file ? `Postać: ${this.file.basename}` : "Karta postaci";
	}

	getIcon() {
		return "user";
	}

	async onOpen() {
		this.registerEvent(this.app.workspace.on("file-open", () => this.refresh()));
		this.registerEvent(
			this.app.metadataCache.on("changed", (f) => {
				if (f.path === this.file?.path) this.refresh();
			})
		);
		this.registerEvent(this.plugin.compendium.on("changed", () => this.refresh()));
		await this.refresh();
	}

	async onClose() {
		this.contentEl.empty();
	}

	/** Wybiera, którą postać pokazać. */
	private async pickFile(): Promise<TFile | null> {
		const pinned = this.plugin.settings.pinnedCharacter;
		if (pinned) {
			const f = this.app.vault.getAbstractFileByPath(pinned);
			if (f instanceof TFile) return f;
		}
		const active = this.app.workspace.getActiveFile();
		if (active && (await this.plugin.store.hasCharacter(active))) return active;
		// Notatka bez karty: zostaw poprzednią postać, jeśli nadal istnieje.
		if (this.file && this.app.vault.getAbstractFileByPath(this.file.path)) return this.file;
		return null;
	}

	async refresh() {
		const token = ++this.renderToken;
		const file = await this.pickFile();
		let loaded = null;
		let error: string | null = null;
		if (file) {
			try {
				loaded = await this.plugin.store.load(file);
			} catch (e) {
				error = (e as Error).message;
			}
		}
		if (token !== this.renderToken) return; // w międzyczasie zaczęło się nowsze odświeżanie

		this.file = file;
		if (this.inner) this.removeChild(this.inner);
		this.inner = this.addChild(new Component());
		const el = this.contentEl;
		el.empty();
		el.addClass("cs-view");

		const bar = el.createDiv({ cls: "cs-view-bar" });
		const title = bar.createDiv({ cls: "cs-view-title", text: file ? file.basename : "Brak postaci" });
		if (file) {
			title.addClass("cs-clickable");
			this.inner.registerDomEvent(title, "click", () => this.app.workspace.getLeaf(false).openFile(file));
		}
		const isPinned = !!file && this.plugin.settings.pinnedCharacter === file.path;
		const pin = bar.createEl("button", { cls: "clickable-icon", attr: { "aria-label": isPinned ? "Odepnij" : "Przypnij tę postać" } });
		setIcon(pin, isPinned ? "pin-off" : "pin");
		pin.toggleClass("is-active", isPinned);
		pin.disabled = !file;
		this.inner.registerDomEvent(pin, "click", () => this.plugin.setPinned(isPinned ? null : file?.path ?? null));

		if (error) {
			el.createDiv({ cls: "cs-error", text: `Błąd w YAML karty postaci: ${error}` });
		} else if (!loaded) {
			el.createDiv({
				cls: "cs-empty",
				text: "Otwórz notatkę z blokiem ```character albo przypnij postać, żeby zobaczyć tu jej kartę.",
			});
		} else {
			// Panel pokazuje domyślny zestaw sekcji z ustawień (pole `sheet` w bloku dotyczy notatki)
			const s = this.plugin.settings.sheet;
			const view = resolveView(undefined, s.defaultSections, s.presets, s.layout);
			renderSheet(
				el,
				{ plugin: this.plugin, component: this.inner, file: loaded.file, data: loaded.data, state: loaded.state, inView: true, layout: view.layout, filters: {}, showTitle: true },
				view.ids,
				true
			);
		}
		// Odśwież tytuł zakładki
		(this.leaf as unknown as { updateHeader?: () => void }).updateHeader?.();
	}
}
