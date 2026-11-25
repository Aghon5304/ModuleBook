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
const KIND_SINGULAR: Record<MaterialType, string> = { spell: "spell", item: "item", monster: "monster" };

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
		this.setTitle("Homebrew creator");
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
			text: "The entry is saved to the compendium in the same format as imported content, so it works with the character sheet (links, spell details, inventory) and the initiative tracker. Fields suggest values from the SRD and your compendium.",
		});

		new Setting(el).setName("Type").addDropdown((d) => {
			d.addOption("spell", "Spell").addOption("item", "Item").addOption("monster", "Monster");
			d.setValue(f.kind).onChange((v) => {
				this.form = { ...this.form, kind: v as MaterialType };
				this.basedOn = null;
				this.render();
			});
		});

		new Setting(el)
			.setName("Based on (optional)")
			.setDesc(
				this.basedOn
					? this.basedOn.fm.homebrew === true
						? "You are editing your own entry — saving updates its note (your \"My notes\" stay)."
						: "Loaded an imported entry — saving creates a homebrew version of it."
					: "Start from an existing compendium entry, or edit your own homebrew."
			)
			.addText((t) => {
				t.setPlaceholder(`Search ${KIND_SINGULAR[f.kind]}s…`);
				if (this.basedOn) t.setValue(typeof this.basedOn.fm.name === "string" ? this.basedOn.fm.name : this.basedOn.file.basename);
				new EntrySuggest(this.app, t.inputEl, () => this.plugin.compendium.list(this.form.kind), (hit) => this.loadFrom(hit));
			});

		new Setting(el).setName("Basics").setHeading();
		this.text(el, "Name", "name", { placeholder: f.kind === "spell" ? "Fire Whip" : f.kind === "item" ? "Dragon Amulet" : "Bog Troll" });
		this.text(el, "Source", "source", { desc: "E.g. your campaign name. A note with the same name from another source gets a \"(source)\" suffix.", suggest: this.sourceValues });
		this.text(el, "Other names (aliases)", "aliases", { desc: "Comma-separated — the character sheet also finds the entry by these (e.g. a translated name).", placeholder: "Ognisty Bicz" });

		if (f.kind === "spell") this.spellFields(el);
		else if (f.kind === "item") this.itemFields(el);
		else this.monsterFields(el);

		new Setting(el).setName("Description").setHeading();
		this.area(
			el,
			f.kind === "monster" ? "Additional description" : "Description and rules",
			"desc",
			f.kind === "monster" ? "Markdown and [[…]] links work." : "Markdown, [[…]] links and {{ }} formulas work, e.g. \"DC {{spell_dc}}\".",
			6
		);
		if (f.kind !== "monster") renderCheatSheet(el);
		this.area(el, "Lore (optional)", "lore", "Goes into the \"Description\" section.", 3);
		this.text(el, "Image (optional)", "image", { desc: "A URL (downloaded into the compendium) or a file from the vault.", placeholder: "https://… or Images/whip.png", suggest: this.imageValues });

		new Setting(el)
			.addButton((b) => b.setButtonText("Cancel").onClick(() => this.close()))
			.addButton((b) => b.setButtonText("Save").onClick(() => this.save(false)))
			.addButton((b) => b.setButtonText("Save and open").setCta().onClick(() => this.save(true)));
	}

	private spellFields(el: HTMLElement) {
		new Setting(el).setName("Spell").setHeading();
		new Setting(el).setName("Level").addDropdown((d) => {
			d.addOption("0", "Cantrip (0)");
			for (let i = 1; i <= 9; i++) d.addOption(String(i), `${i}`);
			d.setValue(String(this.form.level)).onChange((v) => this.set("level", parseInt(v, 10)));
		});
		this.text(el, "School", "school", { suggest: "school" });
		this.text(el, "Casting time", "castingTime", { suggest: "casting_time" });
		this.text(el, "Range", "range", { desc: "Can contain a formula, e.g. {{5 * prof}} feet.", suggest: "range" });
		const comps = new Setting(el).setName("Components");
		for (const [key, label] of [["verbal", "V"], ["somatic", "S"], ["material", "M"]] as [keyof HomebrewForm, string][])
			comps.addToggle((t) => {
				t.setValue(!!this.form[key]).setTooltip(label).onChange((v) => {
					this.set(key, v);
					if (key === "material") this.render();
				});
				t.toggleEl.insertAdjacentText("beforebegin", label);
			});
		comps.controlEl.addClass("cs-import-kinds");
		if (this.form.material) this.text(el, "Material", "materialText", { placeholder: "a pinch of sulfur" });
		this.text(el, "Duration", "duration", { suggest: "duration" });
		this.toggle(el, "Concentration", "concentration");
		this.toggle(el, "Ritual", "ritual");
		this.text(el, "Classes", "classes", { desc: "Comma-separated.", suggest: "classes", multi: true });
		this.text(el, "Damage / healing", "damage", {
			desc: "A formula, e.g. 2d8 or 1d8{{+mod.spell}} — the character sheet shows it next to the spell, evaluated for that character.",
			placeholder: "2d8",
		});
		this.area(el, "At higher levels", "higherLevel", "", 2);
	}

	private itemFields(el: HTMLElement) {
		new Setting(el).setName("Item").setHeading();
		this.text(el, "Category", "category", { suggest: "category" });
		this.text(el, "Rarity", "rarity", { suggest: "rarity" });
		this.toggle(el, "Magic", "magic");
		this.toggle(el, "Requires attunement", "attunement", true);
		if (this.form.attunement) this.text(el, "Attunement — condition", "attunementNote", { placeholder: "by a sorcerer" });
		this.text(el, "Weight (lb)", "weight", { desc: "The character sheet uses it for total inventory weight.", placeholder: "3" });
		this.text(el, "Cost", "cost", { placeholder: "50 gp" });
		this.text(el, "Damage", "damage", {
			desc: "Can contain a formula, e.g. 1d6{{+mod.cha}} — evaluated for the character who has the item.",
			placeholder: "1d8 slashing",
			suggest: () => suggestionsFor("damage", this.fms()),
		});
	}

	private monsterFields(el: HTMLElement) {
		new Setting(el).setName("Monster").setHeading();
		this.text(el, "Size", "size", { suggest: "size" });
		this.text(el, "Type", "type", { suggest: "type" });
		this.text(el, "Alignment", "alignment", { suggest: "alignment" });
		this.text(el, "AC", "ac", { placeholder: "15" });
		this.text(el, "AC — source", "acNote", { placeholder: "natural armor" });
		this.text(el, "HP", "hp", { placeholder: "84" });
		this.text(el, "Hit Dice", "hitDice", { desc: "The initiative tracker rolls HP for each monster with these.", placeholder: "8d10+40" });
		this.text(el, "Speed", "speed", { placeholder: "30 ft., swim 30 ft." });

		const stats = new Setting(el).setName("Ability scores").setDesc("STR, DEX, CON, INT, WIS, CHA");
		stats.controlEl.addClass("cs-homebrew-stats");
		["STR", "DEX", "CON", "INT", "WIS", "CHA"].forEach((label, i) =>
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
		this.text(el, "Saving throws", "saves", { placeholder: "con +8, wis +3" });
		this.text(el, "Skills", "skills", { placeholder: "perception +2, stealth +4" });
		this.text(el, "Senses", "senses", { placeholder: "darkvision 60 ft., passive Perception 12", suggest: "senses" });
		this.text(el, "Languages", "languages", { placeholder: "Common, Giant", suggest: "languages" });
		this.text(el, "Challenge (CR)", "cr", { desc: "XP is calculated automatically.", suggest: "cr" });
		const hint = "Paragraphs \"Name. Description\", separated by a blank line.";
		this.area(el, "Traits", "traits", hint);
		this.area(el, "Actions", "actions", hint);
		this.area(el, "Bonus actions", "bonusActions", hint, 2);
		this.area(el, "Reactions", "reactions", hint, 2);
		this.area(el, "Legendary actions", "legendary", hint, 2);
	}

	/* ---------- akcje ---------- */

	private async loadFrom(hit: CompendiumHit) {
		try {
			const text = await this.app.vault.cachedRead(hit.file);
			// Lista podpowiedzi pochodzi z bieżącego rodzaju formularza (czar, przedmiot, potwór)
			this.form = entryToForm(this.form.kind, hit.fm, generatedPart(text), this.defaultSource);
			this.basedOn = hit;
			this.render();
		} catch (e) {
			new Notice(`Could not load the entry: ${(e as Error).message}`);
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
			new Notice(`Not saved: ${s.failed.join("; ")}`);
			return;
		}
		const path = s.paths[0];
		if (!path) {
			new Notice("The note exists but has no generated-part markers — it will not be overwritten. Rename the entry or restore the markers.");
			return;
		}
		this.plugin.compendium.rebuildSoon();
		new Notice(`${s.created ? "Created" : "Updated"} ${KIND_SINGULAR[this.form.kind]}: ${this.form.name}${s.imagesMissing ? " (could not download the image)" : ""}`);
		this.close();
		if (open) {
			const file = this.app.vault.getAbstractFileByPath(path);
			if (file instanceof TFile) await this.app.workspace.getLeaf("tab").openFile(file);
		}
	}
}
