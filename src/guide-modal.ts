import { Component, MarkdownRenderer, Modal } from "obsidian";
import type CharacterSheetPlugin from "../main";
import { ImportModal } from "./compendium/import-modal";
import { SingleImportModal } from "./compendium/single-import-modal";
import { VIEW_CHARACTER } from "./views/character-view";
import { VIEW_INITIATIVE } from "./views/initiative-view";

/** Strona z dokumentacją (GitHub Pages, źródła w folderze `wiki/` na gałęzi `wiki`). */
export const DOCS_URL = "https://aghon5304.github.io/ModuleBook/";

/** Adres strony dokumentacji z nazwy pliku w `wiki/` („Page.md#kotwica” → „Page.html#kotwica”). */
export const docsUrl = (page = "") => DOCS_URL + page.replace(/^README\.md/, "index.html").replace(/\.md(?=#|$)/, ".html");

interface GuideStep {
	title: string;
	/** Jedno zdanie: co chcesz zrobić w tej chwili historii. */
	story: string;
	/** Kroki „jak” (markdown). */
	how: string[];
	/** Rozwijane „More details” (markdown). */
	details: string[];
	/** Strony wiki: [etykieta, plik#kotwica]. */
	wiki: [string, string][];
	/** Przyciski „zrób to teraz”. */
	actions?: [string, (p: CharacterSheetPlugin) => unknown][];
}

/*
 * Przewodnik: historia od pustego vaulta do pierwszej walki. Nazwy przycisków i komend
 * przepisane z kodu — przy zmianie interfejsu popraw je też tutaj (i w wiki/Quick-start.md na gałęzi `wiki`).
 */
const STEPS: GuideStep[] = [
	{
		title: "Get spells and items",
		story: "You want real spells and items to pick from instead of typing every description by hand.",
		how: [
			"Run **Import compendium content** from the command palette (`Ctrl/Cmd + P`).",
			"Choose the source **Open5e** → **Load list** (the free SRD is already selected) → **Import**.",
			"Notes appear in the compendium folder (default `Assets/5etools`): Spells, Items, Monsters…",
		],
		details: [
			"This step is optional — the sheet works without it, but then spells and items are just names.",
			"One entry only? **Import single entries** finds a spell, item, monster, background, species, feat or class by name.",
			"Own the books? **5etools Library (choose books)** imports whole books from 5etools data you point to.",
			"Your own content: **Homebrew creator: spell / item / monster** — saved in the same format as imported notes.",
			"Write your own notes under **My notes** in any entry — importing again with **Update** keeps them.",
			"The plugin only goes online when you click **Load list**, **Search**, **Preview**, **Import** or **Connect**.",
		],
		wiki: [["Compendium", "Compendium.md"]],
		actions: [
			["Import content…", (p) => new ImportModal(p).open()],
			["Import single…", (p) => new SingleImportModal(p).open()],
		],
	},
	{
		title: "Create a character",
		story: "You're making Mira, a level 3 cleric, and want her sheet in her own note.",
		how: [
			"Right-click a folder in the file explorer → **New character** (or run **New character (blank sheet in a new note)**).",
			"Enter the name, class and level → **Create**.",
			"The new note opens with the sheet at the top and the character data under **Data**. Hit Die, HP, spellcasting ability and spell slots are already set from the class and level.",
		],
		details: [
			"**One character = one note.** The data lives in a ` ```character ` block, what changes during play (HP, slots, coins…) in the note's frontmatter under `cs`.",
			"Already have a note for the character? Right-click in the editor → **Insert new character here…**.",
			"Want to see a finished sheet first? Run **Insert example character (Mira, cleric)** in any note.",
		],
		wiki: [["Creating a character", "Character-sheet.md#creating-a-character"]],
		actions: [["New character…", (p) => p.newCharacter()]],
	},
	{
		title: "Fill in the sheet",
		story: "The sheet is blank — you want to enter Mira's ability scores, AC and HP without touching YAML.",
		how: [
			"Open the **⋯** menu in the sheet header → **Edit character**.",
			"Fill in the sections: ability scores with **−/+**, saving throws, AC, max HP, speed, attacks, features, proficiencies.",
			"Click **Save** (or **Cancel** to throw the changes away).",
			"Back on the sheet, click a skill's dot to mark proficiency: ○ → ● → ◆ (expertise).",
		],
		details: [
			"Modifiers, proficiency bonus, saves, skills, passive Perception, spell save DC and spell attack are calculated for you.",
			"Values can grow with the character: `1d8{{+mod.wis}}` or `{{scale(level, 1:1, 5:2)}}d10` — see Formulas.",
			"Prefer YAML? Edit the ` ```character ` block by hand — saving from the form keeps your comments and formatting.",
		],
		wiki: [
			["Editing without YAML", "Character-sheet.md#editing-without-yaml"],
			["Formulas", "Formulas.md"],
			["Character block reference", "Character-block-reference.md"],
		],
	},
	{
		title: "Add spells and gear",
		story: "Mira needs her prayers and her mace.",
		how: [
			"In the Spells section click **+ Add spell**, search and click a spell. In Inventory click **+ Add item**.",
			"Or click **Browse spells** under the spell list: filter by level, class (also *your character's*), school… and click **+**.",
			"Tick the checkbox next to a spell to prepare it; **Prepared only** hides the rest.",
		],
		details: [
			"Names found in the compendium become links; level, school, damage or weight fill in from the note.",
			"The **⋯** menu on a row (or right-click it): remove with **Undo**, **Quantity +1 / −1**, **Add as attack** for weapons, **Always prepared** for spells.",
			"While typing under `spells:`, `inventory:` or `attacks:` in the block, the editor suggests compendium names.",
		],
		wiki: [
			["Spell browser", "Spell-browser.md"],
			["Quick actions (⋯ menus)", "Character-sheet.md#quick-actions--menus"],
		],
	},
	{
		title: "Shape the sheet",
		story: "You only want HP and attacks in your session note, and the full sheet in Mira's note.",
		how: [
			"In a session note, right-click → **Insert character sheet view** (pick Mira) — or **Insert preset view…** → `fight` for HP, combat and attacks only.",
			"Change which sections the full sheet shows in **Settings → Character sheet → Default sections**.",
			"Make your own preset in **Settings → Section presets** (the **+** button).",
		],
		details: [
			"A ` ```cs ` block shows chosen sections anywhere: `show`, `hide`, `layout: compact`, filters like `spells: { prepared_only: true }`.",
			"Custom fields (counters, numbers, text) can be shown on their own as `custom.<id>`.",
		],
		wiki: [["Sheet layout", "Sheet-layout.md"]],
	},
	{
		title: "Keep the sheet at hand",
		story: "While writing session notes you want Mira's sheet open on the side.",
		how: [
			"Click the **person** icon in the left ribbon (or run **Open character sheet panel**).",
			"The panel shows the last opened character. **⇅** next to the name switches to another one; the **pin** keeps it there.",
		],
		details: [
			"Ribbon icons can be hidden in **Settings → Ribbon icons** — the commands still work.",
			"With a pin, choosing another character with **⇅** moves the pin to it.",
		],
		wiki: [["Panels and party", "Panels-and-party.md"]],
		actions: [["Open character panel", (p) => p.openView(VIEW_CHARACTER)]],
	},
	{
		title: "Play a session",
		story: "The game is on: Mira takes damage, casts spells and needs a rest.",
		how: [
			"Type HP and temporary HP into the fields — like writing with a pencil.",
			"Click boxes to tick off spell slots, Hit Dice, feature uses and death saves; type conditions and coins.",
			"**⋯** in the sheet header → **Short rest** (enter spent Hit Dice and regained HP) or **Long rest** (with **Undo**).",
		],
		details: [
			"The sheet doesn't roll dice — roll at the table and note the result.",
			"Everything you change is saved in the note's frontmatter under `cs`; **Settings → Hide sheet state in note properties** keeps it out of the Properties panel.",
		],
		wiki: [
			["At the table", "Character-sheet.md#at-the-table"],
			["Rests", "Character-sheet.md#rests"],
		],
	},
	{
		title: "Run a fight (GM)",
		story: "A goblin ambush — you want initiative order and HP for everyone in one place.",
		how: [
			"Open the tracker with the **swords** icon (or **Open initiative tracker**).",
			"**Add party (characters with party: true)** or **Add character**; then **Add monster from compendium**.",
			"Click the **dice** icon (**Roll initiative for everyone**), then use **Next turn**. Enter damage or healing and click **−** / **+**.",
		],
		details: [
			"Mark a character as a party member in **Edit character → Header → Party member**.",
			"HP is shared: the sheet, the party table and the tracker always show the same value.",
			"**Next turn** / **Previous turn** are commands too — bind them to hotkeys.",
		],
		wiki: [["Initiative tracker", "Initiative-tracker.md"]],
		actions: [["Open initiative tracker", (p) => p.openView(VIEW_INITIATIVE)]],
	},
	{
		title: "See the whole party (GM)",
		story: "You want every player's AC, HP and passive Perception in your campaign note.",
		how: ["In any note, right-click → **Insert preset view…** → `party`."],
		details: [
			"The table lists every character with `party: true`; use `characters: [\"[[Mira]]\", …]` to pick them yourself.",
			"Columns come from the `party` preset — change it in **Settings → Section presets**.",
		],
		wiki: [["Party table", "Panels-and-party.md#party-table-for-the-gm"]],
	},
];

/** Okno „Getting started”: historia krok po kroku, każdy krok rozwija się w szczegóły i linki do wiki. */
export class GuideModal extends Modal {
	private component = new Component();

	constructor(private plugin: CharacterSheetPlugin) {
		super(plugin.app);
	}

	onOpen() {
		this.component.load();
		this.modalEl.addClass("cs-guide-modal");
		this.setTitle("Getting started");
		const el = this.contentEl;
		this.md(
			el.createDiv({ cls: "cs-guide-intro" }),
			"From an empty vault to the first fight — follow Mira, a level 3 cleric. Open a step to see how; **More details** and the wiki links go deeper."
		);

		STEPS.forEach((step, i) => {
			const box = el.createEl("details", { cls: "cs-guide-step" });
			if (i === 0) box.open = true;
			const summary = box.createEl("summary");
			summary.createSpan({ cls: "cs-guide-num", text: String(i + 1) });
			const head = summary.createDiv({ cls: "cs-guide-head" });
			head.createDiv({ cls: "cs-guide-title", text: step.title });
			head.createDiv({ cls: "cs-guide-story", text: step.story });

			const body = box.createDiv({ cls: "cs-guide-body" });
			this.md(body, step.how.map((s, n) => `${n + 1}. ${s}`).join("\n"));

			if (step.actions?.length) {
				const row = body.createDiv({ cls: "cs-guide-actions" });
				for (const [label, run] of step.actions) {
					const btn = row.createEl("button", { text: label });
					this.component.registerDomEvent(btn, "click", () => {
						this.close();
						void run(this.plugin);
					});
				}
			}

			const more = body.createEl("details", { cls: "cs-guide-more" });
			more.createEl("summary", { text: "More details" });
			this.md(more.createDiv(), step.details.map((s) => `- ${s}`).join("\n"));

			const links = body.createDiv({ cls: "cs-guide-links", text: "Read more: " });
			step.wiki.forEach(([label, page], n) => {
				if (n) links.appendText(" · ");
				links.createEl("a", { text: label, href: docsUrl(page), cls: "external-link" });
			});
		});

		const foot = el.createDiv({ cls: "cs-guide-links" });
		foot.appendText("All pages: ");
		foot.createEl("a", { text: "the documentation website", href: docsUrl(), cls: "external-link" });
		foot.appendText(" · every command and menu: ");
		foot.createEl("a", { text: "Commands", href: docsUrl("Commands.md"), cls: "external-link" });
	}

	onClose() {
		this.component.unload();
		this.contentEl.empty();
	}

	private md(el: HTMLElement, text: string) {
		void MarkdownRenderer.render(this.app, text, el, "", this.component);
	}
}
