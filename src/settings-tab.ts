import { App, PluginSettingTab, Setting, normalizePath } from "obsidian";
import type CharacterSheetPlugin from "../main";
import { HomebrewModal } from "./compendium/homebrew-modal";
import { ImportModal } from "./compendium/import-modal";
import { LibraryModal } from "./compendium/library-modal";
import { SingleImportModal } from "./compendium/single-import-modal";
import { ENTRY_KINDS, KIND_LABELS } from "./compendium/common";
import { DOCS_URL, GuideModal, docsUrl } from "./guide-modal";
import { SECTION_IDS, SECTION_LABELS } from "./view-config";

/** Podsekcja ustawień (mniejszy nagłówek pod głównym). */
const subheading = (el: HTMLElement, name: string) => new Setting(el).setName(name).setHeading().setClass("cs-subheading");

const sectionLabel = (id: string) => SECTION_LABELS[id] ?? (id.startsWith("custom.") ? `Custom field: ${id.slice(7)}` : `Preset: ${id}`);

/**
 * Wybór sekcji na natywnych elementach ustawień: w wierszu lista rozwijana „Add section…”,
 * pod nim (po rozwinięciu) wybrane sekcje w kolejności — strzałki ją zmieniają, „×” usuwa.
 * Pozycje spoza listy sekcji (custom.<id>, nazwy zestawów) zostają, jeśli były zapisane.
 */
function sectionPicker(
	parent: HTMLElement,
	opts: { name: string; desc: string; get: () => string[]; set: (list: string[]) => Promise<void>; open?: boolean }
) {
	const el = parent.createDiv();
	let open = opts.open ?? false;
	const draw = () => {
		el.empty();
		const list = opts.get();
		const update = async (next: string[]) => {
			await opts.set(next);
			draw();
		};
		const summary = list.map(sectionLabel).join(", ") || "None";
		const main = new Setting(el).setName(opts.name);
		const desc = main.descEl;
		desc.createDiv({ text: opts.desc });
		desc.createDiv({ text: summary, cls: "cs-section-summary" });
		main.addDropdown((d) => {
			d.addOption("", "Add section…");
			for (const id of SECTION_IDS) if (!list.includes(id)) d.addOption(id, sectionLabel(id));
			d.setValue("").onChange((v) => {
				if (!v) return;
				open = true;
				void update([...list, v]);
			});
		});
		main.addExtraButton((b) =>
			b
				.setIcon(open ? "chevron-up" : "chevron-down")
				.setTooltip(open ? "Hide the list" : "Change order or remove")
				.onClick(() => {
					open = !open;
					draw();
				})
		);
		if (!open) return;
		const box = el.createDiv({ cls: "cs-section-list" });
		if (!list.length) box.createDiv({ cls: "setting-item-description", text: "No sections — add one from the list above." });
		list.forEach((id, i) => {
			const move = (d: number) => {
				const next = [...list];
				[next[i], next[i + d]] = [next[i + d], next[i]];
				void update(next);
			};
			new Setting(box)
				.setName(`${i + 1}. ${sectionLabel(id)}`)
				.addExtraButton((b) => b.setIcon("arrow-up").setTooltip("Move up").setDisabled(i === 0).onClick(() => i > 0 && move(-1)))
				.addExtraButton((b) => b.setIcon("arrow-down").setTooltip("Move down").setDisabled(i === list.length - 1).onClick(() => i < list.length - 1 && move(1)))
				.addExtraButton((b) => b.setIcon("x").setTooltip("Remove").onClick(() => void update(list.filter((x) => x !== id))));
		});
	};
	draw();
}

export class CharacterSheetSettingTab extends PluginSettingTab {
	constructor(app: App, private plugin: CharacterSheetPlugin) {
		super(app, plugin);
	}

	display() {
		const el = this.containerEl;
		el.empty();
		const c = this.plugin.settings.compendium;
		const idx = this.plugin.compendium;

		this.guideSettings(el);
		this.sheetSettings(el);
		this.ribbonSettings(el);

		new Setting(el).setName("Compendium: spells, items, monsters, classes…").setHeading();

		subheading(el, "Getting content");
		new Setting(el)
			.setName("Import content")
			.setDesc("Choose a source, enter its address, pick content and books, and the plugin saves them as notes.")
			.addButton((b) => b.setButtonText("Import content…").setCta().onClick(() => new ImportModal(this.plugin).open()));

		new Setting(el)
			.setName("Import single entries")
			.setDesc("Find one spell, item, monster, background, species, feat or class by name and import just that — from your 5etools data or from Open5e.")
			.addButton((b) => b.setButtonText("Import single…").onClick(() => new SingleImportModal(this.plugin).open()));

		const lib = c.library;
		const imported = Object.keys(lib.imported);
		new Setting(el)
			.setName("5etools Library")
			.setDesc(
				lib.kind
					? `Connected: ${lib.location || "ZIP file from this session"}.${imported.length ? ` Imported books: ${imported.join(", ")}.` : ""}`
					: "Point to the full 5etools data once (an address, a ZIP file or a folder), then tick the books you own — with full names, a preview and updates."
			)
			.addButton((b) => b.setButtonText("Open library…").onClick(() => new LibraryModal(this.plugin).open()));

		const info = el.createDiv({ cls: "cs-settings-info" });
		info.createEl("p", { text: "Available sources:" });
		const ul = info.createEl("ul");
		ul.createEl("li", { text: "Open5e — an open API with SRD 5.1 and 5.2 plus openly licensed content from other publishers. Works out of the box." });
		ul.createEl("li", { text: "D&D 5e API (dnd5eapi.co) — SRD 5.1 (2014 rules). Works out of the box." });
		ul.createEl("li", { text: "JSON files — your own files or folders (a URL or a vault path). The format is detected automatically: 5etools (including homebrew and fluff files with images), Open5e and D&D 5e API exports. Only import books you own." });
		info.createEl("p", {
			text: "D&D Beyond has no public API, so content cannot be imported from it. The plugin only goes online when you click Import/Connect, and only to the address you enter.",
		});


		subheading(el, "Import options");
		new Setting(el)
			.setName("Existing notes when importing again")
			.setDesc("\"Update\" replaces only the generated part — whatever you wrote under \"My notes\" stays.")
			.addDropdown((d) =>
				d
					.addOption("skip", "Skip")
					.addOption("update", "Update")
					.setValue(c.overwrite)
					.onChange(async (v) => {
						c.overwrite = v as "skip" | "update";
						await this.plugin.saveSettings();
					})
			);

		new Setting(el)
			.setName("Download images")
			.setDesc("Spell, item and monster images (when the source has them) are saved to <folder>/Images and embedded in the notes.")
			.addToggle((t) =>
				t.setValue(c.images).onChange(async (v) => {
					c.images = v;
					await this.plugin.saveSettings();
				})
			);

		new Setting(el)
			.setName("Statblock for monsters")
			.setDesc("Adds a ```statblock block for the Fantasy Statblocks plugin to monster notes.")
			.addToggle((t) =>
				t.setValue(c.statblocks).onChange(async (v) => {
					c.statblocks = v;
					await this.plugin.saveSettings();
				})
			);


		subheading(el, "Homebrew");
		new Setting(el)
			.setName("Homebrew creator")
			.setDesc("Your own spell, item or monster, with suggestions in the fields — saved in the same format as imported content.")
			.addButton((b) => b.setButtonText("Spell").onClick(() => new HomebrewModal(this.plugin, "spell").open()))
			.addButton((b) => b.setButtonText("Item").onClick(() => new HomebrewModal(this.plugin, "item").open()))
			.addButton((b) => b.setButtonText("Monster").onClick(() => new HomebrewModal(this.plugin, "monster").open()));

		new Setting(el)
			.setName("Default homebrew source")
			.setDesc("E.g. your campaign name. The creator fills it in for new entries (you can change it for each).")
			.addText((t) =>
				t.setPlaceholder("Homebrew").setValue(c.homebrewSource).onChange(async (v) => {
					c.homebrewSource = v.trim() || "Homebrew";
					await this.plugin.saveSettings();
				})
			);


		subheading(el, "Storage and linking");
		new Setting(el)
			.setName("Compendium folder")
			.setDesc("Imported notes go here (subfolders Spells, Items, Monsters, Backgrounds, Species, Feats, Classes). The character sheet looks up spells and items in it.")
			.addText((t) =>
				t.setPlaceholder("Assets/5etools").setValue(c.folder).onChange(async (v) => {
					c.folder = normalizePath(v.trim() || "Assets/5etools");
					await this.plugin.saveSettings();
					idx.rebuildSoon();
				})
			);

		new Setting(el)
			.setName("Link compendium entries from the character sheet")
			.setDesc("Spells and items written by name only (e.g. \"Fireball\") become links to compendium notes, and missing fields (level, school, damage…) are filled in from them. While editing a character block, names from the compendium are suggested under spells, inventory and attacks.")
			.addToggle((t) =>
				t.setValue(c.autoLink).onChange(async (v) => {
					c.autoLink = v;
					await this.plugin.saveSettings();
					this.plugin.refreshSheets();
				})
			);

		new Setting(el)
			.setName("Compendium contents")
			.setDesc(ENTRY_KINDS.map((k) => `${KIND_LABELS[k]}: ${idx.count(k)}`).join(" · "))
			.addExtraButton((b) =>
				b.setIcon("refresh-cw").setTooltip("Rescan folder").onClick(() => {
					idx.rebuild();
					this.display();
				})
			);
	}

	/** Tryb rzutu d20 — tylko przy włączonych rzutach. */
	private rollModeSetting(el: HTMLElement) {
		if (!this.plugin.settings.sheet.rolls) return;
		new Setting(el)
			.setName("d20 roll mode")
			.addDropdown((d) =>
				d
					.addOption("normal", "Normal roll")
					.addOption("adv", "Advantage")
					.addOption("dis", "Disadvantage")
					.setValue(this.plugin.settings.rollMode)
					.onChange(async (v) => {
						this.plugin.settings.rollMode = v as "normal" | "adv" | "dis";
						await this.plugin.saveSettings();
						this.plugin.app.workspace.trigger("dnd-cs:roll-mode");
					})
			);
	}

	/** Przewodnik i wiki na górze ustawień. */
	private guideSettings(el: HTMLElement) {
		new Setting(el).setName("Getting started").setHeading();
		new Setting(el)
			.setName("Guide")
			.setDesc(createFragment((f) => {
				f.appendText("From an empty vault to the first fight, step by step: get spells, create a character, fill in the sheet, play, run combat. Each step opens into details and links to the documentation website: ");
				f.createEl("a", { text: DOCS_URL, href: DOCS_URL });
			}))
			.addButton((b) => b.setButtonText("Open guide").setCta().onClick(() => new GuideModal(this.plugin).open()))
			.addButton((b) => b.setButtonText("Documentation").onClick(() => window.open(docsUrl())));
	}

	/** Ikony na lewym pasku — każdą można schować, komendy dalej działają. */
	private ribbonSettings(el: HTMLElement) {
		const s = this.plugin.settings;
		new Setting(el).setName("Ribbon icons").setHeading();
		const toggle = (name: string, desc: string, get: () => boolean, set: (v: boolean) => void) =>
			new Setting(el)
				.setName(name)
				.setDesc(desc)
				.addToggle((t) =>
					t.setValue(get()).onChange(async (v) => {
						set(v);
						await this.plugin.saveSettings();
						this.plugin.updateRibbons();
					})
				);
		toggle(
			"Character sheet panel",
			"Shows the character sheet panel icon in the left ribbon. Without it, use the \"Open character sheet panel\" command.",
			() => s.ribbon.character,
			(v) => (s.ribbon.character = v)
		);
		toggle(
			"Initiative tracker",
			"Shows the initiative tracker icon in the left ribbon. Without it, use the \"Open initiative tracker\" command.",
			() => s.ribbon.initiative,
			(v) => (s.ribbon.initiative = v)
		);
		toggle(
			"5etools Library",
			"Shows the 5etools Library icon in the left ribbon. Without it, use the \"5etools Library (choose books)\" command or the button in the Compendium settings.",
			() => s.compendium.library.ribbon,
			(v) => (s.compendium.library.ribbon = v)
		);
	}

	private sheetSettings(el: HTMLElement) {
		const sh = this.plugin.settings.sheet;
		const save = async () => {
			await this.plugin.saveSettings();
			this.plugin.refreshSheets();
		};
		new Setting(el).setName("Character sheet").setHeading();

		subheading(el, "Sections and layout");
		sectionPicker(el, {
			name: "Default sections",
			desc: "Sections of the full sheet (a character block without sheet.show, and the side panel), in this order.",
			get: () => sh.defaultSections,
			set: async (list) => {
				sh.defaultSections = list;
				await save();
			},
		});

		// Zestawy sekcji: wybór zestawu z listy, pod nim jego sekcje
		const presetsEl = el.createDiv();
		let current = Object.keys(sh.presets)[0] ?? "";
		let creating = false;
		const drawPresets = () => {
			presetsEl.empty();
			const names = Object.keys(sh.presets);
			if (!names.includes(current)) current = names[0] ?? "";
			const row = new Setting(presetsEl)
				.setName("Section presets")
				.setDesc("Named sets of sections — use them in show, e.g. show: fight. The \"party\" preset sets the default columns of the party table.");
			if (names.length)
				row.addDropdown((d) => {
					for (const n of names) d.addOption(n, n);
					d.setValue(current).onChange((v) => {
						current = v;
						drawPresets();
					});
				});
			row.addExtraButton((b) =>
				b.setIcon("plus").setTooltip("New preset").onClick(() => {
					creating = !creating;
					drawPresets();
				})
			);
			if (current)
				row.addExtraButton((b) =>
					b.setIcon("trash-2").setTooltip(`Delete "${current}"`).onClick(async () => {
						delete sh.presets[current];
						await save();
						drawPresets();
					})
				);
			if (creating) {
				// Nowy zestaw: tylko nazwa, sekcje dodaje się potem z listy
				let newName = "";
				const create = async () => {
					if (!newName || sh.presets[newName] || SECTION_LABELS[newName]) return;
					sh.presets[newName] = [];
					current = newName;
					creating = false;
					await save();
					drawPresets();
				};
				new Setting(presetsEl)
					.setName("New preset name")
					.setClass("cs-section-sub")
					.addText((t) => {
						t.setPlaceholder("e.g. social").onChange((v) => (newName = v.trim().toLowerCase().replace(/\s+/g, "-")));
						t.inputEl.addEventListener("keydown", (e) => e.key === "Enter" && void create());
						window.setTimeout(() => t.inputEl.focus(), 0);
					})
					.addButton((b) => b.setButtonText("Create").setCta().onClick(() => void create()));
			}
			if (!current) return;
			const name = current;
			const sub = presetsEl.createDiv({ cls: "cs-section-sub" });
			sectionPicker(sub, {
				name: `Sections in "${name}"`,
				desc: `show: ${name}`,
				get: () => sh.presets[name] ?? [],
				set: async (list) => {
					sh.presets[name] = list;
					await save();
				},
			});
		};
		drawPresets();

		new Setting(el)
			.setName("Default layout")
			.setDesc("Compact: each section in one or two lines. A block can override this with the layout field.")
			.addDropdown((d) =>
				d
					.addOption("full", "Full")
					.addOption("compact", "Compact")
					.setValue(sh.layout)
					.onChange(async (v) => {
						sh.layout = v as "full" | "compact";
						await save();
					})
			);

		subheading(el, "Data and dice");
		new Setting(el)
			.setName("Hide sheet state in note properties")
			.setDesc("HP, spell slots, coins and other changes made on the sheet are stored in the note frontmatter (key cs). This option hides them in the Properties panel — the data stays in the note and is visible in source mode and Dataview.")
			.addToggle((t) =>
				t.setValue(sh.hideState).onChange(async (v) => {
					sh.hideState = v;
					await this.plugin.saveSettings();
					this.plugin.updateStateVisibility();
				})
			);

		new Setting(el)
			.setName("Roll dice on click")
			.setDesc("Off = a \"paper\" sheet: values only, edited like with a pencil (HP, slots, checkboxes). On: clicking an ability, skill or attack rolls a d20, a \"Cast\" button next to spells, damage dice.")
			.addToggle((t) =>
				t.setValue(sh.rolls).onChange(async (v) => {
					sh.rolls = v;
					await save();
					this.display();
				})
			);
		this.rollModeSetting(el);
	}
}
