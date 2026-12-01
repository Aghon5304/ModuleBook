import { Component, ItemView, Menu, TFile, WorkspaceLeaf, setIcon } from "obsidian";
import type CharacterSheetPlugin from "../../main";
import { GuideModal } from "../guide-modal";
import { keepFocus, renderSheet } from "../sections";
import type { LoadedCharacter } from "../store";
import { resolveView } from "../view-config";

export const VIEW_CHARACTER = "dnd-character-sheet-view";

/**
 * Panel boczny z kartą postaci. Pokazuje przypiętą postać, a bez przypięcia — postać wybraną
 * w panelu (do otwarcia innej notatki) albo ostatnio otwartą notatkę z blokiem ```character.
 */
export class CharacterView extends ItemView {
	private file: TFile | null = null;
	/** Postać wybrana z listy w panelu (bez przypięcia) — ważna do otwarcia innej notatki. */
	private chosen: string | null = null;
	private inner: Component | null = null;
	private renderToken = 0;

	constructor(leaf: WorkspaceLeaf, private plugin: CharacterSheetPlugin) {
		super(leaf);
	}

	getViewType() {
		return VIEW_CHARACTER;
	}

	getDisplayText() {
		return this.file ? `Character: ${this.file.basename}` : "Character sheet";
	}

	getIcon() {
		return "user";
	}

	async onOpen() {
		this.registerEvent(
			this.app.workspace.on("file-open", (f) => {
				if (f && f.path !== this.chosen) this.chosen = null;
				void this.refresh();
			})
		);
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
		if (this.chosen) {
			const f = this.app.vault.getAbstractFileByPath(this.chosen);
			if (f instanceof TFile) return f;
			this.chosen = null;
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
		let loaded: LoadedCharacter | null = null;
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
		keepFocus(this.contentEl, () => this.draw(file, loaded, error));
		// Odśwież tytuł zakładki
		(this.leaf as unknown as { updateHeader?: () => void }).updateHeader?.();
	}

	/** Menu z postaciami: wybór zmienia przypiętą postać (gdy jest pin), inaczej tylko tę w panelu. */
	private async switchMenu(e: MouseEvent, current: TFile | null) {
		const files = await this.plugin.store.findCharacters();
		const menu = new Menu();
		if (!files.length) menu.addItem((i) => i.setTitle("No characters yet").setDisabled(true));
		for (const f of files)
			menu.addItem((i) =>
				i
					.setTitle(f.basename)
					.setChecked(f.path === current?.path)
					.onClick(() => void this.choose(f))
			);
		menu.addSeparator();
		menu.addItem((i) => i.setTitle("New character…").setIcon("user-plus").onClick(() => this.plugin.newCharacter()));
		menu.showAtMouseEvent(e);
	}

	private async choose(file: TFile) {
		if (this.plugin.settings.pinnedCharacter) return void (await this.plugin.setPinned(file.path));
		this.chosen = file.path;
		await this.refresh();
	}

	private draw(file: TFile | null, loaded: LoadedCharacter | null, error: string | null) {
		if (this.inner) this.removeChild(this.inner);
		this.inner = this.addChild(new Component());
		const el = this.contentEl;
		el.empty();
		el.addClass("cs-view");

		const bar = el.createDiv({ cls: "cs-view-bar" });
		const title = bar.createDiv({ cls: "cs-view-title", text: file ? file.basename : "No character" });
		if (file) {
			title.addClass("cs-clickable");
			title.setAttr("aria-label", "Open the character note");
			this.inner.registerDomEvent(title, "click", () => this.app.workspace.getLeaf(false).openFile(file));
		}
		// Zmiana postaci: lista wszystkich notatek z kartą
		const swap = bar.createEl("button", { cls: "clickable-icon cs-view-switch", attr: { "aria-label": "Switch character" } });
		setIcon(swap, "chevrons-up-down");
		this.inner.registerDomEvent(swap, "click", (e) => void this.switchMenu(e, file));
		const isPinned = !!file && this.plugin.settings.pinnedCharacter === file.path;
		const pin = bar.createEl("button", { cls: "clickable-icon", attr: { "aria-label": isPinned ? "Unpin" : "Pin this character" } });
		setIcon(pin, isPinned ? "pin-off" : "pin");
		pin.toggleClass("is-active", isPinned);
		pin.disabled = !file;
		this.inner.registerDomEvent(pin, "click", () => this.plugin.setPinned(isPinned ? null : file?.path ?? null));

		if (error) {
			el.createDiv({ cls: "cs-error", text: `YAML error in the character sheet: ${error}` });
		} else if (!loaded) {
			el.createDiv({
				cls: "cs-empty",
				text: "Open a note with a ```character block, or pin a character, to see its sheet here.",
			});
			const create = el.createEl("button", { text: "+ New character", cls: "cs-btn mod-cta cs-add-row" });
			this.inner.registerDomEvent(create, "click", () => this.plugin.newCharacter());
			const guide = el.createDiv({ cls: "cs-empty cs-clickable", text: "New here? Open the getting started guide." });
			this.inner.registerDomEvent(guide, "click", () => new GuideModal(this.plugin).open());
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
	}
}
