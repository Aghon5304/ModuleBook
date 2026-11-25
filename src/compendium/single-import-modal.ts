import { Component, MarkdownRenderer, Modal, Notice, Setting, TFile, setIcon } from "obsidian";
import type CharacterSheetPlugin from "../../main";
import { CompendiumEntry, ENTRY_KINDS, EntryKind, KIND_LABELS, KIND_SINGULAR } from "./common";
import { BrowseEntry, DataSource, FiveToolsLibrary } from "./fivetools-library";
import { LibraryModal, openLibrarySource } from "./library-modal";
import { Open5eHit, open5eEntry, open5eSearch } from "./open5e";
import { createIo, fetchImage } from "./providers";
import { CompendiumWriter } from "./writer";

/*
 * Import pojedynczych wpisów: wybierz rodzaj (czar, przedmiot, potwór, pochodzenie, rasa, atut, klasa),
 * znajdź po nazwie, podejrzyj i zapisz tylko zaznaczone — bez pobierania całych książek.
 *  - 5etools: dane wskazane raz w Bibliotece 5etools (lista wszystkich wpisów danego rodzaju, filtr na miejscu),
 *  - Open5e: zapytanie do API dopiero po kliknięciu „Search” (albo Enter).
 */

type SourceKind = "5etools" | "open5e";
type Hit = { id: string; kind: EntryKind; name: string; source: string; sourceName: string; detail: string; reprinted?: boolean; edition?: string; o5e?: Open5eHit };

const MAX_ROWS = 150;

/** Biblioteka i listy wpisów zostają na czas sesji — drugie otwarcie okna nie czyta plików ponownie. */
let cached: { source: DataSource; lib: FiveToolsLibrary; lists: Map<EntryKind, BrowseEntry[]> } | null = null;

export class SingleImportModal extends Modal {
	private sourceKind: SourceKind;
	private kind: EntryKind;
	private query = "";
	private hits: Hit[] = [];
	private selected = new Map<string, Hit>();
	private previewId: string | null = null;
	private onlyMine: boolean;
	private hideOld = true;
	private edition: "all" | "2014" | "2024" = "all";
	private allSubclasses = false;
	private busy = false;
	private searched = false; // Open5e: czy już wysłano zapytanie
	private lib: FiveToolsLibrary | null = null;
	private notConnected = false;
	private component = new Component();
	private listEl: HTMLElement | null = null;
	private previewEl: HTMLElement | null = null;
	private statusEl: HTMLElement | null = null;
	private footerEl: HTMLElement | null = null;

	constructor(private plugin: CharacterSheetPlugin, kind: EntryKind = "spell", sourceKind?: SourceKind) {
		super(plugin.app);
		this.kind = kind;
		const lib = plugin.settings.compendium.library;
		this.sourceKind = sourceKind ?? (lib.location || cached ? "5etools" : "open5e");
		this.onlyMine = lib.books.length > 0;
	}

	private get comp() {
		return this.plugin.settings.compendium;
	}

	async onOpen() {
		this.setTitle("Import single entries");
		this.modalEl.addClass("cs-single-import");
		this.component.load();
		this.render();
		await this.loadList();
	}

	onClose() {
		this.component.unload();
		this.contentEl.empty();
	}

	/* ---------------- dane ---------------- */

	private async ensureLibrary(): Promise<FiveToolsLibrary | null> {
		if (this.lib) return this.lib;
		const source = await openLibrarySource(this.plugin);
		if (!source) return null;
		if (!cached || cached.source !== source) cached = { source, lib: new FiveToolsLibrary(source), lists: new Map() };
		this.lib = cached.lib;
		return this.lib;
	}

	/** 5etools: wczytuje listę wszystkich wpisów rodzaju (raz na sesję). Open5e: nic — czeka na „Search”. */
	private async loadList() {
		this.hits = [];
		this.searched = false;
		if (this.sourceKind !== "5etools") return this.renderList();
		this.busy = true;
		this.notConnected = false;
		this.setStatus("Opening the 5etools data…");
		try {
			const lib = await this.ensureLibrary();
			if (!lib) {
				this.notConnected = true;
				return this.render();
			}
			let list = cached!.lists.get(this.kind);
			if (!list) {
				const res = await lib.browse(this.kind, (t) => this.setStatus(t));
				list = res.entries;
				cached!.lists.set(this.kind, list);
			}
			this.hits = list.map((e) => ({ ...e, id: `${e.kind}|${e.name}|${e.source}`.toLowerCase() }));
			this.setStatus(`${list.length} ${KIND_LABELS[this.kind].toLowerCase()} in the data`);
		} catch (e) {
			this.setStatus(`Could not read the 5etools data: ${(e as Error).message}`, true);
		} finally {
			this.busy = false;
		}
		this.renderList();
	}

	private async searchOpen5e() {
		if (this.busy) return;
		this.busy = true;
		this.setStatus("Searching Open5e…");
		try {
			const res = await open5eSearch(createIo(this.app), this.comp.urls.open5e || "https://api.open5e.com", this.kind, this.query);
			this.hits = res.map((h) => ({ id: `${h.kind}|${h.name}|${h.source}`.toLowerCase(), kind: h.kind, name: h.name, source: h.source, sourceName: h.sourceName, detail: h.detail, o5e: h }));
			this.searched = true;
			this.setStatus(`${res.length} found${res.length >= 100 ? " (first 100 — refine the search)" : ""}`);
		} catch (e) {
			this.setStatus(`Search failed: ${(e as Error).message}`, true);
		} finally {
			this.busy = false;
		}
		this.renderList();
	}

	/** Wyniki po filtrach okna (5etools filtruje na miejscu, Open5e — już przefiltrowane przez API). */
	private visible(): Hit[] {
		const q = this.query.trim().toLowerCase();
		const mine = new Set(this.plugin.settings.compendium.library.books);
		if (this.sourceKind === "open5e") return this.hits;
		return this.hits.filter(
			(h) =>
				(!q || h.name.toLowerCase().includes(q)) &&
				(!this.onlyMine || !mine.size || mine.has(h.source)) &&
				(!this.hideOld || !h.reprinted) &&
				(this.edition === "all" || h.edition === this.edition)
		);
	}

	/** Gotowe notatki dla zaznaczonych (albo jednego — podgląd). */
	private async entriesFor(hits: Hit[]): Promise<{ entries: CompendiumEntry[]; warnings: string[] }> {
		if (this.sourceKind === "open5e") {
			const io = createIo(this.app);
			const entries: CompendiumEntry[] = [];
			const warnings: string[] = [];
			for (const h of hits) {
				try {
					entries.push(await open5eEntry(io, this.comp.urls.open5e || "https://api.open5e.com", h.o5e!, { images: this.comp.images, statblocks: this.comp.statblocks, allSubclasses: this.allSubclasses }));
				} catch (e) {
					warnings.push(`${h.name}: ${(e as Error).message}`);
				}
			}
			return { entries, warnings };
		}
		const lib = await this.ensureLibrary();
		if (!lib) throw new Error("the 5etools data is not connected");
		const l = this.plugin.settings.compendium.library;
		const plan = await lib.plan({
			books: [],
			kinds: [],
			pick: hits.map((h) => ({ kind: h.kind, name: h.name, source: h.source })),
			reprints: "all",
			images: l.images,
			imageBase: l.imageBase,
			statblocks: this.comp.statblocks,
			subclassBooks: this.allSubclasses ? "all" : l.books,
			onProgress: (t) => this.setStatus(t),
			isCancelled: () => false,
		});
		return { entries: plan.entries, warnings: plan.warnings };
	}

	private writer(): CompendiumWriter {
		// Pojedynczy import zawsze aktualizuje istniejącą notatkę (tylko część generowaną — „My notes” zostaje)
		if (this.sourceKind === "open5e") return new CompendiumWriter(this.app, this.comp.folder, "update", this.comp.images ? fetchImage : undefined);
		const mode = this.plugin.settings.compendium.library.images;
		return new CompendiumWriter(this.app, this.comp.folder, "update", mode === "tokens" || mode === "all" ? fetchImage : undefined, mode === "links");
	}

	/* ---------------- akcje ---------------- */

	private async preview(h: Hit) {
		this.previewId = h.id;
		this.renderList();
		const el = this.previewEl;
		if (!el) return;
		el.empty();
		el.createDiv({ cls: "cs-label", text: `Preparing ${h.name}…` });
		try {
			const { entries, warnings } = await this.entriesFor([h]);
			if (this.previewId !== h.id) return; // w międzyczasie wybrano inny wpis
			el.empty();
			const e = entries[0];
			if (!e) return void el.createDiv({ cls: "cs-error-text", text: warnings[0] ?? "Nothing to preview." });
			await MarkdownRenderer.render(this.app, e.body.replace(/```statblock[\s\S]*?```\n*/, ""), el.createDiv({ cls: "cs-preview-body markdown-rendered" }), "", this.component);
			this.setStatus("");
		} catch (err) {
			el.empty();
			el.createDiv({ cls: "cs-error-text", text: `Could not prepare the preview: ${(err as Error).message}` });
		}
	}

	private async importSelected() {
		const hits = [...this.selected.values()];
		if (!hits.length || this.busy) return;
		this.busy = true;
		this.renderFooter();
		try {
			const { entries, warnings } = await this.entriesFor(hits);
			const summary = await this.writer().write(entries, (d, t) => this.setStatus(`Saving ${d} / ${t}…`), () => false);
			const failed = [...warnings, ...summary.failed];
			this.setStatus(
				`Saved: ${summary.created} new, ${summary.updated} updated${summary.images ? `, ${summary.images} images` : ""}${failed.length ? ` — problems: ${failed.slice(0, 3).join("; ")}` : ""}`,
				failed.length > 0 && !summary.paths.length
			);
			new Notice(`Compendium: ${summary.created + summary.updated} ${summary.created + summary.updated === 1 ? "note" : "notes"} saved.`);
			this.selected.clear();
			this.plugin.compendium.rebuildSoon();
			this.renderSaved(summary.paths);
		} catch (e) {
			this.setStatus(`Import failed: ${(e as Error).message}`, true);
		} finally {
			this.busy = false;
			this.renderList();
		}
	}

	/* ---------------- widok ---------------- */

	private setStatus(text: string, error = false) {
		if (!this.statusEl) return;
		this.statusEl.setText(text);
		this.statusEl.toggleClass("cs-error-text", error);
	}

	private render() {
		const el = this.contentEl;
		el.empty();

		new Setting(el)
			.setName("Source")
			.addDropdown((d) =>
				d
					.addOption("5etools", "5etools data (your books)")
					.addOption("open5e", "Open5e (online, open content)")
					.setValue(this.sourceKind)
					.onChange((v) => {
						this.sourceKind = v as SourceKind;
						this.selected.clear();
						this.previewId = null;
						this.render();
						void this.loadList();
					})
			)
			.addDropdown((d) => {
				for (const k of ENTRY_KINDS) d.addOption(k, KIND_LABELS[k]);
				d.setValue(this.kind).onChange((v) => {
					this.kind = v as EntryKind;
					this.previewId = null;
					this.render();
					void this.loadList();
				});
			});

		if (this.sourceKind === "5etools" && this.notConnected) {
			el.createEl("p", { text: "The 5etools data is not connected yet. Point to it once in the 5etools Library (online address, ZIP or folder) — you don't have to import any books there." });
			new Setting(el).addButton((b) =>
				b
					.setButtonText("Open 5etools Library")
					.setCta()
					.onClick(() => {
						this.close();
						new LibraryModal(this.plugin).open();
					})
			);
			return;
		}
		el.createDiv({
			cls: "cs-import-note",
			text:
				this.sourceKind === "5etools"
					? "Only import content from books you own. Nothing is downloaded until you click Import (images follow the 5etools Library setting)."
					: "Open content (SRD and publishers under OGL/ORC/CC). The plugin only connects when you click Search, Preview or Import.",
		});

		// Wyszukiwanie
		const bar = el.createDiv({ cls: "cs-single-bar" });
		const input = bar.createEl("input", { cls: "cs-single-search", attr: { type: "search", placeholder: `Search ${KIND_LABELS[this.kind].toLowerCase()} by name…` } });
		input.value = this.query;
		this.component.registerDomEvent(input, "input", () => {
			this.query = input.value;
			if (this.sourceKind === "5etools") this.renderList();
		});
		this.component.registerDomEvent(input, "keydown", (evt) => {
			if (evt.key === "Enter" && this.sourceKind === "open5e") void this.searchOpen5e();
		});
		if (this.sourceKind === "open5e") {
			const btn = bar.createEl("button", { text: "Search", cls: "mod-cta" });
			this.component.registerDomEvent(btn, "click", () => void this.searchOpen5e());
		}
		window.setTimeout(() => input.focus(), 0);

		// Filtry 5etools
		if (this.sourceKind === "5etools") {
			const f = el.createDiv({ cls: "cs-single-filters" });
			const toggle = (label: string, value: boolean, set: (v: boolean) => void, title?: string) => {
				const l = f.createEl("label", { cls: "cs-single-toggle", attr: title ? { title } : {} });
				const cb = l.createEl("input", { attr: { type: "checkbox" } });
				cb.checked = value;
				l.appendText(` ${label}`);
				this.component.registerDomEvent(cb, "change", () => {
					set(cb.checked);
					this.renderList();
				});
			};
			if (this.plugin.settings.compendium.library.books.length)
				toggle("Only my books", this.onlyMine, (v) => (this.onlyMine = v), "Books ticked in the 5etools Library");
			toggle("Hide older versions", this.hideOld, (v) => (this.hideOld = v), "Hide entries reprinted in a newer book (e.g. PHB 2014 → PHB 2024)");
			const sel = f.createEl("select", { cls: "dropdown" });
			for (const [v, t] of [["all", "Both editions"], ["2024", "2024 rules"], ["2014", "2014 rules"]]) sel.createEl("option", { value: v, text: t });
			sel.value = this.edition;
			this.component.registerDomEvent(sel, "change", () => {
				this.edition = sel.value as typeof this.edition;
				this.renderList();
			});
		}
		if (this.kind === "class") {
			new Setting(el)
				.setName("Subclasses from all sources")
				.setDesc(
					this.sourceKind === "5etools"
						? "Off: only subclasses from the class's book and your books (ticked in the 5etools Library)."
						: "Off: only subclasses from the same document as the class."
				)
				.addToggle((t) => t.setValue(this.allSubclasses).onChange((v) => (this.allSubclasses = v)));
		}

		this.statusEl = el.createDiv({ cls: "cs-import-status" });
		const body = el.createDiv({ cls: "cs-single-body" });
		this.listEl = body.createDiv({ cls: "cs-single-list" });
		this.previewEl = body.createDiv({ cls: "cs-single-preview" });
		this.previewEl.createDiv({ cls: "cs-label", text: "Click a name to preview the note." });
		this.footerEl = el.createDiv({ cls: "cs-single-footer" });
		this.renderList();
	}

	private renderList() {
		const el = this.listEl;
		if (!el) return;
		el.empty();
		const rows = this.visible();
		if (!rows.length) {
			const msg =
				this.busy ? "Loading…"
				: this.sourceKind === "open5e" && !this.searched ? `Type a name and click Search (empty = the first 100 ${KIND_LABELS[this.kind].toLowerCase()}).`
				: "Nothing found.";
			el.createDiv({ cls: "cs-empty", text: msg });
		}
		// Notatki już w kompendium (ta sama nazwa i źródło) dostają znaczek
		const have = new Set(this.plugin.compendium.list(this.kind).map((h) => `${String(h.fm.name ?? "").toLowerCase()}|${String(h.fm.source ?? "").toLowerCase()}`));
		for (const h of rows.slice(0, MAX_ROWS)) {
			const row = el.createDiv({ cls: "cs-single-row" });
			if (h.id === this.previewId) row.addClass("is-active");
			const cb = row.createEl("input", { attr: { type: "checkbox", "aria-label": `Select ${h.name}` } });
			cb.checked = this.selected.has(h.id);
			this.component.registerDomEvent(cb, "change", () => {
				if (cb.checked) this.selected.set(h.id, h);
				else this.selected.delete(h.id);
				this.renderFooter();
			});
			const main = row.createDiv({ cls: "cs-single-main" });
			const name = main.createDiv({ cls: "cs-strong", text: h.name });
			if (have.has(`${h.name.toLowerCase()}|${h.source.toLowerCase()}`)) {
				const mark = name.createSpan({ cls: "cs-single-have", attr: { "aria-label": "Already in the compendium (import updates it)" } });
				setIcon(mark, "check");
			}
			main.createDiv({ cls: "cs-label", text: [h.detail, h.sourceName].filter(Boolean).join(" · ") });
			this.component.registerDomEvent(main, "click", () => void this.preview(h));
		}
		if (rows.length > MAX_ROWS) el.createDiv({ cls: "cs-label", text: `…and ${rows.length - MAX_ROWS} more — refine the search.` });
		this.renderFooter();
	}

	private renderFooter() {
		const el = this.footerEl;
		if (!el) return;
		el.empty();
		const n = this.selected.size;
		new Setting(el)
			.setName(n ? `${n} selected` : "")
			.addButton((b) => {
				if (n) b.setButtonText("Clear").onClick(() => {
					this.selected.clear();
					this.renderList();
				});
				else b.buttonEl.hide();
			})
			.addButton((b) =>
				b
					.setButtonText(n ? `Import ${n} ${n === 1 ? KIND_SINGULAR[[...this.selected.values()][0].kind] : "entries"}` : "Import")
					.setCta()
					.setDisabled(!n || this.busy)
					.onClick(() => void this.importSelected())
			);
	}

	/** Po imporcie: linki do zapisanych notatek. */
	private renderSaved(paths: string[]) {
		const el = this.previewEl;
		if (!el || !paths.length) return;
		this.previewId = null;
		el.empty();
		el.createDiv({ cls: "cs-strong", text: "Saved notes" });
		const ul = el.createEl("ul");
		for (const p of paths) {
			const a = ul.createEl("li").createEl("a", { text: p.split("/").pop()!.replace(/\.md$/, ""), href: "#" });
			this.component.registerDomEvent(a, "click", (evt) => {
				evt.preventDefault();
				const f = this.app.vault.getAbstractFileByPath(p);
				if (f instanceof TFile) void this.app.workspace.getLeaf("tab").openFile(f);
			});
		}
	}
}
