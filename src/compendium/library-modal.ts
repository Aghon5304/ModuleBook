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

const today = () => new Date().toISOString().slice(0, 10);
const formatDate = (iso: string) => {
	const [y, m, d] = iso.split("-");
	return d && m && y ? `${+d}.${m}.${y}` : iso;
};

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
		this.setTitle("Biblioteka 5etools");
		this.modalEl.addClass("cs-library");
		const key = `${this.lib.kind}|${this.lib.location}`;
		if (session && (session.key === key || !this.lib.location)) {
			this.source = session.source;
			this.catalog = session.catalog;
			this.screen = "books";
		} else if (this.lib.kind && this.lib.location) {
			// Źródło już połączone — od razu lista książek
			this.renderMessage("Wczytuję listę książek…");
			try {
				await this.connect(this.lib.kind, this.lib.location);
				this.screen = "books";
			} catch (e) {
				this.screen = "connect";
				this.render();
				this.setStatus(`Nie udało się otworzyć zapisanego źródła: ${(e as Error).message}`, true);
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
			text: "Wskaż dane 5etools raz — potem wystarczy zaznaczyć książki, które masz. Plugin sam znajdzie w nich czary, przedmioty i potwory, pełne nazwy książek, klasy czarów i opisy.",
		});
		el.createDiv({
			cls: "cs-import-note",
			text: "Dane 5etools zawierają treści z płatnych podręczników Wizards of the Coast. Importuj tylko książki, które posiadasz. Plugin łączy się z siecią tylko po kliknięciu „Połącz” lub „Importuj”.",
		});

		new Setting(el)
			.setName("Skąd wziąć dane")
			.addDropdown((d) =>
				d
					.addOption("url", "Adres online")
					.addOption("zip", "Plik ZIP")
					.addOption("folder", "Folder")
					.setValue(this.connKind)
					.onChange((v) => {
						this.connKind = v as ConnectKind;
						this.render();
					})
			);

		const DESC: Record<ConnectKind, string> = {
			url: "Adres strony 5etools albo jej kopii (wystarczy główny adres — folder data/ plugin znajdzie sam). Strona może blokować automatyczne pobieranie — wtedy użyj pliku ZIP.",
			zip: "ZIP z wydaniem źródeł 5etools (Releases repozytorium na GitHubie) albo ZIP modułu Plutonium do Foundry — oba zawierają cały folder data/. Ścieżka w vaulcie, a na komputerze także dowolna ścieżka na dysku (nie trzeba kopiować pliku do vaulta).",
			folder: "Rozpakowany folder 5etools albo sam folder data/ — w vaulcie lub (na komputerze) gdziekolwiek na dysku.",
		};
		const PLACEHOLDER: Record<ConnectKind, string> = {
			url: "https://…/",
			zip: "Dane/5etools.zip  albo  C:\\Users\\…\\5etools.zip",
			folder: "Dane/5etools  albo  D:\\5etools\\data",
		};
		const loc = new Setting(el).setName(this.connKind === "url" ? "Adres" : this.connKind === "zip" ? "Plik ZIP" : "Folder").setDesc(DESC[this.connKind]);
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
			loc.addButton((b) => b.setButtonText("Wybierz plik…").onClick(() => input.click()));
			input.addEventListener("change", async () => {
				const file = input.files?.[0];
				if (!file) return;
				const path = pickedFilePath(file);
				if (path) {
					this.connLoc = path; // komputer: zapamiętujemy ścieżkę na dysku
					this.memoryZip = null;
				} else {
					// telefon / brak ścieżki: ZIP tylko w pamięci, na czas tej sesji
					this.setStatus(`Wczytuję ${file.name}…`);
					this.memoryZip = { data: await file.arrayBuffer(), name: file.name };
					this.connLoc = "";
				}
				this.render();
				if (this.memoryZip) this.setStatus(`Wybrano ${file.name} (na czas tej sesji — przy następnej aktualizacji wybierz go ponownie).`);
			});
		}

		new Setting(el)
			.setName("Adres obrazów (opcjonalnie)")
			.setDesc("Adres URL albo folder z obrazami 5etools (folder img/ z podfolderami bestiary/, items/, spells/). Bez niego notatki nie dostaną tokenów ani ilustracji.")
			.addText((t) => {
				t.setPlaceholder("https://…/img/").setValue(this.lib.imageBase).onChange(async (v) => {
					this.lib.imageBase = v.trim();
					await this.save();
				});
				t.inputEl.addClass("cs-import-urls");
			});

		const help = el.createEl("details", { cls: "cs-library-help" });
		help.createEl("summary", { text: "Gdzie znaleźć dane?" });
		const ul = help.createEl("ul");
		ul.createEl("li", { text: "Strona 5etools nie udostępnia pobierania z poziomu przeglądarki — jej treść to aplikacja, która wczytuje pliki JSON z folderu data/ (widać je w narzędziach deweloperskich, karta Sieć)." });
		ul.createEl("li", { text: "Cały folder data/ jest w wydaniach (Releases) repozytorium źródeł 5etools na GitHubie — pobierz ZIP i wskaż go tutaj." });
		ul.createEl("li", { text: "Moduł Plutonium do Foundry VTT ma w swoim pliku ZIP pełną kopię folderu data/ — ten ZIP też zadziała." });
		ul.createEl("li", { text: "Obrazy 5etools leżą osobno (repozytorium obrazów albo serwer obrazów strony) — podaj ich adres w polu wyżej." });

		new Setting(el).addButton((b) =>
			b
				.setButtonText("Połącz")
				.setCta()
				.onClick(async () => {
					const kind = this.connKind === "url" ? "url" : "path";
					if (!this.connLoc && !this.memoryZip) return void this.setStatus("Podaj adres albo ścieżkę.", true);
					this.setStatus("Szukam danych 5etools…");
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
						this.setStatus(`Nie udało się połączyć: ${(e as Error).message}`, true);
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
			.setName("Źródło")
			.setDesc(`${this.source?.label ?? ""}${cat.version ? ` · dane w wersji ${cat.version}` : ""} · ${cat.books.length} książek`)
			.addButton((b) =>
				b.setButtonText("Zmień źródło").onClick(() => {
					this.screen = "connect";
					this.render();
				})
			);

		// Filtry i szybkie zestawy
		const bar = el.createDiv({ cls: "cs-library-bar" });
		const search = bar.createEl("input", { cls: "cs-library-search", attr: { type: "search", placeholder: "Szukaj książki…" } });
		search.value = this.filter;
		search.addEventListener("input", () => {
			this.filter = search.value;
			this.renderList();
		});
		const ed = bar.createEl("select", { cls: "dropdown" });
		for (const [v, label] of [["all", "Wszystkie edycje"], ["2024", "Zasady 2024"], ["2014", "Zasady 2014"]] as const) ed.createEl("option", { value: v, text: label });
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
		if (mine.length) pick(`Moje książki (${mine.length})`, mine);
		pick("Odznacz wszystkie", []);

		this.listEl = el.createDiv({ cls: "cs-library-list" });
		this.footerEl = el.createDiv();
		this.renderList();

		// Opcje importu
		new Setting(el).setName("Opcje importu").setHeading();
		const mats = new Setting(el).setName("Materiały");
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
			.setName("Ten sam wpis w kilku książkach")
			.setDesc("Np. Fireball jest i w PHB 2014, i w PHB 2024. „Najnowsza wersja” bierze tylko nowszą, gdy zaznaczysz obie książki — karta postaci nie musi wtedy zgadywać.")
			.addDropdown((d) =>
				d
					.addOption("newest", "Tylko najnowsza wersja")
					.addOption("all", "Wszystkie wersje (osobne notatki)")
					.setValue(this.lib.reprints)
					.onChange(async (v) => {
						this.lib.reprints = v as "newest" | "all";
						await this.save();
					})
			);

		const img = new Setting(el)
			.setName("Obrazy")
			.setDesc(this.lib.imageBase ? `Z: ${this.lib.imageBase}` : "Najpierw podaj adres obrazów (Zmień źródło) — bez niego obrazów nie będzie.")
			.addDropdown((d) =>
				d
					.addOption("none", "Bez obrazów")
					.addOption("links", "Tylko linki (nic nie pobiera, wymaga internetu)")
					.addOption("tokens", "Pobierz tokeny potworów")
					.addOption("all", "Pobierz wszystkie (tokeny i ilustracje)")
					.setValue(this.lib.images)
					.onChange(async (v) => {
						this.lib.images = v as typeof this.lib.images;
						await this.save();
					})
			);
		if (!this.lib.imageBase) img.descEl.addClass("cs-error-text");

		new Setting(el)
			.setName("Blok statblock dla potworów")
			.setDesc("Dla pluginu Fantasy Statblocks.")
			.addToggle((t) =>
				t.setValue(this.comp.statblocks).onChange(async (v) => {
					this.comp.statblocks = v;
					await this.save();
				})
			);
		new Setting(el)
			.setName("Notatki, które już są")
			.setDesc("„Zaktualizuj” podmienia tylko część wygenerowaną — Twoje dopiski pod „Moje notatki” zostają.")
			.addDropdown((d) =>
				d
					.addOption("skip", "Pomiń")
					.addOption("update", "Zaktualizuj")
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
					.setButtonText(`Zaktualizuj moje książki (${imported.length})`)
					.setTooltip("Pobiera ponownie wszystkie zaimportowane książki i podmienia część wygenerowaną notatek.")
					.onClick(() => {
						this.selected = new Set(imported);
						this.updateRun = true;
						this.toPreview();
					})
			);
		actions.addButton((b) =>
			b
				.setButtonText("Dalej: podgląd")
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
				const kinds = b.kinds.map((k) => (k === "item" ? `przedmioty (${b.items})` : MATERIAL_LABELS[k].toLowerCase())).join(", ");
				text.createDiv({ cls: "cs-label", text: `${b.id} · zasady ${b.edition} · ${kinds}` });
				const imp = this.lib.imported[b.id];
				if (imp) {
					const outdated = !!version && !!imp.version && imp.version !== version;
					const pill = row.createSpan({ cls: `cs-library-pill${outdated ? " is-outdated" : ""}`, text: outdated ? "jest nowsza wersja" : `zaimportowano ${formatDate(imp.date)}` });
					pill.setAttr("title", `Zaimportowano ${formatDate(imp.date)}${imp.version ? ` (dane ${imp.version})` : ""}`);
					const del = row.createEl("button", { cls: "clickable-icon cs-library-remove", attr: { "aria-label": `Usuń notatki z ${b.name}` } });
					setIcon(del, "trash-2");
					del.addEventListener("click", (ev) => {
						ev.preventDefault();
						ev.stopPropagation();
						void this.removeBook(b);
					});
				}
			}
		}
		if (!books.length) list.createDiv({ cls: "cs-label", text: "Brak książek pasujących do filtra." });
		this.renderFooter();
	}

	private renderFooter() {
		const f = this.footerEl;
		if (!f) return;
		f.empty();
		f.addClass("cs-label");
		f.setText(this.selected.size ? `Zaznaczono ${this.selected.size}: ${[...this.selected].join(", ")}` : "Zaznacz książki, które posiadasz.");
	}

	/* ---------------- 3. podgląd ---------------- */

	private toPreview() {
		if (!this.selected.size) return void this.setStatus("Zaznacz przynajmniej jedną książkę.", true);
		if (!this.lib.materials.length) return void this.setStatus("Zaznacz przynajmniej jeden rodzaj materiałów.", true);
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
			this.setStatus(`Nie udało się przygotować importu: ${(e as Error).message}`, true);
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
			el.createEl("p", { text: `Przygotowuję notatki z ${this.selected.size} książek…` });
			this.statusEl = el.createDiv({ cls: "cs-import-status" });
			new Setting(el).addButton((b) =>
				b.setButtonText("Anuluj").onClick(() => {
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

		el.createEl("h4", { text: `${plan.entries.length} notatek — ${kinds}` });
		const ul = el.createEl("ul", { cls: "cs-library-summary" });
		ul.createEl("li", { text: `Nowe: ${pv.create} · do aktualizacji: ${pv.update} · pominięte (już są): ${pv.skip}` });
		if (this.updateRun) ul.createEl("li", { text: "Aktualizacja: podmieniana jest tylko część wygenerowana, Twoje dopiski zostają." });
		if (plan.reprintsSkipped) ul.createEl("li", { text: `Pominięto starsze wersje wpisów, które mają nowszą wersję w zaznaczonych książkach: ${plan.reprintsSkipped}` });
		// Obrazy liczą się tylko dla notatek, które naprawdę zapiszemy (pominięte nie pobierają obrazów)
		const share = plan.entries.length ? (pv.create + pv.update) / plan.entries.length : 0;
		const all = estimateImages(this.lib.images === "none" ? [] : plan.entries);
		const img = { count: Math.round(all.count * share), mb: Math.max(1, Math.round(all.mb * share)) };
		if (this.lib.images === "links") ul.createEl("li", { text: `Obrazy: ${img.count} linków (nic nie jest pobierane)` });
		else if (this.lib.images !== "none" && img.count) ul.createEl("li", { text: `Obrazy do pobrania: do ${img.count} (szacunkowo ~${img.mb} MB; nie każdy wpis ma obraz u źródła)` });
		ul.createEl("li", { text: `Folder: ${this.comp.folder}` });

		const books = el.createEl("details", { cls: "cs-library-group" });
		books.createEl("summary", { text: "Z podziałem na książki" });
		const names = new Map(this.catalog!.books.map((b) => [b.id, b.name]));
		const tbl = books.createEl("ul");
		for (const id of this.selected) {
			const c = plan.perBook[id] ?? {};
			const parts = (["spell", "item", "monster"] as MaterialType[]).filter((k) => c[k]).map((k) => `${MATERIAL_LABELS[k].toLowerCase()}: ${c[k]}`);
			tbl.createEl("li", { text: `${names.get(id) ?? id} — ${parts.join(", ") || "nic do importu (np. wszystko ma nowszą wersję)"}` });
		}
		if (plan.warnings.length) {
			const w = el.createEl("details", { cls: "cs-library-group" });
			w.createEl("summary", { text: `Uwagi (${plan.warnings.length})` });
			const wl = w.createEl("ul");
			for (const msg of plan.warnings.slice(0, 50)) wl.createEl("li", { text: msg });
		}

		new Setting(el)
			.addButton((b) =>
				b.setButtonText("Wstecz").onClick(() => {
					this.screen = "books";
					this.render();
				})
			)
			.addButton((b) =>
				b
					.setButtonText(pv.create + pv.update ? "Importuj" : "Nic do zapisania")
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
		el.createEl("h4", { text: this.running ? "Importuję…" : "Import" });
		this.statusEl = el.createDiv({ cls: "cs-import-status" });
		const s = new Setting(el);
		if (this.running) s.addButton((b) => b.setButtonText("Anuluj").onClick(() => (this.cancelled = true)));
	}

	private async run() {
		const plan = this.plan!;
		this.cancelled = false;
		this.running = true;
		this.render();
		let summaryText = "";
		let problems: string[] = [];
		try {
			const s = await this.writer().write(plan.entries, (d, t) => this.setStatus(`Zapisuję notatki… ${d} / ${t}`), () => this.cancelled);
			this.plugin.compendium.rebuild();
			problems = [...plan.warnings, ...s.failed];
			const imgs = this.lib.images === "tokens" || this.lib.images === "all" ? ` Obrazy: ${s.images} pobranych${s.imagesMissing ? `, ${s.imagesMissing} niedostępnych u źródła` : ""}.` : "";
			summaryText = `Gotowe: utworzono ${s.created}, zaktualizowano ${s.updated}, pominięto ${s.skipped}.${imgs}${this.cancelled ? " Przerwano przed końcem." : ""}`;
			if (!this.cancelled) {
				for (const id of this.selected) this.lib.imported[id] = { date: today(), version: this.catalog?.version };
				await this.save();
			}
		} catch (e) {
			summaryText = `Przerwano: ${(e as Error).message}`;
		} finally {
			this.running = false;
		}

		const logPath = problems.length ? await this.writeLog(summaryText, problems) : null;
		this.render();
		this.setStatus(problems.length ? `${summaryText}\nUwagi: ${problems.length} — szczegóły w notatce z logiem.` : summaryText, summaryText.startsWith("Przerwano"));
		new Notice(summaryText, 8000);
		const s = new Setting(this.contentEl);
		if (logPath)
			s.addButton((b) =>
				b.setButtonText("Otwórz log").onClick(async () => {
					const f = this.app.vault.getAbstractFileByPath(logPath);
					if (f instanceof TFile) await this.app.workspace.getLeaf(true).openFile(f);
					this.close();
				})
			);
		s.addButton((b) =>
			b.setButtonText("Wróć do listy książek").onClick(() => {
				this.screen = "books";
				this.render();
			})
		);
		s.addButton((b) => b.setButtonText("Zamknij").setCta().onClick(() => this.close()));
	}

	/** Notatka z problemami ostatniego importu (nadpisywana przy każdym imporcie). */
	private async writeLog(summary: string, problems: string[]): Promise<string | null> {
		const path = normalizePath(`${this.comp.folder}/Import 5etools — log.md`);
		const text = [
			`# Import 5etools — ${formatDate(today())}`,
			"",
			summary,
			"",
			`Książki: ${[...this.selected].join(", ")}`,
			"",
			"## Uwagi",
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
			`Usunąć notatki z „${book.name}”?`,
			`Do kosza trafi ${remove.length} notatek (z ich obrazami).${keep.length ? ` ${keep.length} notatek z Twoimi dopiskami pod „Moje notatki” zostanie.` : ""}`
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
		new Notice(`Usunięto ${remove.length} notatek i ${images} obrazów z „${book.name}”.${keep.length ? ` Zostawiono ${keep.length} z Twoimi dopiskami.` : ""}`);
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
			.addButton((b) => b.setButtonText("Anuluj").onClick(() => m.close()))
			.addButton((b) =>
				b
					.setButtonText("Usuń")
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
