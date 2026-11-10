import { AbstractInputSuggest, App, Modal, Notice, Setting, TFile } from "obsidian";
import type CharacterSheetPlugin from "../../main";
import { renderCheatSheet } from "../template-notes";
import type { MaterialType } from "./common";
import {
	HomebrewForm,
	emptyForm,
	entryToForm,
	filterSuggestions,
	formToEntry,
	generatedPart,
	suggestionsFor,
	validateForm,
} from "./homebrew";
import type { CompendiumHit } from "./index";
import { fetchImage } from "./providers";
import { CompendiumWriter } from "./writer";

const IMAGE_EXTS = new Set(["png", "jpg", "jpeg", "webp", "gif", "svg", "avif", "bmp"]);
const KIND_SINGULAR: Record<MaterialType, string> = { spell: "czar", item: "przedmiot", monster: "potwór" };

/** Podpowiedzi wartości w polu tekstowym. `multi` = lista po przecinku (podpowiada ostatni element). */
class ValueSuggest extends AbstractInputSuggest<string> {
	constructor(app: App, private input: HTMLInputElement, private values: () => string[], private multi: boolean, private onPick: (value: string) => void) {
		super(app, input);
	}

	protected getSuggestions(query: string): string[] {
		const token = this.multi ? query.split(",").pop() ?? "" : query;
		const taken = this.multi ? new Set(query.split(",").slice(0, -1).map((s) => s.trim().toLowerCase())) : new Set<string>();
		return filterSuggestions(this.values().filter((v) => !taken.has(v.toLowerCase())), token);
	}

	renderSuggestion(value: string, el: HTMLElement) {
		el.setText(value);
	}

	selectSuggestion(value: string) {
		let text = value;
		if (this.multi) {
			const parts = this.input.value.split(",").slice(0, -1).map((s) => s.trim()).filter(Boolean);
			text = [...parts, value].join(", ") + ", ";
		}
		this.setValue(text);
		this.onPick(this.multi ? text.replace(/,\s*$/, "") : text);
		this.close();
	}
}

/** Wybór istniejącego wpisu kompendium („na podstawie”). */
class EntrySuggest extends AbstractInputSuggest<CompendiumHit> {
	constructor(app: App, input: HTMLInputElement, private hits: () => CompendiumHit[], private onPick: (hit: CompendiumHit) => void) {
		super(app, input);
	}

	protected getSuggestions(query: string): CompendiumHit[] {
		const q = query.trim().toLowerCase();
		const all = this.hits();
		const name = (h: CompendiumHit) => (typeof h.fm.name === "string" ? h.fm.name : h.file.basename).toLowerCase();
		return (q ? [...all.filter((h) => name(h).startsWith(q)), ...all.filter((h) => !name(h).startsWith(q) && name(h).includes(q))] : all).slice(0, 40);
	}

	renderSuggestion(hit: CompendiumHit, el: HTMLElement) {
		el.createDiv({ text: typeof hit.fm.name === "string" ? hit.fm.name : hit.file.basename });
		const meta = [hit.fm.homebrew === true ? "homebrew" : undefined, typeof hit.fm.source_name === "string" ? hit.fm.source_name : undefined].filter(Boolean).join(" · ");
		if (meta) el.createDiv({ text: meta, cls: "cs-label" });
	}

	selectSuggestion(hit: CompendiumHit) {
		this.setValue(typeof hit.fm.name === "string" ? hit.fm.name : hit.file.basename);
		this.onPick(hit);
		this.close();
	}
}

/**
 * Kreator homebrew: formularz z podpowiedziami, który zapisuje czar, przedmiot albo potwora
 * jako notatkę kompendium w tym samym formacie co import (karta, tracker i indeks działają bez zmian).
 */
export class HomebrewModal extends Modal {
	private form: HomebrewForm;
	private basedOn: CompendiumHit | null = null;

	constructor(private plugin: CharacterSheetPlugin, kind: MaterialType = "spell") {
		super(plugin.app);
		this.form = emptyForm(kind, this.defaultSource);
	}

	private get settings() {
		return this.plugin.settings.compendium;
	}

	private get defaultSource() {
		return this.plugin.settings.compendium.homebrewSource || "Homebrew";
	}

	onOpen() {
		this.setTitle("Kreator homebrew");
		this.modalEl.addClass("cs-homebrew");
		this.render();
	}

	onClose() {
		this.contentEl.empty();
	}

	/* ---------- podpowiedzi ---------- */

	/** Frontmattery wpisów danego rodzaju (z importu i homebrew) — źródło podpowiedzi. */
	private fms(kind: MaterialType = this.form.kind) {
		return this.plugin.compendium.list(kind).map((h) => h.fm);
	}

	private sourceValues = () => {
		const all = [this.defaultSource];
		for (const kind of ["spell", "item", "monster"] as MaterialType[])
			for (const fm of this.fms(kind)) if (fm.homebrew === true && typeof fm.source === "string") all.push(fm.source);
		return [...new Set(all)];
	};

	private imageValues = () =>
		this.app.vault
			.getFiles()
			.filter((f) => IMAGE_EXTS.has(f.extension.toLowerCase()))
			.map((f) => f.path);

	/* ---------- klocki formularza ---------- */

	private text(el: HTMLElement, name: string, key: keyof HomebrewForm, opts: { desc?: string; placeholder?: string; suggest?: string | (() => string[]); multi?: boolean } = {}) {
		new Setting(el)
			.setName(name)
			.setDesc(opts.desc ?? "")
			.addText((t) => {
				t.setPlaceholder(opts.placeholder ?? "").setValue(String(this.form[key] ?? "")).onChange((v) => this.set(key, v));
				if (opts.suggest) {
					const values = typeof opts.suggest === "function" ? opts.suggest : () => suggestionsFor(opts.suggest as string, this.fms());
					new ValueSuggest(this.app, t.inputEl, values, !!opts.multi, (v) => this.set(key, v));
				}
			});
	}

	private area(el: HTMLElement, name: string, key: keyof HomebrewForm, desc = "", rows = 4) {
		const s = new Setting(el).setName(name).setDesc(desc);
		s.settingEl.addClass("cs-homebrew-area");
		s.addTextArea((t) => {
			t.setValue(String(this.form[key] ?? "")).onChange((v) => this.set(key, v));
			t.inputEl.rows = rows;
		});
	}

	private toggle(el: HTMLElement, name: string, key: keyof HomebrewForm, rerender = false) {
		new Setting(el).setName(name).addToggle((t) =>
			t.setValue(!!this.form[key]).onChange((v) => {
				this.set(key, v);
				if (rerender) this.render();
			})
		);
	}

	private set(key: keyof HomebrewForm, value: unknown) {
		(this.form as unknown as Record<string, unknown>)[key] = value;
	}

	/* ---------- widok ---------- */

	private render() {
		const el = this.contentEl;
		el.empty();
		const f = this.form;

		el.createDiv({
			cls: "cs-import-note",
			text: "Wpis trafia do kompendium w tym samym formacie co materiały z importu, więc działa z kartą postaci (linki, uzupełnianie czarów, ekwipunek) i z trackerem inicjatywy. Pola podpowiadają wartości z SRD i z Twojego kompendium.",
		});

		new Setting(el).setName("Rodzaj").addDropdown((d) => {
			d.addOption("spell", "Czar").addOption("item", "Przedmiot").addOption("monster", "Potwór");
			d.setValue(f.kind).onChange((v) => {
				this.form = { ...this.form, kind: v as MaterialType };
				this.basedOn = null;
				this.render();
			});
		});

		new Setting(el)
			.setName("Na podstawie (opcjonalnie)")
			.setDesc(
				this.basedOn
					? this.basedOn.fm.homebrew === true
						? "Edytujesz własny wpis — zapis zaktualizuje jego notatkę (Twoje „Moje notatki” zostają)."
						: "Wczytano wpis z importu — zapis utworzy jego wersję homebrew."
					: "Zacznij od istniejącego wpisu z kompendium albo edytuj swój homebrew."
			)
			.addText((t) => {
				t.setPlaceholder(`Szukaj: ${KIND_SINGULAR[f.kind]}…`);
				if (this.basedOn) t.setValue(typeof this.basedOn.fm.name === "string" ? this.basedOn.fm.name : this.basedOn.file.basename);
				new EntrySuggest(this.app, t.inputEl, () => this.plugin.compendium.list(this.form.kind), (hit) => this.loadFrom(hit));
			});

		new Setting(el).setName("Podstawowe").setHeading();
		this.text(el, "Nazwa", "name", { placeholder: f.kind === "spell" ? "Ognisty Bicz" : f.kind === "item" ? "Amulet Smoka" : "Bagienny Troll" });
		this.text(el, "Źródło", "source", { desc: "Np. nazwa kampanii. Notatka z tą samą nazwą z innego źródła dostanie dopisek „(źródło)”.", suggest: this.sourceValues });
		this.text(el, "Inne nazwy (aliasy)", "aliases", { desc: "Po przecinku — karta postaci znajdzie wpis także po nich (np. nazwa po angielsku).", placeholder: "Fire Whip" });

		if (f.kind === "spell") this.spellFields(el);
		else if (f.kind === "item") this.itemFields(el);
		else this.monsterFields(el);

		new Setting(el).setName("Opis").setHeading();
		this.area(
			el,
			f.kind === "monster" ? "Opis dodatkowy" : "Opis i zasady",
			"desc",
			f.kind === "monster" ? "Markdown, linki [[…]] działają." : "Markdown, linki [[…]] i formuły {{ }} działają, np. „ST {{spell_dc}}”.",
			6
		);
		if (f.kind !== "monster") renderCheatSheet(el);
		this.area(el, "Opis fabularny (opcjonalnie)", "lore", "Trafia do sekcji „Opis”.", 3);
		this.text(el, "Obraz (opcjonalnie)", "image", { desc: "Adres URL (zostanie pobrany do kompendium) albo plik z vaulta.", placeholder: "https://… lub Obrazy/bicz.png", suggest: this.imageValues });

		new Setting(el)
			.addButton((b) => b.setButtonText("Anuluj").onClick(() => this.close()))
			.addButton((b) => b.setButtonText("Zapisz").onClick(() => this.save(false)))
			.addButton((b) => b.setButtonText("Zapisz i otwórz").setCta().onClick(() => this.save(true)));
	}

	private spellFields(el: HTMLElement) {
		new Setting(el).setName("Czar").setHeading();
		new Setting(el).setName("Poziom").addDropdown((d) => {
			d.addOption("0", "Sztuczka (0)");
			for (let i = 1; i <= 9; i++) d.addOption(String(i), `${i}`);
			d.setValue(String(this.form.level)).onChange((v) => this.set("level", parseInt(v, 10)));
		});
		this.text(el, "Szkoła", "school", { suggest: "school" });
		this.text(el, "Czas rzucania", "castingTime", { suggest: "casting_time" });
		this.text(el, "Zasięg", "range", { desc: "Może mieć formułę, np. {{5 * prof}} feet.", suggest: "range" });
		const comps = new Setting(el).setName("Komponenty");
		for (const [key, label] of [["verbal", "V"], ["somatic", "S"], ["material", "M"]] as [keyof HomebrewForm, string][])
			comps.addToggle((t) => {
				t.setValue(!!this.form[key]).setTooltip(label).onChange((v) => {
					this.set(key, v);
					if (key === "material") this.render();
				});
				t.toggleEl.insertAdjacentText("beforebegin", label);
			});
		comps.controlEl.addClass("cs-import-kinds");
		if (this.form.material) this.text(el, "Materiał", "materialText", { placeholder: "a pinch of sulfur" });
		this.text(el, "Czas trwania", "duration", { suggest: "duration" });
		this.toggle(el, "Koncentracja", "concentration");
		this.toggle(el, "Rytuał", "ritual");
		this.text(el, "Klasy", "classes", { desc: "Po przecinku.", suggest: "classes", multi: true });
		this.text(el, "Obrażenia / leczenie", "damage", {
			desc: "Formuła, np. 2d8 albo 1d8{{+mod.spell}} — karta postaci pokaże ją przy czarze, policzoną dla tej postaci.",
			placeholder: "2d8",
		});
		this.area(el, "Na wyższych poziomach", "higherLevel", "", 2);
	}

	private itemFields(el: HTMLElement) {
		new Setting(el).setName("Przedmiot").setHeading();
		this.text(el, "Kategoria", "category", { suggest: "category" });
		this.text(el, "Rzadkość", "rarity", { suggest: "rarity" });
		this.toggle(el, "Magiczny", "magic");
		this.toggle(el, "Wymaga dostrojenia", "attunement", true);
		if (this.form.attunement) this.text(el, "Dostrojenie — warunek", "attunementNote", { placeholder: "by a sorcerer" });
		this.text(el, "Waga (lb)", "weight", { desc: "Karta postaci liczy z niej łączną wagę ekwipunku.", placeholder: "3" });
		this.text(el, "Cena", "cost", { placeholder: "50 gp" });
		this.text(el, "Obrażenia", "damage", {
			desc: "Może mieć formułę, np. 1d6{{+mod.cha}} — liczy się dla postaci, która ma przedmiot.",
			placeholder: "1d8 slashing",
			suggest: () => suggestionsFor("damage", this.fms()),
		});
	}

	private monsterFields(el: HTMLElement) {
		new Setting(el).setName("Potwór").setHeading();
		this.text(el, "Rozmiar", "size", { suggest: "size" });
		this.text(el, "Typ", "type", { suggest: "type" });
		this.text(el, "Charakter", "alignment", { suggest: "alignment" });
		this.text(el, "KP", "ac", { placeholder: "15" });
		this.text(el, "KP — skąd", "acNote", { placeholder: "natural armor" });
		this.text(el, "HP", "hp", { placeholder: "84" });
		this.text(el, "Kości HP", "hitDice", { desc: "Tracker inicjatywy rzuca nimi HP każdego potwora.", placeholder: "8d10+40" });
		this.text(el, "Szybkość", "speed", { placeholder: "30 ft., swim 30 ft." });

		const stats = new Setting(el).setName("Cechy").setDesc("SIŁ, ZRC, KON, INT, MDR, CHA");
		stats.controlEl.addClass("cs-homebrew-stats");
		["SIŁ", "ZRC", "KON", "INT", "MDR", "CHA"].forEach((label, i) =>
			stats.addText((t) => {
				t.inputEl.type = "number";
				t.inputEl.min = "1";
				t.inputEl.max = "30";
				t.setPlaceholder(label).setValue(String(this.form.stats[i])).onChange((v) => {
					const n = parseInt(v, 10);
					this.form.stats[i] = Number.isNaN(n) ? 10 : n;
				});
				t.inputEl.setAttr("aria-label", label);
			})
		);
		this.text(el, "Rzuty obronne", "saves", { placeholder: "con +8, wis +3" });
		this.text(el, "Umiejętności", "skills", { placeholder: "perception +2, stealth +4" });
		this.text(el, "Zmysły", "senses", { placeholder: "darkvision 60 ft., passive Perception 12", suggest: "senses" });
		this.text(el, "Języki", "languages", { placeholder: "Common, Giant", suggest: "languages" });
		this.text(el, "Wyzwanie (CR)", "cr", { desc: "PD liczą się same.", suggest: "cr" });
		const hint = "Akapity „Nazwa. Opis”, oddzielone pustą linią.";
		this.area(el, "Cechy specjalne", "traits", hint);
		this.area(el, "Akcje", "actions", hint);
		this.area(el, "Akcje dodatkowe", "bonusActions", hint, 2);
		this.area(el, "Reakcje", "reactions", hint, 2);
		this.area(el, "Akcje legendarne", "legendary", hint, 2);
	}

	/* ---------- akcje ---------- */

	private async loadFrom(hit: CompendiumHit) {
		try {
			const text = await this.app.vault.cachedRead(hit.file);
			this.form = entryToForm(hit.kind, hit.fm, generatedPart(text), this.defaultSource);
			this.basedOn = hit;
			this.render();
		} catch (e) {
			new Notice(`Nie udało się wczytać wpisu: ${(e as Error).message}`);
		}
	}

	private async save(open: boolean) {
		const errors = validateForm(this.form);
		if (errors.length) {
			new Notice(errors.join(" "));
			return;
		}
		const entry = formToEntry(this.form, this.settings.statblocks);
		const writer = new CompendiumWriter(this.app, this.settings.folder, "update", this.settings.images ? fetchImage : undefined);
		const s = await writer.write([entry], () => {}, () => false);
		if (s.failed.length) {
			new Notice(`Nie zapisano: ${s.failed.join("; ")}`);
			return;
		}
		const path = s.paths[0];
		if (!path) {
			new Notice("Notatka istnieje, ale nie ma znaczników części generowanej — nie nadpisuję jej. Zmień nazwę albo przywróć znaczniki.");
			return;
		}
		this.plugin.compendium.rebuildSoon();
		new Notice(`${s.created ? "Utworzono" : "Zaktualizowano"} ${KIND_SINGULAR[this.form.kind]}: ${this.form.name}${s.imagesMissing ? " (nie udało się pobrać obrazu)" : ""}`);
		this.close();
		if (open) {
			const file = this.app.vault.getAbstractFileByPath(path);
			if (file instanceof TFile) await this.app.workspace.getLeaf("tab").openFile(file);
		}
	}
}
