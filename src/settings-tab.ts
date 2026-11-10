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

		new Setting(el).setName("Compendium: spells, items, monsters").setHeading();

		new Setting(el)
			.setName("Import content")
			.setDesc("Choose a source, enter its address, pick content and books, and the plugin saves them as notes.")
			.addButton((b) => b.setButtonText("Import content…").setCta().onClick(() => new ImportModal(this.plugin).open()));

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

		new Setting(el)
			.setName("Library icon in the ribbon")
			.setDesc("Shows the 5etools Library icon in the left ribbon. Without it, open the library with the \"5etools Library (choose books)\" command or the button above.")
			.addToggle((t) =>
				t.setValue(lib.ribbon).onChange(async (v) => {
					lib.ribbon = v;
					await this.plugin.saveSettings();
					this.plugin.updateLibraryRibbon();
				})
			);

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

		new Setting(el)
			.setName("Compendium folder")
			.setDesc("Imported notes go here (subfolders Spells, Items, Monsters). The character sheet looks up spells and items in it.")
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

		new Setting(el)
			.setName("Compendium contents")
			.setDesc(`Spells: ${idx.count("spell")} · Items: ${idx.count("item")} · Monsters: ${idx.count("monster")}`)
			.addExtraButton((b) =>
				b.setIcon("refresh-cw").setTooltip("Rescan folder").onClick(() => {
					idx.rebuild();
					this.display();
				})
			);

		const info = el.createDiv({ cls: "cs-settings-info" });
		info.createEl("p", { text: "Available sources:" });
		const ul = info.createEl("ul");
		ul.createEl("li", { text: "Open5e — an open API with SRD 5.1 and 5.2 plus openly licensed content from other publishers. Works out of the box." });
		ul.createEl("li", { text: "D&D 5e API (dnd5eapi.co) — SRD 5.1 (2014 rules). Works out of the box." });
		ul.createEl("li", { text: "JSON files — your own files or folders (a URL or a vault path). The format is detected automatically: 5etools (including homebrew and fluff files with images), Open5e and D&D 5e API exports. Only import books you own." });
		info.createEl("p", {
			text: "D&D Beyond has no public API, so content cannot be imported from it. The plugin only goes online when you click Import/Connect, and only to the address you enter.",
		});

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

	private sheetSettings(el: HTMLElement) {
		const sh = this.plugin.settings.sheet;
		const save = async () => {
			await this.plugin.saveSettings();
			this.plugin.refreshSheets();
		};
		new Setting(el).setName("Character sheet").setHeading();

		const sections = new Setting(el)
			.setName("Default sections")
			.setDesc(`Section order of the full sheet (a character block without sheet.show, and the side panel). Available: ${SECTION_IDS.join(", ")}, custom.<id> and preset names.`)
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
			.setName("Section presets")
			.setDesc("One preset per line: \"name: section, section\". Use them in show, e.g. show: fight. The \"party\" preset sets the default columns of the party table.")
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
	}
}
