export type Ability = "str" | "dex" | "con" | "int" | "wis" | "cha";

export type RollMode = "normal" | "adv" | "dis";

/** Rodzaj odpoczynku. Długi odnawia też wszystko, co odnawia krótki. */
export type RestKind = "short" | "long";

export interface Attack {
	name: string;
	ability?: Ability; // z której cechy liczyć trafienie (domyślnie str)
	proficient?: boolean; // domyślnie true
	bonus?: number | string; // dodatkowa premia, np. +1 z magicznej broni; może być formułą "{{mod.cha}}"
	damage?: string; // np. "1d8+3"
	notes?: string;
}

/** `uses` może być liczbą albo formułą, np. "{{max(1, mod.cha)}}" (patrz template.ts). */
export type Feature = string | { name: string; desc?: string; uses?: number | string; recharge?: RestKind };

export interface Coins {
	cp?: number;
	sp?: number;
	ep?: number;
	gp?: number;
	pp?: number;
}

/** Własne pole karty: wartość zmienna trafia do cs.custom.<id> we frontmatterze. */
export interface CustomField {
	id: string;
	name: string;
	type: "counter" | "number" | "text" | "list" | "check";
	max?: number | string; // dla licznika; może być formułą, np. "{{prof}}"
	recharge?: RestKind; // licznik czyszczony przy odpoczynku (bez tego odpoczynek go nie rusza)
	default?: unknown;
}

/** Konfiguracja widoku: w bloku character (pole `sheet`) albo w bloku cs. */
export interface SheetConfig {
	show?: string | string[];
	hide?: string | string[];
	layout?: "full" | "compact";
	title?: boolean; // imię postaci w karcie (domyślnie: tylko gdy różni się od nazwy notatki)
	skills?: string[];
	spells?: { prepared_only?: boolean; levels?: number[] };
	inventory?: { equipped_only?: boolean };
}

export interface Spell {
	name: string; // może być linkiem: "[[Leczenie ran]]"
	level?: number; // 0 = sztuczka
	prepared?: boolean; // domyślny stan „przygotowany”
	always?: boolean; // zawsze przygotowany (np. z domeny)
	damage?: string; // formuła obrażeń/leczenia
	school?: string;
	time?: string; // czas rzucania
	range?: string;
	concentration?: boolean;
	ritual?: boolean;
	notes?: string;
}

export interface InventoryItem {
	name: string; // samą nazwą („Staff of Power”) albo linkiem
	qty?: number;
	weight?: number; // nadpisuje wagę z kompendium (lb za sztukę)
	equipped?: boolean;
	attuned?: boolean;
	notes?: string;
}

export interface Spellcasting {
	ability?: Ability;
	slots?: Record<string, number>; // { "1": 4, "2": 3 }
	recharge?: RestKind; // "short" — sloty wracają po krótkim odpoczynku (czarnoksiężnik); domyślnie po długim
}

/** Stałe dane postaci zapisane w bloku ```character. */
export interface CharacterData {
	name?: string;
	race?: string;
	class?: string;
	level?: number;
	background?: string;
	alignment?: string;
	xp?: number;
	ac?: number;
	hp?: number; // wartość początkowa, gdy brak stanu we frontmatterze
	hp_max?: number;
	speed?: number | string;
	initiative_bonus?: number; // dodatkowa premia do inicjatywy
	hit_dice?: string; // np. "3d8"
	party?: boolean; // należy do drużyny — przycisk „+ Drużyna” w trackerze
	stats?: Partial<Record<Ability, number>> | number[];
	saves?: Ability[];
	skills?: string[];
	expertise?: string[];
	attacks?: Attack[];
	features?: Feature[];
	feats?: Feature[];
	proficiencies?: { armor?: string | string[]; weapons?: string | string[]; tools?: string | string[]; languages?: string | string[] };
	personality?: { traits?: string; ideals?: string; bonds?: string; flaws?: string };
	coins?: Coins; // stan początkowy — zmiany trafiają do cs.coins
	custom?: CustomField[];
	sheet?: SheetConfig;
	spellcasting?: Spellcasting;
	spells?: (Spell | string)[]; // pozycja może być samą nazwą: "Fireball"
	inventory?: (InventoryItem | string)[];
	notes?: string;
}

/** Zmienny stan postaci zapisywany we frontmatterze notatki pod kluczem `cs`. */
export interface CharacterState {
	hp?: number;
	temp_hp?: number;
	temp_max_hp?: number; // tymczasowa zmiana maksimum PW: +5 z czaru Aid, −7 z wyssania życia
	slots_used?: Record<string, number>;
	prepared?: string[]; // nazwy przygotowanych czarów (nadpisuje Spell.prepared)
	hit_dice_used?: number;
	death?: { success?: number; fail?: number };
	inspiration?: boolean;
	conditions?: string[];
	coins?: Coins;
	uses?: Record<string, number>; // zużyte użycia zdolności (po nazwie)
	custom?: Record<string, unknown>;
}

/** Krótki odpoczynek: ile kości wytrzymałości wydano i ile PW odzyskano (wynik rzutu przy stole). */
export interface ShortRestInput {
	hitDice: number;
	healed: number;
}

export interface Combatant {
	id: string;
	name: string;
	initiative: number | null;
	initBonus: number;
	ac?: number;
	hp?: number; // tylko potwory — postacie trzymają HP we własnej notatce
	hpMax?: number; // u postaci: maksimum z tymczasową zmianą
	file?: string; // ścieżka notatki postaci
	note?: string; // ścieżka notatki potwora z kompendium
}

export interface Encounter {
	round: number;
	activeId: string | null; // czyja jest teraz tura
	combatants: Combatant[];
}

export type MaterialKind = "spell" | "item" | "monster";
export type SourceProvider = "open5e" | "dnd5eapi" | "5etools";

export interface CompendiumSettings {
	folder: string; // gdzie zapisywać notatki kompendium
	autoLink: boolean; // linkować czary/przedmioty z karty do notatek kompendium
	overwrite: "skip" | "update"; // co robić z już istniejącymi notatkami
	statblocks: boolean; // dodawać blok ```statblock (Fantasy Statblocks) w notatkach potworów
	images: boolean; // pobierać obrazy (zapis w <folder>/Images)
	imageBase: string; // 5etools: adres URL lub folder w vaulcie z obrazami (repozytorium obrazów 5etools)
	homebrewSource: string; // domyślne źródło wpisów z kreatora homebrew
	provider: SourceProvider; // ostatnio używane źródło
	urls: Record<SourceProvider, string>;
	sources: Record<SourceProvider, string[]>; // zaznaczone książki/dokumenty
	materials: MaterialKind[];
	library: LibrarySettings;
}

/** Biblioteka 5etools: skąd brać dane i które książki użytkownik posiada. */
export interface LibrarySettings {
	kind: "" | "url" | "path"; // "" = jeszcze nie połączono; path = folder albo plik ZIP
	location: string; // adres URL albo ścieżka (w vaulcie lub — na komputerze — na dysku)
	imageBase: string; // adres URL lub folder z obrazami 5etools (img/)
	books: string[]; // „moje książki” — ostatnio zaznaczone
	imported: Record<string, { date: string; version?: string }>; // książka → kiedy i z jakiej wersji danych
	materials: MaterialKind[];
	reprints: "newest" | "all";
	images: "none" | "links" | "tokens" | "all";
	ribbon: boolean; // ikona biblioteki na pasku bocznym (wstążce)
}

export interface SheetSettings {
	defaultSections: string[];
	presets: Record<string, string[]>;
	layout: "full" | "compact";
	rolls: boolean; // rzuty kośćmi po kliknięciu (domyślnie wyłączone — karta „papierowa”)
	hideState: boolean; // chowa właściwość `cs` (stan karty) w panelu Właściwości notatki
}

export interface PluginSettings {
	pinnedCharacter: string | null;
	/** Ikony pluginu na lewym pasku (Biblioteka 5etools ma własne `compendium.library.ribbon`). */
	ribbon: { character: boolean; initiative: boolean };
	sheet: SheetSettings;
	rollMode: RollMode;
	encounter: Encounter;
	compendium: CompendiumSettings;
}

export const DEFAULT_SECTIONS = [
	"header", "combat", "abilities", "skills", "attacks", "spellcasting", "spells",
	"inventory", "coins", "features", "feats", "proficiencies", "personality", "custom", "notes",
];

export const DEFAULT_SETTINGS: PluginSettings = {
	pinnedCharacter: null,
	ribbon: { character: true, initiative: true },
	sheet: {
		defaultSections: [...DEFAULT_SECTIONS],
		presets: {
			fight: ["hp", "combat", "attacks"],
			stats: ["abilities", "skills"],
			magic: ["spellcasting", "spells"],
			party: ["header", "ac", "hp", "passive", "conditions"],
		},
		layout: "full",
		rolls: false,
		hideState: true,
	},
	rollMode: "normal",
	encounter: { round: 1, activeId: null, combatants: [] },
	compendium: {
		folder: "Assets/5etools",
		autoLink: true,
		overwrite: "skip",
		statblocks: true,
		images: true,
		imageBase: "",
		homebrewSource: "Homebrew",
		provider: "open5e",
		urls: { open5e: "https://api.open5e.com", dnd5eapi: "https://www.dnd5eapi.co", "5etools": "" },
		sources: { open5e: [], dnd5eapi: ["srd-2014"], "5etools": [] },
		materials: ["spell", "item"],
		library: {
			kind: "",
			location: "",
			imageBase: "",
			books: [],
			imported: {},
			materials: ["spell", "item", "monster"],
			reprints: "newest",
			images: "tokens",
			ribbon: true,
		},
	},
};
