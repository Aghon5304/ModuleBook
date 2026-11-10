import { Modal, Notice, Setting } from "obsidian";
import type CharacterSheetPlugin from "../../main";
import { MATERIAL_LABELS, MaterialType, Provider, ProviderId, SourceInfo } from "./common";
import { LibraryModal } from "./library-modal";
import { fetchImage } from "./providers";
import { CompendiumWriter } from "./writer";

/** Kreator: źródło → adres → materiały → książki/dokumenty → pobierz. */
export class ImportModal extends Modal {
	private providerId: ProviderId;
	private url: string;
	private kinds: Set<MaterialType>;
	private selected: Set<string>;
	private sources: SourceInfo[] | null = null;
	private filter = "";
	private running = false;
	private cancelled = false;
	private statusEl: HTMLElement | null = null;

	constructor(private plugin: CharacterSheetPlugin) {
		super(plugin.app);
		const c = plugin.settings.compendium;
		this.providerId = c.provider;
		this.url = c.urls[c.provider] || this.provider.defaultUrl;
		this.kinds = new Set(c.materials);
		this.selected = new Set(c.sources[c.provider] ?? []);
	}

	private get provider(): Provider {
		return this.plugin.providers[this.providerId];
	}

	private get settings() {
		return this.plugin.settings.compendium;
	}

	onOpen() {
		this.setTitle("Pobierz materiały do kompendium");
		this.render();
	}

	onClose() {
		this.cancelled = true;
		this.contentEl.empty();
	}

	private render() {
		const el = this.contentEl;
		el.empty();
		el.addClass("cs-import");
		const p = this.provider;

		// 1. Źródło
		new Setting(el)
			.setName("1. Źródło")
			.setDesc("Skąd pobrać dane.")
			.addDropdown((d) => {
				for (const prov of Object.values(this.plugin.providers)) d.addOption(prov.id, prov.label);
				d.setValue(this.providerId).onChange((v) => {
					this.saveSelection();
					this.providerId = v as ProviderId;
					this.url = this.settings.urls[this.providerId] || this.provider.defaultUrl;
					this.selected = new Set(this.settings.sources[this.providerId] ?? []);
					this.sources = null;
					this.render();
				});
			});
		el.createDiv({ cls: "cs-import-note", text: p.licenseNote });
		if (this.providerId === "5etools")
			new Setting(el)
				.setName("Masz cały folder data/ albo ZIP z 5etools?")
				.setDesc("Biblioteka 5etools sama znajdzie pliki, pokaże pełne nazwy książek i podgląd importu.")
				.addButton((b) =>
					b.setButtonText("Otwórz Bibliotekę 5etools").onClick(() => {
						this.close();
						new LibraryModal(this.plugin).open();
					})
				);

		// 2. Adres
		const urlSetting = new Setting(el).setName("2. Adres źródła").setDesc(p.urlHint);
		if (p.multiline) {
			urlSetting.addTextArea((t) => {
				t.setPlaceholder("https://…/data/spells/index.json\nDane/5etools/items.json").setValue(this.url).onChange((v) => {
					this.url = v;
					this.sources = null;
				});
				t.inputEl.rows = 4;
				t.inputEl.addClass("cs-import-urls");
			});
		} else {
			urlSetting.addText((t) =>
				t.setPlaceholder(p.defaultUrl).setValue(this.url).onChange((v) => {
					this.url = v;
					this.sources = null;
				})
			);
			if (this.url !== p.defaultUrl)
				urlSetting.addExtraButton((b) =>
					b.setIcon("rotate-ccw").setTooltip("Przywróć domyślny adres").onClick(() => {
						this.url = p.defaultUrl;
						this.render();
					})
				);
		}

		// 3. Materiały
		const mats = new Setting(el).setName("3. Materiały").setDesc("Co pobrać.");
		for (const kind of p.materials) {
			mats.addToggle((t) => {
				t.setValue(this.kinds.has(kind)).setTooltip(MATERIAL_LABELS[kind]).onChange((v) => {
					if (v) this.kinds.add(kind);
					else this.kinds.delete(kind);
					this.render();
				});
				t.toggleEl.insertAdjacentText("beforebegin", MATERIAL_LABELS[kind]);
			});
		}
		mats.controlEl.addClass("cs-import-kinds");

		// 4. Książki / dokumenty
		const srcSetting = new Setting(el)
			.setName("4. Książki i dokumenty")
			.setDesc(this.sources ? `Zaznaczono ${this.selected.size} z ${this.sources.length}.` : "Wczytaj listę dostępnych źródeł z podanego adresu.")
			.addButton((b) =>
				b.setButtonText(this.sources ? "Odśwież listę" : "Wczytaj listę").onClick(() => this.loadSources())
			);
		if (this.sources) this.renderSources(el, srcSetting);

		// 5. Zapis
		new Setting(el)
			.setName("5. Zapis")
			.setDesc(`Folder: ${this.settings.folder} (zmienisz go w ustawieniach pluginu).`)
			.addDropdown((d) =>
				d
					.addOption("skip", "Pomiń istniejące notatki")
					.addOption("update", "Zaktualizuj istniejące notatki")
					.setValue(this.settings.overwrite)
					.onChange(async (v) => {
						this.settings.overwrite = v as "skip" | "update";
						await this.plugin.saveSettings();
					})
			);
		new Setting(el)
			.setName("Obrazy")
			.setDesc("Pobiera obrazy, jeśli źródło je ma, zapisuje je w folderze Images i osadza w notatkach.")
			.addToggle((t) =>
				t.setValue(this.settings.images).onChange(async (v) => {
					this.settings.images = v;
					await this.plugin.saveSettings();
					this.render();
				})
			);
		if (this.settings.images && this.providerId === "5etools")
			new Setting(el)
				.setName("Adres obrazów 5etools (opcjonalnie)")
				.setDesc("Adres URL albo folder w vaulcie z obrazami 5etools (np. katalog z podfolderami bestiary/, items/). Potrzebny dla obrazów z plików fluff i tokenów potworów. Obrazy z pełnym adresem w danych pobierają się bez tego.")
				.addText((t) =>
					t.setPlaceholder("https://…/img").setValue(this.settings.imageBase).onChange(async (v) => {
						this.settings.imageBase = v.trim();
						await this.plugin.saveSettings();
					})
				);
		if (this.kinds.has("monster"))
			new Setting(el)
				.setName("Blok statblock dla potworów")
				.setDesc("Dodaje blok ```statblock, który wyświetla plugin Fantasy Statblocks.")
				.addToggle((t) =>
					t.setValue(this.settings.statblocks).onChange(async (v) => {
						this.settings.statblocks = v;
						await this.plugin.saveSettings();
					})
				);

		new Setting(el)
			.addButton((b) => b.setButtonText("Zamknij").onClick(() => this.close()))
			.addButton((b) =>
				b
					.setButtonText(this.running ? "Anuluj" : "Pobierz")
					.setCta()
					.onClick(() => (this.running ? (this.cancelled = true) : this.run()))
			);
		this.statusEl = el.createDiv({ cls: "cs-import-status" });
	}

	private renderSources(el: HTMLElement, setting: Setting) {
		const all = this.sources ?? [];
		setting.addButton((b) =>
			b.setButtonText("Zaznacz widoczne").onClick(() => {
				for (const s of this.visibleSources()) this.selected.add(s.key);
				this.render();
			})
		);
		setting.addButton((b) =>
			b.setButtonText("Odznacz").onClick(() => {
				this.selected.clear();
				this.render();
			})
		);
		if (all.length > 8) {
			const search = el.createEl("input", { cls: "cs-import-search", attr: { type: "search", placeholder: "Filtruj źródła…" } });
			search.value = this.filter;
			search.addEventListener("input", () => {
				this.filter = search.value;
				this.renderSourceList(list);
			});
		}
		const list = el.createDiv({ cls: "cs-import-sources" });
		this.renderSourceList(list);
	}

	private visibleSources() {
		const f = this.filter.trim().toLowerCase();
		return (this.sources ?? []).filter((s) => !f || `${s.key} ${s.name} ${s.detail ?? ""}`.toLowerCase().includes(f));
	}

	private renderSourceList(list: HTMLElement) {
		list.empty();
		for (const s of this.visibleSources()) {
			const row = list.createEl("label", { cls: "cs-import-source" });
			const cb = row.createEl("input", { attr: { type: "checkbox" } });
			cb.checked = this.selected.has(s.key);
			cb.addEventListener("change", () => {
				if (cb.checked) this.selected.add(s.key);
				else this.selected.delete(s.key);
			});
			const text = row.createDiv();
			text.createDiv({ text: s.name === s.key ? s.name : `${s.name} (${s.key})`, cls: "cs-strong" });
			if (s.detail) text.createDiv({ text: s.detail, cls: "cs-label" });
		}
	}

	private setStatus(text: string, cls?: string) {
		if (!this.statusEl) return;
		this.statusEl.setText(text);
		this.statusEl.toggleClass("cs-error-text", cls === "error");
	}

	private async loadSources() {
		if (!this.url.trim()) {
			new Notice("Podaj adres źródła.");
			return;
		}
		this.setStatus("Wczytuję listę źródeł…");
		try {
			this.sources = await this.provider.listSources(this.url);
			// Pierwsze wczytanie Open5e: zaznacz SRD
			if (!this.selected.size) for (const s of this.sources) if (/^srd/i.test(s.key)) this.selected.add(s.key);
			// Usuń zaznaczenia, których już nie ma
			const keys = new Set(this.sources.map((s) => s.key));
			for (const k of [...this.selected]) if (!keys.has(k)) this.selected.delete(k);
			this.render();
			if (!this.sources.length) this.setStatus("Nie znaleziono żadnych źródeł pod tym adresem.", "error");
		} catch (e) {
			this.setStatus(`Nie udało się wczytać źródeł: ${(e as Error).message}`, "error");
		}
	}

	private saveSelection() {
		const c = this.settings;
		c.provider = this.providerId;
		c.urls[this.providerId] = this.url;
		c.sources[this.providerId] = [...this.selected];
		c.materials = [...this.kinds];
	}

	private async run() {
		if (!this.url.trim()) return void new Notice("Podaj adres źródła.");
		if (!this.kinds.size) return void new Notice("Zaznacz przynajmniej jeden rodzaj materiałów.");
		if (!this.selected.size) return void new Notice("Wczytaj listę i zaznacz przynajmniej jedno źródło.");

		this.saveSelection();
		await this.plugin.saveSettings();
		this.running = true;
		this.cancelled = false;
		this.render();
		const isCancelled = () => this.cancelled;

		try {
			const kinds = this.provider.materials.filter((k) => this.kinds.has(k));
			const { entries, warnings } = await this.provider.fetch(this.url, {
				kinds,
				sources: [...this.selected],
				statblocks: this.settings.statblocks,
				images: this.settings.images,
				imageBase: this.settings.imageBase,
				onProgress: (t) => this.setStatus(`Pobieram… ${t}`),
				isCancelled,
			});
			if (this.cancelled) throw new Error("anulowano");
			const writer = new CompendiumWriter(this.app, this.settings.folder, this.settings.overwrite, this.settings.images ? fetchImage : undefined);
			const s = await writer.write(entries, (d, t) => this.setStatus(`Zapisuję notatki… ${d} / ${t}`), isCancelled);
			this.plugin.compendium.rebuild();

			const counts = kinds.map((k) => `${MATERIAL_LABELS[k].toLowerCase()}: ${entries.filter((e) => e.kind === k).length}`).join(", ");
			const problems = [...warnings, ...s.failed];
			const imgs = this.settings.images ? ` Obrazy: ${s.images} pobranych${s.imagesMissing ? `, ${s.imagesMissing} niedostępnych u źródła` : ""}.` : "";
			const summary = `Gotowe (${counts}). Utworzono ${s.created}, zaktualizowano ${s.updated}, pominięto ${s.skipped}.${imgs}${this.cancelled ? " Przerwano przed końcem." : ""}`;
			this.setStatus(problems.length ? `${summary}\nProblemy (${problems.length}):\n${problems.slice(0, 8).join("\n")}` : summary, problems.length ? "error" : undefined);
			new Notice(summary, 8000);
		} catch (e) {
			this.setStatus(`Przerwano: ${(e as Error).message}`, "error");
		} finally {
			this.running = false;
			const status = this.statusEl?.getText() ?? "";
			const err = this.statusEl?.hasClass("cs-error-text");
			if (this.contentEl.isConnected) {
				this.render();
				this.setStatus(status, err ? "error" : undefined);
			}
		}
	}
}
