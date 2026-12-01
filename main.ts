import { Editor, Notice, Plugin, TFile, TFolder, normalizePath } from "obsidian";
import { CharacterBlock, CsViewBlock } from "./src/blocks";
import { CompendiumEditorSuggest } from "./src/compendium/editor-suggest";
import { HomebrewModal } from "./src/compendium/homebrew-modal";
import { CompendiumIndex } from "./src/compendium/index";
import { ImportModal } from "./src/compendium/import-modal";
import { LibraryModal } from "./src/compendium/library-modal";
import { SingleImportModal } from "./src/compendium/single-import-modal";
import { createIo, createProviders } from "./src/compendium/providers";
import type { Provider, ProviderId } from "./src/compendium/common";
import { registerContextMenus } from "./src/context-menu";
import { EncounterController } from "./src/encounter";
import { GuideModal } from "./src/guide-modal";
import { NewCharacterModal, ShortRestModal } from "./src/modals";
import { blankCharacterYaml } from "./src/new-character";
import { CharacterSheetSettingTab } from "./src/settings-tab";
import { ROLL_MODE_LABELS, abilityMods, cleanCharacter, d20, fmt, hitDiceTotal, hitDieType, nextRollMode } from "./src/rules";
import { EVENT_ROLL_MODE, HOVER_SOURCE, noticeWithUndo } from "./src/sections";
import { CharacterStore, parseCharacter } from "./src/store";
import { TemplateNotes } from "./src/template-notes";
import { TemplateSuggest } from "./src/template-suggest";
import type { LoadedCharacter } from "./src/store";
import { DEFAULT_SETTINGS, type CharacterData, type CharacterState, type PluginSettings } from "./src/types";
import { migratePresets } from "./src/view-config";
import { CharacterView, VIEW_CHARACTER } from "./src/views/character-view";
import { InitiativeView, VIEW_INITIATIVE } from "./src/views/initiative-view";
import { SpellBrowserView, VIEW_SPELLS } from "./src/views/spell-browser-view";

const DICE_ROLLER_ID = "obsidian-dice-roller";

const TEMPLATE = `\`\`\`character
name: Mira of the Vale
race: Half-Elf
class: Cleric
level: 3
background: Acolyte
party: true
ac: 16
hp: 24
hp_max: 24
speed: 30 ft.
stats: { str: 10, dex: 12, con: 14, int: 10, wis: 16, cha: 13 }
saves: [wis, cha]
skills: [insight, medicine, religion]
attacks:
  - name: Mace
    ability: str
    damage: 1d6
spellcasting:
  ability: wis
  slots: { 1: 4, 2: 2 }
spells:
  - name: Sacred Flame
    level: 0
    damage: 1d8
  - name: Cure Wounds
    level: 1
    prepared: true
    damage: 1d8+3
  - name: Bless
    level: 1
    prepared: true
    concentration: true
  - name: Spiritual Weapon
    level: 2
inventory:
  - name: Mace
    equipped: true
  - name: Shield
    equipped: true
  - name: Potion of Healing
    qty: 2
features:
  - name: Channel Divinity
    desc: Turn Undead.
    uses: 1
    recharge: short
hit_dice: 3d8
coins: { gp: 15, sp: 4 }
proficiencies:
  armor: [light, medium, shields]
  weapons: simple
  languages: [Common, Elvish]
personality:
  ideals: Mercy for everyone.
custom:
  - id: grace
    name: Goddess's Grace
    type: counter
    max: 3
    recharge: long
\`\`\`
`;

export default class CharacterSheetPlugin extends Plugin {
	settings: PluginSettings = structuredClone(DEFAULT_SETTINGS);
	store!: CharacterStore;
	encounter!: EncounterController;
	compendium!: CompendiumIndex;
	providers!: Record<ProviderId, Provider>;
	templates!: TemplateNotes;

	async onload() {
		await this.loadSettings();
		this.store = new CharacterStore(this.app);
		this.templates = new TemplateNotes(this);
		this.encounter = new EncounterController(this);
		this.compendium = new CompendiumIndex(this.app, () => this.settings.compendium.folder);
		this.providers = createProviders(createIo(this.app));
		this.addSettingTab(new CharacterSheetSettingTab(this.app, this));
		// Najpierw podpowiedzi formuł {{ }} — wewnątrz {{ nie podpowiadamy nazw z kompendium
		this.registerEditorSuggest(new TemplateSuggest(this));
		this.registerEditorSuggest(new CompendiumEditorSuggest(this));
		// Formuły {{ }} w notatkach: @Postać, notatka postaci, podgląd linku z karty
		this.registerMarkdownPostProcessor((el, ctx) => this.templates.process(el, ctx));

		// Indeks kompendium: zbuduj po starcie, potem nadążaj za zmianami w folderze
		this.app.workspace.onLayoutReady(() => this.compendium.rebuild());
		this.registerEvent(
			this.app.metadataCache.on("changed", (file, data) => {
				this.store.noteChanged(file.path, data); // indeks notatek z kartą (przed nasłuchami bloków)
				if (this.compendium.isCompendiumFile(file)) this.compendium.rebuildSoon();
			})
		);
		this.registerEvent(
			this.app.vault.on("delete", (file) => {
				if (file instanceof TFile && this.compendium.isCompendiumFile(file)) this.compendium.rebuildSoon();
			})
		);

		this.registerHoverLinkSource(HOVER_SOURCE, { display: "D&D Character Sheet", defaultMod: true });
		this.registerView(VIEW_CHARACTER, (leaf) => new CharacterView(leaf, this));
		this.registerView(VIEW_INITIATIVE, (leaf) => new InitiativeView(leaf, this));
		this.registerView(VIEW_SPELLS, (leaf) => new SpellBrowserView(leaf, this));

		this.registerMarkdownCodeBlockProcessor("character", (source, el, ctx) => {
			let data: CharacterData;
			try {
				data = parseCharacter(source);
			} catch (e) {
				el.createDiv({ cls: "cs-error", text: `YAML error in the character sheet: ${(e as Error).message}` });
				return;
			}
			ctx.addChild(new CharacterBlock(el, this, data, ctx.sourcePath));
		});
		// Blok widoku: wybrane sekcje bieżącej postaci, innej postaci albo drużyny
		this.registerMarkdownCodeBlockProcessor("cs", (source, el, ctx) => {
			ctx.addChild(new CsViewBlock(el, this, source, ctx.sourcePath));
		});

		this.updateRibbons();
		// Prawy przycisk w edytorze i na folderze: nowa postać, widok karty, widok zestawu
		registerContextMenus(this);
		this.updateStateVisibility();
		// Okna wydzielone (popout) mają własne body
		this.registerEvent(this.app.workspace.on("window-open", (win) => win.doc.body.toggleClass("cs-hide-state", this.settings.sheet.hideState)));
		this.register(() => this.eachBody((b) => b.removeClass("cs-hide-state")));

		/** Komenda działająca na bieżącej notatce (sprawdzenie bloku robi już sama akcja). */
		const onActive = (id: string, name: string, run: (file: TFile) => unknown) =>
			this.addCommand({
				id,
				name,
				checkCallback: (checking) => {
					const file = this.app.workspace.getActiveFile();
					if (!file || file.extension !== "md") return false;
					if (!checking) run(file);
					return true;
				},
			});

		this.addCommand({ id: "getting-started", name: "Getting started guide", callback: () => new GuideModal(this).open() });
		this.addCommand({ id: "new-character", name: "New character (blank sheet in a new note)", callback: () => this.newCharacter() });
		this.addCommand({
			id: "insert-blank-character-sheet",
			name: "Insert blank character sheet",
			// Imię z nazwy notatki, reszta do wpisania
			editorCallback: (editor: Editor, ctx) => editor.replaceSelection("```character\n" + blankCharacterYaml({ name: ctx.file?.basename ?? "" }) + "```\n"),
		});
		this.addCommand({
			id: "insert-character-sheet",
			name: "Insert example character (Mira, cleric)",
			editorCallback: (editor: Editor) => editor.replaceSelection(TEMPLATE),
		});
		this.addCommand({ id: "open-character-view", name: "Open character sheet panel", callback: () => this.openView(VIEW_CHARACTER) });
		this.addCommand({ id: "open-initiative-view", name: "Open initiative tracker", callback: () => this.openView(VIEW_INITIATIVE) });
		onActive("pin-character", "Pin current character to the panel", (f) => this.pinIfCharacter(f));
		onActive("edit-character", "Edit character sheet (current note) — save if already editing", (f) => this.toggleEdit(f));
		onActive("short-rest", "Short rest (current character)", (f) => this.shortRest(f));
		onActive("long-rest", "Long rest (current character)", (f) => this.longRest(f));
		onActive("add-to-encounter", "Add current character to the encounter", (f) => this.encounter.addCharacter(f));
		this.addCommand({ id: "next-turn", name: "Next turn", callback: () => this.encounter.nextTurn() });
		this.addCommand({ id: "previous-turn", name: "Previous turn", callback: () => this.encounter.previousTurn() });
		this.addCommand({ id: "import-compendium", name: "Import compendium content", callback: () => new ImportModal(this).open() });
		this.addCommand({ id: "open-spell-browser", name: "Spell browser (search and filter spells)", callback: () => this.openSpellBrowser() });
		this.addCommand({
			id: "import-single-entry",
			name: "Import single entries (spell, item, monster, background, species, feat, class)",
			callback: () => new SingleImportModal(this).open(),
		});
		this.addCommand({ id: "open-5etools-library", name: "5etools Library (choose books)", callback: () => new LibraryModal(this).open() });
		this.addCommand({ id: "homebrew-spell", name: "Homebrew creator: spell", callback: () => new HomebrewModal(this, "spell").open() });
		this.addCommand({ id: "homebrew-item", name: "Homebrew creator: item", callback: () => new HomebrewModal(this, "item").open() });
		this.addCommand({ id: "homebrew-monster", name: "Homebrew creator: monster", callback: () => new HomebrewModal(this, "monster").open() });
		this.addCommand({
			id: "cycle-roll-mode",
			name: "Cycle advantage/disadvantage",
			// Tylko przy włączonych rzutach — na „papierowej” karcie komenda nic by nie robiła
			checkCallback: (checking) => {
				if (!this.settings.sheet.rolls) return false;
				if (!checking) void this.cycleRollMode();
				return true;
			},
		});

		// Zmiana nazwy lub usunięcie notatek postaci
		this.registerEvent(
			this.app.vault.on("rename", async (file, oldPath) => {
				this.store.noteRenamed(oldPath, file.path);
				// Trwająca edycja idzie za notatką
				const draft = this.drafts.get(oldPath);
				if (draft) {
					this.drafts.delete(oldPath);
					this.drafts.set(file.path, draft);
				}
				if (this.settings.pinnedCharacter === oldPath) await this.setPinned(file.path);
				await this.encounter.renameFile(oldPath, file.path);
				this.compendium.rebuildSoon();
			})
		);
		this.registerEvent(
			this.app.vault.on("delete", async (file) => {
				this.store.noteDeleted(file.path);
				this.drafts.delete(file.path);
				if (this.settings.pinnedCharacter === file.path) await this.setPinned(null);
			})
		);
		// Imię, KP i max HP w trackerze nadążają za zmianami karty
		this.registerEvent(
			this.app.metadataCache.on("changed", (file) => {
				if (this.settings.encounter.combatants.some((c) => c.file === file.path)) this.encounter.syncCharacter(file);
			})
		);
	}

	/* ---------- ustawienia ---------- */

	async loadSettings() {
		const saved = ((await this.loadData()) ?? {}) as Partial<PluginSettings>;
		const defaults = structuredClone(DEFAULT_SETTINGS);
		const comp = saved.compendium;
		this.settings = {
			...defaults,
			...saved,
			sheet: {
				...defaults.sheet,
				...(saved.sheet ?? {}),
				presets: migratePresets(saved.sheet?.presets ?? {}, defaults.sheet.presets),
			},
			ribbon: { ...defaults.ribbon, ...(saved.ribbon ?? {}) },
			encounter: { ...defaults.encounter, ...(saved.encounter ?? {}) },
			compendium: {
				...defaults.compendium,
				...(comp ?? {}),
				urls: { ...defaults.compendium.urls, ...(comp?.urls ?? {}) },
				sources: { ...defaults.compendium.sources, ...(comp?.sources ?? {}) },
				library: { ...defaults.compendium.library, ...(comp?.library ?? {}) },
			},
		};
	}

	async saveSettings() {
		await this.saveData(this.settings);
	}

	private ribbons: Record<string, HTMLElement> = {};

	/** Pokazuje albo chowa ikony pluginu na lewym pasku (ustawienia `ribbon.*` i `library.ribbon`). */
	updateRibbons() {
		const icons: [id: string, show: boolean, icon: string, title: string, run: () => unknown][] = [
			["character", this.settings.ribbon.character, "user", "Character sheet panel", () => this.openView(VIEW_CHARACTER)],
			["initiative", this.settings.ribbon.initiative, "swords", "Initiative tracker", () => this.openView(VIEW_INITIATIVE)],
			["library", this.settings.compendium.library.ribbon, "library", "5etools Library", () => new LibraryModal(this).open()],
		];
		for (const [id, show, icon, title, run] of icons) {
			const el = this.ribbons[id];
			if (show && !el) this.ribbons[id] = this.addRibbonIcon(icon, title, () => void run());
			else if (!show && el) {
				el.remove();
				delete this.ribbons[id];
			}
		}
	}

	/**
	 * „Nowa postać”: okno z imieniem, klasą i poziomem → nowa notatka z pustą kartą, od razu otwarta.
	 * Bez `folder` — folder nowych notatek względem bieżącej notatki.
	 */
	newCharacter(folder?: TFolder) {
		new NewCharacterModal(this.app, async ({ name, className, level }) => {
			const active = this.app.workspace.getActiveFile();
			folder ??= this.app.fileManager.getNewFileParent(active?.path ?? "");
			const base = name.replace(/[\\/:*?"<>|#^[\]]/g, "").trim() || "New character";
			let path = normalizePath(`${folder.path}/${base}.md`);
			for (let i = 2; this.app.vault.getAbstractFileByPath(path); i++) path = normalizePath(`${folder.path}/${base} ${i}.md`);
			// Karta na górze (krótki blok cs), dane na dole pod „Data” — kursor w edytorze nie wpada w długi YAML
			const body = "```cs\n```\n\n## Notes\n\n\n## Data\n\n```character\n" + blankCharacterYaml({ name, className, level, dataOnly: true }) + "```\n";
			const file = await this.app.vault.create(path, body);
			await this.app.workspace.getLeaf(false).openFile(file);
			new Notice(`Created character: ${name}. Click "Edit character" on the sheet to fill in ability scores, AC and HP.`);
		}).open();
	}

	/* ---------- tryb edycji karty ---------- */

	/** Szkice edytowanych postaci (ścieżka notatki → dane). Zapis do pliku dopiero po „Save”. */
	readonly drafts = new Map<string, CharacterData>();

	startEdit(file: TFile, data: CharacterData) {
		if (!this.drafts.has(file.path)) this.drafts.set(file.path, structuredClone(data));
		this.refreshSheets();
	}

	/** Zmiana szkicu z przerysowaniem kart (np. dodanie albo usunięcie wiersza). */
	editDraft(file: TFile, fn: (d: CharacterData) => CharacterData) {
		const d = this.drafts.get(file.path);
		if (!d) return;
		this.drafts.set(file.path, fn(d));
		this.refreshSheets();
	}

	async saveEdit(file: TFile) {
		const d = this.drafts.get(file.path);
		if (!d) return;
		try {
			await this.store.updateData(file, () => cleanCharacter(d));
		} catch (e) {
			new Notice(`Could not save the character: ${(e as Error).message}`);
			return;
		}
		this.drafts.delete(file.path);
		this.refreshSheets();
		new Notice(`Saved: ${d.name ?? file.basename}`);
	}

	cancelEdit(file: TFile) {
		this.drafts.delete(file.path);
		this.refreshSheets();
	}

	/** Komenda: tryb edycji dla postaci z bieżącej notatki (albo zapis, gdy już trwa). */
	private async toggleEdit(file: TFile) {
		if (this.drafts.has(file.path)) return void (await this.saveEdit(file));
		const loaded = await this.loadForAction(file);
		if (loaded) this.startEdit(file, loaded.data);
	}

	/** Chowa (albo pokazuje) stan karty `cs` w panelu Właściwości — dane dalej są w notatce. */
	updateStateVisibility() {
		this.eachBody((b) => b.toggleClass("cs-hide-state", this.settings.sheet.hideState));
	}

	/** Body głównego okna i okien wydzielonych. */
	private eachBody(fn: (body: HTMLElement) => void) {
		const docs = new Set<Document>([document]);
		this.app.workspace.iterateAllLeaves((leaf) => void docs.add(leaf.view.containerEl.ownerDocument));
		for (const d of docs) fn(d.body);
	}

	/** Przerysowuje karty (np. po zmianie ustawień kompendium lub karty). */
	refreshSheets() {
		this.compendium.trigger("changed");
	}

	/* ---------- rzuty ---------- */

	roll(label: string, bonus: number) {
		const r = d20(this.settings.rollMode);
		const tag = r.value === 20 ? " — CRITICAL!" : r.value === 1 ? " — natural 1!" : "";
		new Notice(`${label}: ${r.value + bonus}  (${r.detail} ${fmt(bonus)})${tag}`);
	}

	async cycleRollMode() {
		this.settings.rollMode = nextRollMode(this.settings.rollMode);
		await this.saveSettings();
		this.app.workspace.trigger(EVENT_ROLL_MODE);
		new Notice(`Roll mode: ${ROLL_MODE_LABELS[this.settings.rollMode]}`);
	}

	diceRollerEnabled(): boolean {
		const plugins = (this.app as unknown as { plugins?: { enabledPlugins?: Set<string> } }).plugins;
		return !!plugins?.enabledPlugins?.has(DICE_ROLLER_ID);
	}

	/* ---------- panele ---------- */

	async openView(type: string) {
		const leaf = await this.app.workspace.ensureSideLeaf(type, "right", { active: true, reveal: true });
		await this.app.workspace.revealLeaf(leaf);
	}

	/** Przeglądarka czarów w panelu bocznym; z `file` — od razu dla tej postaci. */
	async openSpellBrowser(file?: TFile) {
		await this.openView(VIEW_SPELLS);
		const view = this.app.workspace.getLeavesOfType(VIEW_SPELLS)[0]?.view;
		if (file && view instanceof SpellBrowserView) await view.showFor(file);
	}

	async setPinned(path: string | null) {
		this.settings.pinnedCharacter = path;
		await this.saveSettings();
		for (const leaf of this.app.workspace.getLeavesOfType(VIEW_CHARACTER)) {
			if (leaf.view instanceof CharacterView) await leaf.view.refresh();
		}
	}

	private async pinIfCharacter(file: TFile) {
		if (!(await this.store.hasCharacter(file))) {
			new Notice("This note has no ```character block.");
			return;
		}
		await this.setPinned(file.path);
		await this.openView(VIEW_CHARACTER);
		new Notice(`Pinned: ${file.basename}`);
	}

	/* ---------- odpoczynki ---------- */

	/** Wczytuje postać do akcji; przy braku bloku albo błędzie YAML pokazuje komunikat i zwraca null. */
	private async loadForAction(file: TFile): Promise<LoadedCharacter | null> {
		try {
			const loaded = await this.store.load(file);
			if (!loaded) new Notice("This note has no ```character block.");
			return loaded;
		} catch (e) {
			new Notice(`YAML error in the character sheet: ${(e as Error).message}`);
			return null;
		}
	}

	/** Krótki odpoczynek: okno z wydanymi kośćmi wytrzymałości i odzyskanymi PW. */
	async shortRest(file: TFile) {
		const loaded = await this.loadForAction(file);
		if (!loaded) return;
		const { data, state } = loaded;
		const name = data.name ?? file.basename;
		const total = hitDiceTotal(data);
		new ShortRestModal(
			this.app,
			{
				name,
				hitDiceLeft: Math.max(0, total - (state.hit_dice_used ?? 0)),
				hitDiceTotal: total,
				die: hitDieType(data),
				conMod: abilityMods(data).con,
				rolls: this.settings.sheet.rolls,
			},
			async (input) => {
				const spent = await this.store.shortRest(file, data, input);
				const parts = [
					input.healed > 0 && `+${input.healed} HP`,
					spent > 0 && `Hit Dice spent: ${spent}`,
					"short-rest features recharged",
				].filter(Boolean);
				new Notice(`${name}: short rest — ${parts.join(", ")}.`);
			}
		).open();
	}

	async longRest(file: TFile) {
		const loaded = await this.loadForAction(file);
		if (!loaded) return;
		// Stan sprzed odpoczynku — jedno kliknięcie czyści PW, sloty i użycia, więc daje się cofnąć
		const before: CharacterState = JSON.parse(JSON.stringify(loaded.state));
		await this.store.longRest(file, loaded.data);
		noticeWithUndo(`${loaded.data.name ?? file.basename}: long rest — HP, spell slots, feature uses and Hit Dice restored.`, () =>
			this.store.updateState(file, (s) => {
				const rec = s as Record<string, unknown>;
				for (const k of Object.keys(rec)) delete rec[k];
				Object.assign(rec, before);
			})
		);
	}
}
