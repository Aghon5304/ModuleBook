import { App, PluginSettingTab, Setting, normalizePath } from "obsidian";
import type CharacterSheetPlugin from "../main";
import { HomebrewModal } from "./compendium/homebrew-modal";
import { ImportModal } from "./compendium/import-modal";
import { LibraryModal } from "./compendium/library-modal";
import { SECTION_IDS, formatPresets, parsePresets, resolveView, toList } from "./view-config";

export class CharacterSheetSettingTab extends PluginSettingTab {
	constructor(app: App, private plugin: CharacterSheetPlugin) {
		super(app, plugin);
	}

	display() {
		const el = this.containerEl;
		el.empty();
		const c = this.plugin.settings.compendium;
		const idx = this.plugin.compendium;

		this.sheetSettings(el);

		new Setting(el).setName("Kompendium: czary, przedmioty, potwory").setHeading();

		new Setting(el)
			.setName("Pobierz materiały")
			.setDesc("Wybierz źródło, podaj jego adres, zaznacz materiały i książki, a plugin zapisze je jako notatki.")
			.addButton((b) => b.setButtonText("Pobierz materiały…").setCta().onClick(() => new ImportModal(this.plugin).open()));

		const lib = c.library;
		const imported = Object.keys(lib.imported);
		new Setting(el)
			.setName("Biblioteka 5etools")
			.setDesc(
				lib.kind
					? `Połączono: ${lib.location || "plik ZIP z tej sesji"}.${imported.length ? ` Zaimportowane książki: ${imported.join(", ")}.` : ""}`
					: "Wskaż raz pełne dane 5etools (adres, plik ZIP albo folder), a potem zaznaczaj książki, które masz — z pełnymi nazwami, podglądem i aktualizacją."
			)
			.addButton((b) => b.setButtonText("Otwórz bibliotekę…").onClick(() => new LibraryModal(this.plugin).open()));

		new Setting(el)
			.setName("Ikona biblioteki na pasku bocznym")
			.setDesc("Pokazuje ikonę Biblioteki 5etools na lewym pasku. Bez niej bibliotekę otworzysz komendą „Biblioteka 5etools (wybierz książki)” albo przyciskiem wyżej.")
			.addToggle((t) =>
				t.setValue(lib.ribbon).onChange(async (v) => {
					lib.ribbon = v;
					await this.plugin.saveSettings();
					this.plugin.updateLibraryRibbon();
				})
			);

		new Setting(el)
			.setName("Kreator homebrew")
			.setDesc("Własny czar, przedmiot lub potwór z podpowiedziami w polach — zapisany w tym samym formacie co pobrane materiały.")
			.addButton((b) => b.setButtonText("Czar").onClick(() => new HomebrewModal(this.plugin, "spell").open()))
			.addButton((b) => b.setButtonText("Przedmiot").onClick(() => new HomebrewModal(this.plugin, "item").open()))
			.addButton((b) => b.setButtonText("Potwór").onClick(() => new HomebrewModal(this.plugin, "monster").open()));

		new Setting(el)
			.setName("Domyślne źródło homebrew")
			.setDesc("Np. nazwa kampanii. Kreator wpisze je w nowych wpisach (można zmienić przy każdym).")
			.addText((t) =>
				t.setPlaceholder("Homebrew").setValue(c.homebrewSource).onChange(async (v) => {
					c.homebrewSource = v.trim() || "Homebrew";
					await this.plugin.saveSettings();
				})
			);

		new Setting(el)
			.setName("Folder kompendium")
			.setDesc("Tu trafiają pobrane notatki (podfoldery Spells, Items, Monsters). Karta postaci szuka w nim czarów i przedmiotów.")
			.addText((t) =>
				t.setPlaceholder("Assets/5etools").setValue(c.folder).onChange(async (v) => {
					c.folder = normalizePath(v.trim() || "Assets/5etools");
					await this.plugin.saveSettings();
					idx.rebuildSoon();
				})
			);

		new Setting(el)
			.setName("Linkuj materiały z karty postaci")
			.setDesc("Czary i przedmioty wpisane samą nazwą (np. „Fireball”) stają się linkami do notatek kompendium, a brakujące pola (poziom, szkoła, obrażenia…) uzupełniają się z nich. Podczas pisania bloku character pod spells, inventory i attacks pojawiają się podpowiedzi nazw z kompendium.")
			.addToggle((t) =>
				t.setValue(c.autoLink).onChange(async (v) => {
					c.autoLink = v;
					await this.plugin.saveSettings();
					this.plugin.refreshSheets();
				})
			);

		new Setting(el)
			.setName("Istniejące notatki przy ponownym pobraniu")
			.setDesc("„Zaktualizuj” podmienia tylko część wygenerowaną — Twoje dopiski pod nagłówkiem „Moje notatki” zostają.")
			.addDropdown((d) =>
				d
					.addOption("skip", "Pomiń")
					.addOption("update", "Zaktualizuj")
					.setValue(c.overwrite)
					.onChange(async (v) => {
						c.overwrite = v as "skip" | "update";
						await this.plugin.saveSettings();
					})
			);

		new Setting(el)
			.setName("Pobieraj obrazy")
			.setDesc("Obrazy czarów, przedmiotów i potworów (jeśli źródło je ma) trafiają do <folder>/Images i są osadzane w notatkach.")
			.addToggle((t) =>
				t.setValue(c.images).onChange(async (v) => {
					c.images = v;
					await this.plugin.saveSettings();
				})
			);

		new Setting(el)
			.setName("Blok statblock dla potworów")
			.setDesc("Dodaje do notatek potworów blok ```statblock dla pluginu Fantasy Statblocks.")
			.addToggle((t) =>
				t.setValue(c.statblocks).onChange(async (v) => {
					c.statblocks = v;
					await this.plugin.saveSettings();
				})
			);

		new Setting(el)
			.setName("Stan kompendium")
			.setDesc(`Czary: ${idx.count("spell")} · Przedmioty: ${idx.count("item")} · Potwory: ${idx.count("monster")}`)
			.addExtraButton((b) =>
				b.setIcon("refresh-cw").setTooltip("Przeskanuj folder").onClick(() => {
					idx.rebuild();
					this.display();
				})
			);

		const info = el.createDiv({ cls: "cs-settings-info" });
		info.createEl("p", { text: "Dostępne źródła:" });
		const ul = info.createEl("ul");
		ul.createEl("li", { text: "Open5e — otwarte API z SRD 5.1 i 5.2 oraz materiałami innych wydawców na otwartych licencjach. Działa od razu." });
		ul.createEl("li", { text: "D&D 5e API (dnd5eapi.co) — SRD 5.1 (zasady 2014). Działa od razu." });
		ul.createEl("li", { text: "Pliki JSON — Twoje własne pliki lub foldery (adres URL albo ścieżka w vaulcie). Format jest rozpoznawany sam: 5etools (także homebrew i pliki fluff z obrazami), eksporty Open5e i D&D 5e API. Importuj tylko książki, które posiadasz." });
		info.createEl("p", {
			text: "D&D Beyond nie udostępnia publicznego API, więc nie da się z niego pobierać materiałów. Plugin łączy się z siecią tylko po kliknięciu „Pobierz” i tylko z adresem, który podasz.",
		});

		if (!this.plugin.settings.sheet.rolls) return;
		new Setting(el)
			.setName("Tryb rzutów k20")
			.addDropdown((d) =>
				d
					.addOption("normal", "Zwykły rzut")
					.addOption("adv", "Ułatwienie")
					.addOption("dis", "Utrudnienie")
					.setValue(this.plugin.settings.rollMode)
					.onChange(async (v) => {
						this.plugin.settings.rollMode = v as "normal" | "adv" | "dis";
						await this.plugin.saveSettings();
						this.plugin.app.workspace.trigger("dnd-cs:roll-mode");
					})
			);
	}

	private sheetSettings(el: HTMLElement) {
		const sh = this.plugin.settings.sheet;
		const save = async () => {
			await this.plugin.saveSettings();
			this.plugin.refreshSheets();
		};
		new Setting(el).setName("Karta postaci").setHeading();

		const sections = new Setting(el)
			.setName("Domyślne sekcje")
			.setDesc(`Kolejność sekcji pełnej karty (blok character bez pola sheet.show i panel boczny). Dostępne: ${SECTION_IDS.join(", ")}, custom.<id> oraz nazwy zestawów.`)
			.addTextArea((t) => {
				t.setValue(sh.defaultSections.join(", ")).onChange(async (v) => {
					const list = toList(v);
					const check = resolveView({ show: list }, [], sh.presets);
					sections.descEl.toggleClass("cs-error-text", check.errors.length > 0);
					if (check.errors.length) return;
					sh.defaultSections = list;
					await save();
				});
				t.inputEl.rows = 3;
				t.inputEl.addClass("cs-import-urls");
			});

		const presets = new Setting(el)
			.setName("Zestawy sekcji")
			.setDesc("Jeden zestaw w linii: „nazwa: sekcja, sekcja”. Użyjesz ich w show, np. show: walka. Zestaw „drużyna” to domyślne kolumny tabeli drużyny.")
			.addTextArea((t) => {
				t.setValue(formatPresets(sh.presets)).onChange(async (v) => {
					const parsed = parsePresets(v);
					const errors = Object.values(parsed).flatMap((ids) => resolveView({ show: ids }, [], {}).errors);
					presets.descEl.toggleClass("cs-error-text", errors.length > 0);
					if (errors.length) return;
					sh.presets = parsed;
					await save();
				});
				t.inputEl.rows = 5;
				t.inputEl.addClass("cs-import-urls");
			});

		new Setting(el)
			.setName("Domyślny układ")
			.setDesc("Kompaktowy: każda sekcja w jednej–dwóch liniach. Blok może to nadpisać polem layout.")
			.addDropdown((d) =>
				d
					.addOption("full", "Pełny")
					.addOption("compact", "Kompaktowy")
					.setValue(sh.layout)
					.onChange(async (v) => {
						sh.layout = v as "full" | "compact";
						await save();
					})
			);

		new Setting(el)
			.setName("Rzuty kośćmi po kliknięciu")
			.setDesc("Wyłączone = karta „papierowa”: same wartości i edycje ołówkiem (PW, sloty, checkboxy). Włączone: kliknięcie cechy, umiejętności lub ataku rzuca k20, przycisk „Rzuć” przy czarach, kości obrażeń.")
			.addToggle((t) =>
				t.setValue(sh.rolls).onChange(async (v) => {
					sh.rolls = v;
					await save();
					this.display();
				})
			);
	}
}
