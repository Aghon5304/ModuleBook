import { App, Modal, Notice, Setting, TFile, normalizePath, setIcon } from "obsidian";
import type CharacterSheetPlugin from "../../main";
import { MATERIAL_LABELS, MaterialType, hasUserContent } from "./common";
import {
	BookInfo,
	Catalog,
	DataSource,
	FiveToolsLibrary,
	GROUP_LABELS,
	GROUP_ORDER,
	Plan,
	QUICK_PICKS,
	estimateImages,
	resolveImageBase,
} from "./fivetools-library";
import { zipSource } from "./fivetools-zip";
import { openSource, pickedFilePath } from "./library-sources";
import { fetchImage } from "./providers";
import { CompendiumWriter } from "./writer";

/*
 * Biblioteka 5etools — kreator w czterech krokach:
 *  1. połącz źródło (raz): adres online, plik ZIP albo folder,
 *  2. zaznacz książki (pełne nazwy, grupy, edycja, szybkie zestawy, stan importu),
 *  3. podgląd: ile notatek powstanie, ile obrazów (i ile MB), ile starszych wersji pominięto,
 *  4. import z postępem i podsumowaniem; problemy trafiają do notatki z logiem.
 */

type Screen = "connect" | "books" | "preview" | "run";
type ConnectKind = "url" | "zip" | "folder";

/** Źródło otwarte w tej sesji (np. ZIP wybrany z dysku na telefonie) — nie trzeba wybierać go ponownie. */
let session: { key: string; source: DataSource; catalog: Catalog } | null = null;

/**
 * Źródło 5etools dla importu pojedynczych wpisów: otwarte w tej sesji albo zapisane w ustawieniach.
 * `null` — nic jeszcze nie połączono (użytkownik robi to raz w Bibliotece 5etools).
 */
export async function openLibrarySource(plugin: CharacterSheetPlugin): Promise<DataSource | null> {
	const lib = plugin.settings.compendium.library;
	const key = `${lib.kind}|${lib.location}`;
	if (session && (session.key === key || !lib.location)) return session.source;
	if (!lib.kind || !lib.location) return null;
	const source = await openSource(plugin.app, lib.kind, lib.location);
	const catalog = await new FiveToolsLibrary(source).catalog();
	session = { key, source, catalog };
	return source;
}

const today = () => new Date().toISOString().slice(0, 10);
/** Data importu — zapis ISO (RRRR-MM-DD), jednoznaczny w każdym języku. */
const formatDate = (iso: string) => iso;

export class LibraryModal extends Modal {
	private screen: Screen = "connect";
	private source: DataSource | null = null;
	private catalog: Catalog | null = null;
	private selected: Set<string>;
	private filter = "";
	private edition: "all" | "2014" | "2024" = "all";
	private plan: Plan | null = null;
	private updateRun = false; // „Zaktualizuj moje książki” — nadpisuje część generowaną
	private running = false;
	private cancelled = false;
	private statusEl: HTMLElement | null = null;
	private listEl: HTMLElement | null = null;
	private footerEl: HTMLElement | null = null;
	// formularz połączenia
	private connKind: ConnectKind;
	private connLoc: string;
	private memoryZip: { data: ArrayBuffer; name: string } | null = null;

	constructor(private plugin: CharacterSheetPlugin) {
		super(plugin.app);
		const lib = this.lib;
		this.selected = new Set(lib.books);
		this.connLoc = lib.location;
		// Domyślnie ZIP — działa offline i na telefonie, a strony potrafią blokować automatyczne pobieranie
		this.connKind = lib.kind === "url" ? "url" : /\.zip$/i.test(lib.location) ? "zip" : lib.kind === "path" ? "folder" : "zip";
	}

	private get lib() {
		return this.plugin.settings.compendium.library;
	}

	private get comp() {
		return this.plugin.settings.compendium;
	}

	private save() {
		return this.plugin.saveSettings();
	}

	async onOpen() {
		this.setTitle("5etools Library");
		this.modalEl.addClass("cs-library");
		const key = `${this.lib.kind}|${this.lib.location}`;
		if (session && (session.key === key || !this.lib.location)) {
			this.source = session.source;
			this.catalog = session.catalog;
			this.screen = "books";
		} else if (this.lib.kind && this.lib.location) {
			// Źródło już połączone — od razu lista książek
			this.renderMessage("Loading the book list…");
			try {
				await this.connect(this.lib.kind, this.lib.location);
				this.screen = "books";
			} catch (e) {
				this.screen = "connect";
				this.render();
				this.setStatus(`Could not open the saved source: ${(e as Error).message}`, true);
				return;
			}
		}
		this.render();
	}

	onClose() {
		this.cancelled = true;
		this.contentEl.empty();
	}

	private renderMessage(text: string) {
		this.contentEl.empty();
		this.contentEl.createDiv({ cls: "cs-import-status", text });
	}

	private setStatus(text: string, error = false) {
		if (!this.statusEl) return;
		this.statusEl.setText(text);
		this.statusEl.toggleClass("cs-error-text", error);
	}

	private render() {
		this.contentEl.empty();
		this.statusEl = null;
		if (this.screen === "connect") this.renderConnect();
		else if (this.screen === "books") this.renderBooks();
		else if (this.screen === "preview") this.renderPreview();
		else this.renderRun();
	}

	/* ---------------- 1. połączenie ---------------- */

	private async connect(kind: "url" | "path", location: string, memory?: { data: ArrayBuffer; name: string }) {
		const source = memory ? zipSource(memory.data, memory.name) : await openSource(this.app, kind, location);
		const catalog = await new FiveToolsLibrary(source).catalog();
		this.source = source;
		this.catalog = catalog;
		session = { key: `${kind}|${memory ? "" : location}`, source, catalog };
	}

	private renderConnect() {
		const el = this.contentEl;
		el.createEl("p", {
			text: "Point to the 5etools data once — after that, just tick the books you own. The plugin finds the spells, items and monsters, full book names, spell class lists and descriptions on its own.",
		});
		el.createDiv({
			cls: "cs-import-note",
			text: "5etools data contains content from paid Wizards of the Coast books. Only import books you own. The plugin only goes online when you click \"Connect\" or \"Import\".",
		});

		new Setting(el)
			.setName("Where to get the data")
			.addDropdown((d) =>
				d
					.addOption("url", "Online address")
					.addOption("zip", "ZIP file")
					.addOption("folder", "Folder")
					.setValue(this.connKind)
					.onChange((v) => {
						this.connKind = v as ConnectKind;
						this.render();
					})
			);

		const DESC: Record<ConnectKind, string> = {
			url: "The address of the 5etools site or a mirror (the main address is enough — the plugin finds the data/ folder itself). The site may block automated downloads — use a ZIP file then.",
			zip: "A ZIP of a 5etools source release (Releases of the source repository on GitHub) or the ZIP of the Plutonium module for Foundry — both contain the whole data/ folder. A vault path, or on desktop any path on your disk (no need to copy the file into the vault).",
			folder: "An unpacked 5etools folder or just its data/ folder — in the vault or (on desktop) anywhere on your disk.",
		};
		const PLACEHOLDER: Record<ConnectKind, string> = {
			url: "https://…/",
			zip: "Data/5etools.zip  or  C:\\Users\\…\\5etools.zip",
			folder: "Data/5etools  or  D:\\5etools\\data",
		};
		const loc = new Setting(el).setName(this.connKind === "url" ? "Address" : this.connKind === "zip" ? "ZIP file" : "Folder").setDesc(DESC[this.connKind]);
		loc.addText((t) => {
			t.setPlaceholder(PLACEHOLDER[this.connKind])
				.setValue(this.memoryZip && this.connKind === "zip" ? "" : this.connLoc)
				.onChange((v) => {
					this.connLoc = v.trim();
					this.memoryZip = null;
				});
			t.inputEl.addClass("cs-import-urls");
		});
		if (this.connKind === "zip") {
			const input = el.createEl("input", { attr: { type: "file", accept: ".zip,application/zip" } });
			input.hide();
			loc.addButton((b) => b.setButtonText("Choose file…").onClick(() => input.click()));
			input.addEventListener("change", async () => {
				const file = input.files?.[0];
				if (!file) return;
				const path = pickedFilePath(file);
				if (path) {
					this.connLoc = path; // komputer: zapamiętujemy ścieżkę na dysku
					this.memoryZip = null;
				} else {
					// telefon / brak ścieżki: ZIP tylko w pamięci, na czas tej sesji
					this.setStatus(`Reading ${file.name}…`);
					this.memoryZip = { data: await file.arrayBuffer(), name: file.name };
					this.connLoc = "";
				}
				this.render();
				if (this.memoryZip) this.setStatus(`Selected ${file.name} (for this session — choose it again for the next update).`);
			});
		}

		const imgSetting = new Setting(el).setName("Image address (optional)");
		const example = () => {
			// Przy adresie online pusty adres obrazów = <strona>/img/
			const dataUrl = this.connKind === "url" ? this.connLoc : undefined;
			const base = resolveImageBase(this.lib.imageBase, dataUrl);
			imgSetting.setDesc(
				base
					? `Example image: ${base}spells/XPHB/Fireball.webp — if this address does not open in a browser, fix the field.`
					: "The 5etools site address, the address of its img/ folder, or a folder with the images (with bestiary/, items/, spells/ subfolders). Without it, notes get no tokens or illustrations."
			);
		};
		imgSetting.addText((t) => {
			t.setPlaceholder(this.connKind === "url" ? "empty = <site address>/img/" : "https://…/img/").setValue(this.lib.imageBase).onChange(async (v) => {
				this.lib.imageBase = v.trim();
				example();
				await this.save();
			});
			t.inputEl.addClass("cs-import-urls");
		});
		example();

		const help = el.createEl("details", { cls: "cs-library-help" });
		help.createEl("summary", { text: "Where do I find the data?" });
		const ul = help.createEl("ul");
		ul.createEl("li", { text: "The 5etools site has no download button — it is an app that loads JSON files from its data/ folder (you can see them in the browser developer tools, Network tab)." });
		ul.createEl("li", { text: "The whole data/ folder is in the Releases of the 5etools source repository on GitHub — download the ZIP and point to it here." });
		ul.createEl("li", { text: "The Plutonium module for Foundry VTT ships a full copy of the data/ folder in its ZIP — that ZIP works too." });
		ul.createEl("li", { text: "5etools images are stored separately (an image repository or the site image server) — enter their address in the field above." });

		new Setting(el).addButton((b) =>
			b
				.setButtonText("Connect")
				.setCta()
				.onClick(async () => {
					const kind = this.connKind === "url" ? "url" : "path";
					if (!this.connLoc && !this.memoryZip) return void this.setStatus("Enter an address or a path.", true);
					this.setStatus("Looking for 5etools data…");
					b.setDisabled(true);
					try {
						await this.connect(kind, this.connLoc, this.memoryZip ?? undefined);
						this.lib.kind = kind;
						this.lib.location = this.memoryZip ? "" : this.connLoc;
						await this.save();
						this.screen = "books";
						this.render();
					} catch (e) {
						b.setDisabled(false);
						this.setStatus(`Could not connect: ${(e as Error).message}`, true);
					}
				})
		);
		this.statusEl = el.createDiv({ cls: "cs-import-status" });
	}

	/* ---------------- 2. książki ---------------- */

	private visibleBooks(): BookInfo[] {
		const f = this.filter.trim().toLowerCase();
		return (this.catalog?.books ?? []).filter(
			(b) => (this.edition === "all" || b.edition === this.edition) && (!f || `${b.name} ${b.id}`.toLowerCase().includes(f))
		);
	}

	private renderBooks() {
		const el = this.contentEl;
		const cat = this.catalog!;
		new Setting(el)
			.setName("Source")
			.setDesc(`${this.source?.label ?? ""}${cat.version ? ` · data version ${cat.version}` : ""} · ${cat.books.length} books`)
			.addButton((b) =>
				b.setButtonText("Change source").onClick(() => {
					this.screen = "connect";
					this.render();
				})
			);

		// Filtry i szybkie zestawy
		const bar = el.createDiv({ cls: "cs-library-bar" });
		const search = bar.createEl("input", { cls: "cs-library-search", attr: { type: "search", placeholder: "Search books…" } });
		search.value = this.filter;
		search.addEventListener("input", () => {
			this.filter = search.value;
			this.renderList();
		});
		const ed = bar.createEl("select", { cls: "dropdown" });
		for (const [v, label] of [["all", "All editions"], ["2024", "2024 rules"], ["2014", "2014 rules"]] as const) ed.createEl("option", { value: v, text: label });
		ed.value = this.edition;
		ed.addEventListener("change", () => {
			this.edition = ed.value as typeof this.edition;
			this.renderList();
		});

		const picks = el.createDiv({ cls: "cs-library-picks" });
		const ids = new Set(cat.books.map((b) => b.id));
		const pick = (label: string, books: string[], replace = true) => {
			const btn = picks.createEl("button", { text: label });
			btn.addEventListener("click", () => {
				if (replace) this.selected.clear();
				for (const b of books) if (ids.has(b)) this.selected.add(b);
				this.renderList();
			});
		};
		for (const p of QUICK_PICKS) if (p.books.some((b) => ids.has(b))) pick(p.label, p.books, false);
		const mine = [...new Set([...this.lib.books, ...Object.keys(this.lib.imported)])].filter((b) => ids.has(b));
		if (mine.length) pick(`My books (${mine.length})`, mine);
		pick("Clear all", []);

		this.listEl = el.createDiv({ cls: "cs-library-list" });
		this.footerEl = el.createDiv();
		this.renderList();

		// Opcje importu
		new Setting(el).setName("Import options").setHeading();
		const mats = new Setting(el).setName("Content");
		for (const kind of ["spell", "item", "monster"] as MaterialType[]) {
			mats.addToggle((t) => {
				t.setValue(this.lib.materials.includes(kind)).onChange(async (v) => {
					this.lib.materials = v ? [...new Set([...this.lib.materials, kind])] : this.lib.materials.filter((k) => k !== kind);
					await this.save();
				});
				t.toggleEl.insertAdjacentText("beforebegin", MATERIAL_LABELS[kind]);
			});
		}
		mats.controlEl.addClass("cs-import-kinds");

		new Setting(el)
			.setName("Same entry in several books")
			.setDesc("E.g. Fireball is in both PHB 2014 and PHB 2024. \"Newest version only\" keeps just the newer one when both books are ticked — so the character sheet never has to guess.")
			.addDropdown((d) =>
				d
					.addOption("newest", "Newest version only")
					.addOption("all", "All versions (separate notes)")
					.setValue(this.lib.reprints)
					.onChange(async (v) => {
						this.lib.reprints = v as "newest" | "all";
						await this.save();
					})
			);

		const imageBase = resolveImageBase(this.lib.imageBase, this.source?.label);
		const img = new Setting(el)
			.setName("Images")
			.setDesc(imageBase ? `From: ${imageBase}` : "Enter an image address first (Change source) — without it there will be no images.")
			.addDropdown((d) =>
				d
					.addOption("none", "No images")
					.addOption("links", "Links only (no downloads, needs internet)")
					.addOption("tokens", "Download monster tokens")
					.addOption("all", "Download all (tokens and illustrations)")
					.setValue(this.lib.images)
					.onChange(async (v) => {
						this.lib.images = v as typeof this.lib.images;
						await this.save();
					})
			);
		if (!imageBase) img.descEl.addClass("cs-error-text");

		new Setting(el)
			.setName("Statblock for monsters")
			.setDesc("For the Fantasy Statblocks plugin.")
			.addToggle((t) =>
				t.setValue(this.comp.statblocks).onChange(async (v) => {
					this.comp.statblocks = v;
					await this.save();
				})
			);
		new Setting(el)
			.setName("Notes that already exist")
			.setDesc("\"Update\" replaces only the generated part — whatever you wrote under \"My notes\" stays.")
			.addDropdown((d) =>
				d
					.addOption("skip", "Skip")
					.addOption("update", "Update")
					.setValue(this.comp.overwrite)
					.onChange(async (v) => {
						this.comp.overwrite = v as "skip" | "update";
						await this.save();
					})
			);

		const actions = new Setting(el);
		const imported = Object.keys(this.lib.imported).filter((b) => ids.has(b));
		if (imported.length)
			actions.addButton((b) =>
				b
					.setButtonText(`Update my books (${imported.length})`)
					.setTooltip("Imports all your imported books again and replaces the generated part of their notes.")
					.onClick(() => {
						this.selected = new Set(imported);
						this.updateRun = true;
						this.toPreview();
					})
			);
		actions.addButton((b) =>
			b
				.setButtonText("Next: preview")
				.setCta()
				.onClick(() => {
					this.updateRun = false;
					this.toPreview();
				})
		);
		this.statusEl = el.createDiv({ cls: "cs-import-status" });
	}

	private renderList() {
		const list = this.listEl;
		if (!list) return;
		list.empty();
		const books = this.visibleBooks();
		const version = this.catalog?.version;
		for (const group of GROUP_ORDER) {
			const inGroup = books.filter((b) => b.group === group);
			if (!inGroup.length) continue;
			const chosen = inGroup.filter((b) => this.selected.has(b.id)).length;
			const det = list.createEl("details", { cls: "cs-library-group" });
			det.open = group === "core" || chosen > 0 || !!this.filter.trim();
			det.createEl("summary", { text: `${GROUP_LABELS[group]} (${chosen ? `${chosen}/` : ""}${inGroup.length})` });
			for (const b of inGroup) {
				const row = det.createEl("label", { cls: "cs-import-source cs-library-book" });
				const cb = row.createEl("input", { attr: { type: "checkbox" } });
				cb.checked = this.selected.has(b.id);
				cb.addEventListener("change", () => {
					if (cb.checked) this.selected.add(b.id);
					else this.selected.delete(b.id);
					this.renderFooter();
				});
				const text = row.createDiv({ cls: "cs-library-book-text" });
				text.createDiv({ text: b.name, cls: "cs-strong" });
				const kinds = b.kinds.map((k) => (k === "item" ? `items (${b.items})` : MATERIAL_LABELS[k].toLowerCase())).join(", ");
				text.createDiv({ cls: "cs-label", text: `${b.id} · ${b.edition} rules · ${kinds}` });
				const imp = this.lib.imported[b.id];
				if (imp) {
					const outdated = !!version && !!imp.version && imp.version !== version;
					const pill = row.createSpan({ cls: `cs-library-pill${outdated ? " is-outdated" : ""}`, text: outdated ? "newer data available" : `imported ${formatDate(imp.date)}` });
					pill.setAttr("title", `Imported ${formatDate(imp.date)}${imp.version ? ` (data ${imp.version})` : ""}`);
					const del = row.createEl("button", { cls: "clickable-icon cs-library-remove", attr: { "aria-label": `Delete notes from ${b.name}` } });
					setIcon(del, "trash-2");
					del.addEventListener("click", (ev) => {
						ev.preventDefault();
						ev.stopPropagation();
						void this.removeBook(b);
					});
				}
			}
		}
		if (!books.length) list.createDiv({ cls: "cs-label", text: "No books match the filter." });
		this.renderFooter();
	}

	private renderFooter() {
		const f = this.footerEl;
		if (!f) return;
		f.empty();
		f.addClass("cs-label");
		f.setText(this.selected.size ? `Selected ${this.selected.size}: ${[...this.selected].join(", ")}` : "Tick the books you own.");
	}

	/* ---------------- 3. podgląd ---------------- */

	private toPreview() {
		if (!this.selected.size) return void this.setStatus("Select at least one book.", true);
		if (!this.lib.materials.length) return void this.setStatus("Select at least one content type.", true);
		this.lib.books = [...this.selected];
		void this.save();
		this.plan = null;
		this.screen = "preview";
		this.render();
		void this.buildPlan();
	}

	private async buildPlan() {
		this.cancelled = false;
		this.running = true;
		try {
			const plan = await new FiveToolsLibrary(this.source!).plan({
				books: [...this.selected],
				kinds: this.lib.materials,
				reprints: this.lib.reprints,
				images: this.lib.images,
				imageBase: this.lib.imageBase,
				statblocks: this.comp.statblocks,
				onProgress: (t) => this.setStatus(t),
				isCancelled: () => this.cancelled,
			});
			if (this.cancelled) return;
			this.plan = plan;
		} catch (e) {
			this.setStatus(`Could not prepare the import: ${(e as Error).message}`, true);
			return;
		} finally {
			this.running = false;
		}
		this.render();
	}

	private writer(): CompendiumWriter {
		const mode = this.updateRun ? "update" : this.comp.overwrite;
		const download = this.lib.images === "tokens" || this.lib.images === "all";
		return new CompendiumWriter(this.app, this.comp.folder, mode, download ? fetchImage : undefined, this.lib.images === "links");
	}

	private renderPreview() {
		const el = this.contentEl;
		if (!this.plan) {
			el.createEl("p", { text: `Preparing notes from ${this.selected.size} books…` });
			this.statusEl = el.createDiv({ cls: "cs-import-status" });
			new Setting(el).addButton((b) =>
				b.setButtonText("Cancel").onClick(() => {
					this.cancelled = true;
					this.screen = "books";
					this.render();
				})
			);
			return;
		}
		const plan = this.plan;
		const count = (k: MaterialType) => plan.entries.filter((e) => e.kind === k).length;
		const pv = this.writer().preview(plan.entries);
		const kinds = this.lib.materials.map((k) => `${MATERIAL_LABELS[k].toLowerCase()}: ${count(k)}`).join(" · ");

		el.createEl("h4", { text: `${plan.entries.length} notes — ${kinds}` });
		const ul = el.createEl("ul", { cls: "cs-library-summary" });
		ul.createEl("li", { text: `New: ${pv.create} · to update: ${pv.update} · skipped (already exist): ${pv.skip}` });
		if (this.updateRun) ul.createEl("li", { text: "Update: only the generated part is replaced, your own notes stay." });
		if (plan.reprintsSkipped) ul.createEl("li", { text: `Older versions skipped because a newer version is in the selected books: ${plan.reprintsSkipped}` });
		// Obrazy liczą się tylko dla notatek, które naprawdę zapiszemy (pominięte nie pobierają obrazów)
		const share = plan.entries.length ? (pv.create + pv.update) / plan.entries.length : 0;
		const all = estimateImages(this.lib.images === "none" ? [] : plan.entries);
		const img = { count: Math.round(all.count * share), mb: Math.max(1, Math.round(all.mb * share)) };
		if (this.lib.images === "links") ul.createEl("li", { text: `Images: ${img.count} links (nothing is downloaded)` });
		else if (this.lib.images !== "none" && img.count) ul.createEl("li", { text: `Images to download: up to ${img.count} (about ~${img.mb} MB; not every entry has an image at the source)` });
		ul.createEl("li", { text: `Folder: ${this.comp.folder}` });

		const books = el.createEl("details", { cls: "cs-library-group" });
		books.createEl("summary", { text: "Per book" });
		const names = new Map(this.catalog!.books.map((b) => [b.id, b.name]));
		const tbl = books.createEl("ul");
		for (const id of this.selected) {
			const c = plan.perBook[id] ?? {};
			const parts = (["spell", "item", "monster"] as MaterialType[]).filter((k) => c[k]).map((k) => `${MATERIAL_LABELS[k].toLowerCase()}: ${c[k]}`);
			tbl.createEl("li", { text: `${names.get(id) ?? id} — ${parts.join(", ") || "nothing to import (e.g. everything has a newer version)"}` });
		}
		if (plan.warnings.length) {
			const w = el.createEl("details", { cls: "cs-library-group" });
			w.createEl("summary", { text: `Warnings (${plan.warnings.length})` });
			const wl = w.createEl("ul");
			for (const msg of plan.warnings.slice(0, 50)) wl.createEl("li", { text: msg });
		}

		new Setting(el)
			.addButton((b) =>
				b.setButtonText("Back").onClick(() => {
					this.screen = "books";
					this.render();
				})
			)
			.addButton((b) =>
				b
					.setButtonText(pv.create + pv.update ? "Import" : "Nothing to save")
					.setCta()
					.setDisabled(!(pv.create + pv.update))
					.onClick(() => {
						this.screen = "run";
						this.render();
						void this.run();
					})
			);
		this.statusEl = el.createDiv({ cls: "cs-import-status" });
	}

	/* ---------------- 4. import ---------------- */

	private renderRun() {
		const el = this.contentEl;
		el.createEl("h4", { text: this.running ? "Importing…" : "Import" });
		this.statusEl = el.createDiv({ cls: "cs-import-status" });
		const s = new Setting(el);
		if (this.running) s.addButton((b) => b.setButtonText("Cancel").onClick(() => (this.cancelled = true)));
	}

	private async run() {
		const plan = this.plan!;
		this.cancelled = false;
		this.running = true;
		this.render();
		let summaryText = "";
		let problems: string[] = [];
		try {
			const s = await this.writer().write(plan.entries, (d, t) => this.setStatus(`Saving notes… ${d} / ${t}`), () => this.cancelled);
			this.plugin.compendium.rebuild();
			problems = [...plan.warnings, ...s.failed];
			const imgs = this.lib.images === "tokens" || this.lib.images === "all" ? ` Images: ${s.images} downloaded${s.imagesMissing ? `, ${s.imagesMissing} unavailable at the source` : ""}.` : "";
			summaryText = `Done: created ${s.created}, updated ${s.updated}, skipped ${s.skipped}.${imgs}${this.cancelled ? " Stopped before the end." : ""}`;
			if (!this.cancelled) {
				for (const id of this.selected) this.lib.imported[id] = { date: today(), version: this.catalog?.version };
				await this.save();
			}
		} catch (e) {
			summaryText = `Stopped: ${(e as Error).message}`;
		} finally {
			this.running = false;
		}

		const logPath = problems.length ? await this.writeLog(summaryText, problems) : null;
		this.render();
		this.setStatus(problems.length ? `${summaryText}\nWarnings: ${problems.length} — details in the log note.` : summaryText, summaryText.startsWith("Stopped"));
		new Notice(summaryText, 8000);
		const s = new Setting(this.contentEl);
		if (logPath)
			s.addButton((b) =>
				b.setButtonText("Open log").onClick(async () => {
					const f = this.app.vault.getAbstractFileByPath(logPath);
					if (f instanceof TFile) await this.app.workspace.getLeaf(true).openFile(f);
					this.close();
				})
			);
		s.addButton((b) =>
			b.setButtonText("Back to the book list").onClick(() => {
				this.screen = "books";
				this.render();
			})
		);
		s.addButton((b) => b.setButtonText("Close").setCta().onClick(() => this.close()));
	}

	/** Notatka z problemami ostatniego importu (nadpisywana przy każdym imporcie). */
	private async writeLog(summary: string, problems: string[]): Promise<string | null> {
		const path = normalizePath(`${this.comp.folder}/5etools import log.md`);
		const text = [
			`# 5etools import — ${formatDate(today())}`,
			"",
			summary,
			"",
			`Books: ${[...this.selected].join(", ")}`,
			"",
			"## Warnings",
			"",
			...problems.map((p) => `- ${p}`),
			"",
		].join("\n");
		try {
			const existing = this.app.vault.getAbstractFileByPath(path);
			if (existing instanceof TFile) await this.app.vault.modify(existing, text);
			else await this.app.vault.create(path, text);
			return path;
		} catch {
			return null;
		}
	}

	/* ---------------- usuwanie książki ---------------- */

	private async removeBook(book: BookInfo) {
		const idx = this.plugin.compendium;
		const hits = (["spell", "item", "monster"] as MaterialType[]).flatMap((k) => idx.list(k)).filter((h) => h.fm.source === book.id);
		const keep: TFile[] = [];
		const remove: TFile[] = [];
		for (const h of hits) (hasUserContent(await this.app.vault.cachedRead(h.file)) ? keep : remove).push(h.file);

		const ok = await confirm(
			this.app,
			`Delete notes from "${book.name}"?`,
			`${remove.length} notes (with their images) will be moved to the trash.${keep.length ? ` ${keep.length} notes with your own text under \"My notes\" will stay.` : ""}`
		);
		if (!ok) return;
		const imagesDir = normalizePath(`${this.comp.folder}/Images`) + "/";
		let images = 0;
		for (const file of remove) {
			const text = await this.app.vault.cachedRead(file);
			for (const m of text.matchAll(/!\[\[([^\]|]+)/g)) {
				const img = this.app.vault.getAbstractFileByPath(normalizePath(m[1]));
				if (img instanceof TFile && img.path.startsWith(imagesDir)) {
					await this.app.fileManager.trashFile(img);
					images++;
				}
			}
			await this.app.fileManager.trashFile(file);
		}
		delete this.lib.imported[book.id];
		this.selected.delete(book.id);
		await this.save();
		idx.rebuild();
		new Notice(`Deleted ${remove.length} notes and ${images} images from "${book.name}".${keep.length ? ` Kept ${keep.length} with your own notes.` : ""}`);
		this.render();
	}
}

/** Proste okno potwierdzenia. */
function confirm(app: App, title: string, text: string): Promise<boolean> {
	return new Promise((resolve) => {
		const m = new Modal(app);
		let answered = false;
		m.setTitle(title);
		m.contentEl.createEl("p", { text });
		new Setting(m.contentEl)
			.addButton((b) => b.setButtonText("Cancel").onClick(() => m.close()))
			.addButton((b) =>
				b
					.setButtonText("Delete")
					.setWarning()
					.onClick(() => {
						answered = true;
						m.close();
					})
			);
		m.onClose = () => resolve(answered);
		m.open();
	});
}
