import { Editor, Notice, Plugin, TFile } from "obsidian";
import { CharacterBlock, CsViewBlock } from "./src/blocks";
import { CompendiumEditorSuggest } from "./src/compendium/editor-suggest";
import { HomebrewModal } from "./src/compendium/homebrew-modal";
import { CompendiumIndex } from "./src/compendium/index";
import { ImportModal } from "./src/compendium/import-modal";
import { LibraryModal } from "./src/compendium/library-modal";
import { createIo, createProviders } from "./src/compendium/providers";
import type { Provider, ProviderId } from "./src/compendium/common";
import { EncounterController } from "./src/encounter";
import { ShortRestModal } from "./src/modals";
import { CharacterSheetSettingTab } from "./src/settings-tab";
import { ROLL_MODE_LABELS, abilityMods, d20, fmt, hitDiceTotal, hitDieType, nextRollMode } from "./src/rules";
import { EVENT_ROLL_MODE, HOVER_SOURCE } from "./src/sections";
import { CharacterStore, parseCharacter } from "./src/store";
import { TemplateNotes } from "./src/template-notes";
import { TemplateSuggest } from "./src/template-suggest";
import type { LoadedCharacter } from "./src/store";
import { DEFAULT_SETTINGS, type CharacterData, type PluginSettings } from "./src/types";
import { CharacterView, VIEW_CHARACTER } from "./src/views/character-view";
import { InitiativeView, VIEW_INITIATIVE } from "./src/views/initiative-view";

const DICE_ROLLER_ID = "obsidian-dice-roller";

const TEMPLATE = `\`\`\`character
name: Mira z Doliny
race: Półelfka
class: Kleryczka
level: 3
background: Akolitka
party: true
ac: 16
hp: 24
hp_max: 24
speed: 9 m
stats: { str: 10, dex: 12, con: 14, int: 10, wis: 16, cha: 13 }
saves: [wis, cha]
skills: [insight, medicine, religion]
attacks:
  - name: Buzdygan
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
  - name: Ukierunkowanie boskości
    desc: Odpędzanie nieumarłych.
    uses: 1
    recharge: short
hit_dice: 3d8
coins: { gp: 15, sp: 4 }
proficiencies:
  armor: [light, medium, shields]
  weapons: simple
  languages: [Common, Elvish]
personality:
  ideals: Miłosierdzie wobec każdego.
custom:
  - id: laska
    name: Łaska bogini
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
			this.app.metadataCache.on("changed", (file) => {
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

		this.registerMarkdownCodeBlockProcessor("character", (source, el, ctx) => {
			let data: CharacterData;
			try {
				data = parseCharacter(source);
			} catch (e) {
				el.createDiv({ cls: "cs-error", text: `Błąd w YAML karty postaci: ${(e as Error).message}` });
				return;
			}
			ctx.addChild(new CharacterBlock(el, this, data, ctx.sourcePath));
		});
		// Blok widoku: wybrane sekcje bieżącej postaci, innej postaci albo drużyny
		this.registerMarkdownCodeBlockProcessor("cs", (source, el, ctx) => {
			ctx.addChild(new CsViewBlock(el, this, source, ctx.sourcePath));
		});

		this.addRibbonIcon("user", "Panel karty postaci", () => this.openView(VIEW_CHARACTER));
		this.addRibbonIcon("swords", "Tracker inicjatywy", () => this.openView(VIEW_INITIATIVE));
		this.updateLibraryRibbon();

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

		this.addCommand({
			id: "insert-character-sheet",
			name: "Wstaw szablon karty postaci",
			editorCallback: (editor: Editor) => editor.replaceSelection(TEMPLATE),
		});
		this.addCommand({ id: "open-character-view", name: "Otwórz panel karty postaci", callback: () => this.openView(VIEW_CHARACTER) });
		this.addCommand({ id: "open-initiative-view", name: "Otwórz tracker inicjatywy", callback: () => this.openView(VIEW_INITIATIVE) });
		onActive("pin-character", "Przypnij bieżącą postać do panelu", (f) => this.pinIfCharacter(f));
		onActive("short-rest", "Krótki odpoczynek (bieżąca postać)", (f) => this.shortRest(f));
		onActive("long-rest", "Długi odpoczynek (bieżąca postać)", (f) => this.longRest(f));
		onActive("add-to-encounter", "Dodaj bieżącą postać do walki", (f) => this.encounter.addCharacter(f));
		this.addCommand({ id: "next-turn", name: "Następna tura", callback: () => this.encounter.nextTurn() });
		this.addCommand({ id: "previous-turn", name: "Poprzednia tura", callback: () => this.encounter.previousTurn() });
		this.addCommand({ id: "import-compendium", name: "Pobierz materiały do kompendium", callback: () => new ImportModal(this).open() });
		this.addCommand({ id: "open-5etools-library", name: "Biblioteka 5etools (wybierz książki)", callback: () => new LibraryModal(this).open() });
		this.addCommand({ id: "homebrew-spell", name: "Kreator homebrew: czar", callback: () => new HomebrewModal(this, "spell").open() });
		this.addCommand({ id: "homebrew-item", name: "Kreator homebrew: przedmiot", callback: () => new HomebrewModal(this, "item").open() });
		this.addCommand({ id: "homebrew-monster", name: "Kreator homebrew: potwór", callback: () => new HomebrewModal(this, "monster").open() });
		this.addCommand({ id: "cycle-roll-mode", name: "Przełącz ułatwienie/utrudnienie", callback: () => this.cycleRollMode() });

		// Zmiana nazwy lub usunięcie notatek postaci
		this.registerEvent(
			this.app.vault.on("rename", async (file, oldPath) => {
				if (this.settings.pinnedCharacter === oldPath) await this.setPinned(file.path);
				await this.encounter.renameFile(oldPath, file.path);
				this.compendium.rebuildSoon();
			})
		);
		this.registerEvent(
			this.app.vault.on("delete", async (file) => {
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
				presets: { ...defaults.sheet.presets, ...(saved.sheet?.presets ?? {}) },
			},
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

	private libraryRibbon: HTMLElement | null = null;

	/** Pokazuje albo chowa ikonę Biblioteki 5etools na pasku bocznym (ustawienie `library.ribbon`). */
	updateLibraryRibbon() {
		const show = this.settings.compendium.library.ribbon;
		if (show && !this.libraryRibbon) {
			this.libraryRibbon = this.addRibbonIcon("library", "Biblioteka 5etools", () => new LibraryModal(this).open());
		} else if (!show && this.libraryRibbon) {
			this.libraryRibbon.remove();
			this.libraryRibbon = null;
		}
	}

	/** Przerysowuje karty (np. po zmianie ustawień kompendium lub karty). */
	refreshSheets() {
		this.compendium.trigger("changed");
	}

	/* ---------- rzuty ---------- */

	roll(label: string, bonus: number) {
		const r = d20(this.settings.rollMode);
		const tag = r.value === 20 ? " — KRYTYK!" : r.value === 1 ? " — pech!" : "";
		new Notice(`${label}: ${r.value + bonus}  (${r.detail} ${fmt(bonus)})${tag}`);
	}

	async cycleRollMode() {
		this.settings.rollMode = nextRollMode(this.settings.rollMode);
		await this.saveSettings();
		this.app.workspace.trigger(EVENT_ROLL_MODE);
		new Notice(`Tryb rzutów: ${ROLL_MODE_LABELS[this.settings.rollMode]}`);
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

	async setPinned(path: string | null) {
		this.settings.pinnedCharacter = path;
		await this.saveSettings();
		for (const leaf of this.app.workspace.getLeavesOfType(VIEW_CHARACTER)) {
			if (leaf.view instanceof CharacterView) await leaf.view.refresh();
		}
	}

	private async pinIfCharacter(file: TFile) {
		if (!(await this.store.hasCharacter(file))) {
			new Notice("Ta notatka nie zawiera bloku ```character.");
			return;
		}
		await this.setPinned(file.path);
		await this.openView(VIEW_CHARACTER);
		new Notice(`Przypięto: ${file.basename}`);
	}

	/* ---------- odpoczynki ---------- */

	/** Wczytuje postać do akcji; przy braku bloku albo błędzie YAML pokazuje komunikat i zwraca null. */
	private async loadForAction(file: TFile): Promise<LoadedCharacter | null> {
		try {
			const loaded = await this.store.load(file);
			if (!loaded) new Notice("Ta notatka nie zawiera bloku ```character.");
			return loaded;
		} catch (e) {
			new Notice(`Błąd w YAML karty postaci: ${(e as Error).message}`);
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
					input.healed > 0 && `+${input.healed} PW`,
					spent > 0 && `wydane kości wytrzymałości: ${spent}`,
					"zdolności „krótki odp.” odnowione",
				].filter(Boolean);
				new Notice(`${name}: krótki odpoczynek — ${parts.join(", ")}.`);
			}
		).open();
	}

	async longRest(file: TFile) {
		const loaded = await this.loadForAction(file);
		if (!loaded) return;
		await this.store.longRest(file, loaded.data);
		new Notice(`${loaded.data.name ?? file.basename}: długi odpoczynek — PW, sloty, użycia i kości wytrzymałości odnowione.`);
	}
}
