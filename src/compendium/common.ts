/*
 * Wspólne typy i budowanie notatek kompendium.
 * Ten moduł NIE importuje „obsidian”, więc da się go testować w zwykłym Node.
 */

/** Rodzaje importowane hurtowo (książkami/dokumentami). */
export type MaterialType = "spell" | "item" | "monster";
/** Opcje postaci — na razie tylko import pojedynczych wpisów. */
export type OptionType = "background" | "species" | "feat" | "class";
/** Każdy rodzaj notatki kompendium (pole `compendium` we frontmatterze). */
export type EntryKind = MaterialType | OptionType;

/** Znaczniki części generowanej w notatce kompendium (reszta należy do użytkownika). */
export const GEN_START = "%% compendium:start — this part is replaced on update %%";
export const GEN_END = "%% compendium:end %%";
/** Nagłówek części użytkownika pod częścią generowaną. */
export const MY_NOTES = "## My notes";

// Znaczniki rozpoznajemy także w dawnej, polskiej wersji (notatki sprzed tłumaczenia na angielski)
const GEN_START_RE = /%% (?:compendium|kompendium):start[^\n]*?%%/;
const GEN_END_RE = /%% (?:compendium|kompendium):end %%/;
const MY_NOTES_RE = /^\s*## (?:My notes|Moje notatki)\s*/;
/** Dawne tagi kompendium — przy aktualizacji zastępujemy je nowymi. */
export const isLegacyTag = (t: unknown) => typeof t === "string" && t.startsWith("kompendium/");

/** Położenie części generowanej: od znacznika początku do końca znacznika końca. */
export function findGenerated(text: string): { start: number; bodyStart: number; bodyEnd: number; end: number } | null {
	const s = GEN_START_RE.exec(text);
	if (!s) return null;
	const bodyStart = s.index + s[0].length;
	const e = GEN_END_RE.exec(text.slice(bodyStart));
	if (!e) return null;
	const bodyEnd = bodyStart + e.index;
	return { start: s.index, bodyStart, bodyEnd, end: bodyEnd + e[0].length };
}
export type ProviderId = "open5e" | "dnd5eapi" | "5etools";

export const MATERIALS: MaterialType[] = ["spell", "item", "monster"];
export const ENTRY_KINDS: EntryKind[] = ["spell", "item", "monster", "background", "species", "feat", "class"];
export const isEntryKind = (v: unknown): v is EntryKind => typeof v === "string" && (ENTRY_KINDS as string[]).includes(v);
export const KIND_LABELS: Record<EntryKind, string> = {
	spell: "Spells", item: "Items", monster: "Monsters", background: "Backgrounds", species: "Species (races)", feat: "Feats", class: "Classes",
};
export const KIND_SINGULAR: Record<EntryKind, string> = {
	spell: "spell", item: "item", monster: "monster", background: "background", species: "species", feat: "feat", class: "class",
};
export const KIND_FOLDERS: Record<EntryKind, string> = {
	spell: "Spells", item: "Items", monster: "Monsters", background: "Backgrounds", species: "Species", feat: "Feats", class: "Classes",
};
export const MATERIAL_LABELS: Record<MaterialType, string> = { spell: KIND_LABELS.spell, item: KIND_LABELS.item, monster: KIND_LABELS.monster };
export const MATERIAL_FOLDERS: Record<MaterialType, string> = { spell: KIND_FOLDERS.spell, item: KIND_FOLDERS.item, monster: KIND_FOLDERS.monster };
const kindTag = (k: EntryKind) => `compendium/${k}`;

/** Gotowy wpis do zapisania jako notatka. */
export interface CompendiumEntry {
	kind: EntryKind;
	name: string;
	source: string; // klucz źródła, np. "srd-2024", "XPHB"
	sourceName: string;
	fm: Record<string, unknown>; // frontmatter
	body: string; // treść Markdown (część generowana)
	images: string[]; // adresy URL albo ścieżki w vaulcie — pobierane i osadzane przy zapisie
}

export interface SourceInfo {
	key: string;
	name: string;
	detail?: string;
}

/** Wejście/wyjście wstrzykiwane przez plugin (requestUrl, odczyt z vaulta) — w testach podmieniane. */
export interface Io {
	getJson(url: string): Promise<unknown>;
	readText(pathOrUrl: string): Promise<string>;
	/** Rozwija wpis użytkownika: folder w vaulcie → wszystkie pliki .json w nim (rekurencyjnie). */
	expand(pathOrUrl: string): Promise<string[]>;
}

export interface FetchOptions {
	kinds: MaterialType[];
	sources: string[];
	statblocks: boolean; // dodawać blok ```statblock dla Fantasy Statblocks
	images: boolean; // zbierać adresy obrazów
	imageBase?: string; // 5etools: adres (lub folder w vaulcie) z obrazami, np. https://…/5etools-img
	onProgress: (text: string) => void;
	isCancelled: () => boolean;
}

export interface FetchResult {
	entries: CompendiumEntry[];
	warnings: string[];
}

export interface Provider {
	id: ProviderId;
	label: string;
	defaultUrl: string;
	urlHint: string;
	multiline: boolean; // 5etools: kilka adresów/ścieżek, po jednym w linii
	materials: MaterialType[];
	licenseNote: string;
	listSources(url: string): Promise<SourceInfo[]>;
	fetch(url: string, opts: FetchOptions): Promise<FetchResult>;
}

/* ---------------- znormalizowane dane ---------------- */

export interface SpellInfo {
	name: string;
	level: number;
	school?: string;
	castingTime?: string;
	range?: string;
	components?: string;
	duration?: string;
	concentration: boolean;
	ritual: boolean;
	classes?: string[];
	damage?: string;
	desc: string;
	higherLevel?: string;
	lore?: string;
	images?: string[];
}

export interface ItemInfo {
	name: string;
	category?: string;
	rarity?: string;
	attunement: boolean;
	attunementNote?: string;
	weight?: number;
	cost?: string;
	damage?: string;
	ac?: string; // zbroje i tarcze, np. "18" albo "+2"
	properties?: string; // właściwości broni, np. "Versatile (1d10), Finesse"
	range?: string; // zasięg broni, np. "80/320 ft."
	mastery?: string; // mistrzostwo broni (zasady 2024)
	requirements?: string; // np. "Strength 15, Stealth Disadvantage"
	magic: boolean;
	desc: string;
	lore?: string;
	images?: string[];
}

export interface NamedText {
	name: string;
	desc: string;
}

export interface MonsterInfo {
	name: string;
	size?: string;
	type?: string;
	alignment?: string;
	ac?: number;
	acNote?: string;
	hp?: number;
	hitDice?: string;
	speed?: string;
	stats: [number, number, number, number, number, number];
	saves?: Record<string, number>;
	skills?: Record<string, number>;
	immunities?: string;
	resistances?: string;
	vulnerabilities?: string;
	conditionImmunities?: string;
	senses?: string;
	languages?: string;
	cr?: string;
	xp?: number;
	initBonus?: number;
	traits: NamedText[];
	actions: NamedText[];
	bonusActions: NamedText[];
	reactions: NamedText[];
	legendary: NamedText[];
	legendaryIntro?: string; // wstęp do akcji legendarnych
	lairActions?: string; // Markdown
	regionalEffects?: string; // Markdown
	lore?: string;
	images?: string[];
}

/** Cecha zdobywana na danym poziomie (klasy i podklasy). */
export interface LevelFeature {
	level: number;
	name: string;
	desc: string;
}

export interface BackgroundInfo {
	name: string;
	abilities?: string; // np. "Intelligence, Wisdom, Charisma" (zasady 2024)
	feat?: string;
	skills?: string[];
	tools?: string;
	languages?: string;
	equipment?: string;
	desc: string; // pełny tekst (w 5etools zawiera zwykle także listę biegłości)
	lore?: string;
	images?: string[];
}

export interface SpeciesInfo {
	name: string;
	parent?: string; // podrasa: nazwa rasy bazowej
	size?: string;
	speed?: string;
	creatureType?: string;
	abilities?: string;
	darkvision?: number;
	languages?: string;
	desc: string;
	lore?: string;
	images?: string[];
}

export interface FeatInfo {
	name: string;
	category?: string; // Origin, General, Fighting Style, Epic Boon
	prerequisite?: string;
	abilities?: string;
	repeatable: boolean;
	desc: string;
	lore?: string;
	images?: string[];
}

export interface SubclassInfo {
	name: string;
	sourceName?: string;
	desc?: string;
	features: LevelFeature[];
}

export interface ClassInfo {
	name: string;
	hitDie?: string; // np. "d8"
	primaryAbility?: string;
	saves?: string[];
	armor?: string;
	weapons?: string;
	tools?: string;
	skills?: string;
	equipment?: string;
	spellcastingAbility?: string;
	subclassTitle?: string;
	table?: string; // tabela klasy (Markdown)
	features: LevelFeature[];
	subclasses: SubclassInfo[];
	desc?: string;
	lore?: string;
	images?: string[];
}

/* ---------------- pomocnicze ---------------- */

export const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
export const str = (v: unknown): string | undefined => (typeof v === "string" && v.trim() ? v.trim() : undefined);
export const num = (v: unknown): number | undefined => {
	const n = typeof v === "number" ? v : typeof v === "string" ? parseFloat(v) : NaN;
	return Number.isFinite(n) ? n : undefined;
};
export const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
export const nameOf = (v: unknown): string | undefined => (isObj(v) ? str(v.name) : str(v));
export const mod = (score: number) => Math.floor((score - 10) / 2);
export const signed = (n: number) => (n >= 0 ? `+${n}` : `${n}`);
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Pierwsza formuła kości w tekście, np. "8d6" albo "2d8 + 3". */
export function firstDice(text: string | undefined): string | undefined {
	const m = text?.match(/\b(\d+d\d+(?:\s*[+-]\s*\d+)?)\b/i);
	return m ? m[1].replace(/\s+/g, "") : undefined;
}

export function crToString(cr: number | string | undefined): string | undefined {
	if (cr === undefined) return undefined;
	if (typeof cr === "string") return cr;
	if (cr === 0.125) return "1/8";
	if (cr === 0.25) return "1/4";
	if (cr === 0.5) return "1/2";
	return String(cr);
}

const XP_BY_CR: Record<string, number> = {
	"0": 10, "1/8": 25, "1/4": 50, "1/2": 100, "1": 200, "2": 450, "3": 700, "4": 1100, "5": 1800,
	"6": 2300, "7": 2900, "8": 3900, "9": 5000, "10": 5900, "11": 7200, "12": 8400, "13": 10000,
	"14": 11500, "15": 13000, "16": 15000, "17": 18000, "18": 20000, "19": 22000, "20": 25000,
	"21": 33000, "22": 41000, "23": 50000, "24": 62000, "25": 75000, "26": 90000, "27": 105000,
	"28": 120000, "29": 135000, "30": 155000,
};
export const xpForCr = (cr: string | undefined) => (cr !== undefined ? XP_BY_CR[cr] : undefined);

/** Wykonuje zadania z ograniczoną równoległością (żeby nie zalać API zapytaniami). */
export async function pool<T, R>(items: T[], limit: number, fn: (item: T, i: number) => Promise<R>, isCancelled: () => boolean): Promise<R[]> {
	const out: R[] = new Array(items.length);
	let next = 0;
	const worker = async () => {
		while (next < items.length && !isCancelled()) {
			const i = next++;
			out[i] = await fn(items[i], i);
		}
	};
	await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
	return out.filter((x) => x !== undefined);
}

const removeEmpty = (o: Record<string, unknown>) => {
	for (const k of Object.keys(o)) {
		const v = o[k];
		if (v === undefined || v === null || v === "" || (Array.isArray(v) && !v.length)) delete o[k];
	}
	return o;
};

const baseFm = (kind: EntryKind, name: string, source: string, sourceName: string) => ({
	compendium: kind,
	name,
	aliases: [name],
	tags: [kindTag(kind)],
	source,
	source_name: sourceName,
});

/* ---------------- budowanie notatek ---------------- */

export function spellEntry(s: SpellInfo, source: string, sourceName: string): CompendiumEntry {
	const fm = removeEmpty({
		...baseFm("spell", s.name, source, sourceName),
		level: s.level,
		school: s.school,
		casting_time: s.castingTime,
		range: s.range,
		components: s.components,
		duration: s.duration,
		concentration: s.concentration,
		ritual: s.ritual,
		classes: s.classes,
		damage: s.damage,
	});
	const head = `*${s.level === 0 ? "Cantrip" : `Level ${s.level}`}${s.school ? ` · ${s.school}` : ""}${s.ritual ? " · ritual" : ""}*`;
	const table = [
		"| Casting Time | Range | Components | Duration |",
		"|---|---|---|---|",
		`| ${cell(s.castingTime)} | ${cell(s.range)} | ${cell(s.components)} | ${cell(s.duration)}${s.concentration && !/concentration/i.test(s.duration ?? "") ? " (concentration)" : ""} |`,
	].join("\n");
	const parts = [`# ${s.name}`, head, table, s.desc];
	if (s.higherLevel) parts.push(`**At Higher Levels.** ${s.higherLevel}`);
	if (s.classes?.length) parts.push(`*Classes: ${s.classes.join(", ")}*`);
	if (s.lore) parts.push(`## Description\n\n${s.lore}`);
	parts.push(`*Source: ${sourceName}*`);
	return { kind: "spell", name: s.name, source, sourceName, fm, body: parts.filter(Boolean).join("\n\n"), images: uniq(s.images) };
}

export function itemEntry(it: ItemInfo, source: string, sourceName: string): CompendiumEntry {
	const fm = removeEmpty({
		...baseFm("item", it.name, source, sourceName),
		category: it.category,
		rarity: it.rarity,
		attunement: it.attunement || undefined,
		weight: it.weight || undefined,
		cost: it.cost,
		damage: it.damage,
		ac: it.ac,
		properties: it.properties,
		magic: it.magic || undefined,
	});
	const sub = [it.category, it.rarity, it.attunement ? `requires attunement${it.attunementNote ? ` (${it.attunementNote})` : ""}` : undefined]
		.filter(Boolean)
		.join(", ");
	const facts = [
		it.ac ? `**AC:** ${it.ac}` : undefined,
		it.damage ? `**Damage:** ${it.damage}` : undefined,
		it.range ? `**Range:** ${it.range}` : undefined,
		it.properties ? `**Properties:** ${it.properties}` : undefined,
		it.mastery ? `**Mastery:** ${it.mastery}` : undefined,
		it.requirements ? `**Requirements:** ${it.requirements}` : undefined,
		it.weight ? `**Weight:** ${it.weight} lb` : undefined,
		it.cost ? `**Cost:** ${it.cost}` : undefined,
	]
		.filter(Boolean)
		.join(" · ");
	const parts = [`# ${it.name}`, sub ? `*${cap(sub)}*` : "", facts, it.desc, it.lore ? `## Description\n\n${it.lore}` : "", `*Source: ${sourceName}*`];
	return { kind: "item", name: it.name, source, sourceName, fm, body: parts.filter(Boolean).join("\n\n"), images: uniq(it.images) };
}

const ABIL = ["strength", "dexterity", "constitution", "intelligence", "wisdom", "charisma"];
const ABIL_SHORT = ["STR", "DEX", "CON", "INT", "WIS", "CHA"];

export function monsterEntry(m: MonsterInfo, source: string, sourceName: string, statblocks: boolean): CompendiumEntry {
	const xp = m.xp ?? xpForCr(m.cr);
	const initBonus = m.initBonus ?? mod(m.stats[1]);
	const fm = removeEmpty({
		...baseFm("monster", m.name, source, sourceName),
		size: m.size,
		type: m.type,
		alignment: m.alignment,
		ac: m.ac,
		hp: m.hp,
		hit_dice: m.hitDice,
		cr: m.cr,
		xp,
		init_bonus: initBonus,
		speed: m.speed,
		stats: m.stats,
		saves: m.saves && Object.keys(m.saves).length ? m.saves : undefined,
		skills: m.skills && Object.keys(m.skills).length ? m.skills : undefined,
		senses: m.senses,
		languages: m.languages,
	});

	const fmtMap = (r?: Record<string, number>) =>
		r && Object.keys(r).length ? Object.entries(r).map(([k, v]) => `${cap(k.replace(/_/g, " "))} ${signed(v)}`).join(", ") : undefined;
	const section = (title: string, list: NamedText[], intro?: string) =>
		list.length ? `### ${title}\n\n${intro ? `${intro}\n\n` : ""}${list.map((t) => `***${t.name}.*** ${t.desc}`).join("\n\n")}` : "";

	const lines = [
		`*${[m.size, m.type].filter(Boolean).join(" ")}${m.alignment ? `, ${m.alignment}` : ""}*`,
		[
			m.ac !== undefined ? `**AC** ${m.ac}${m.acNote ? ` (${m.acNote})` : ""}` : "",
			m.hp !== undefined ? `**HP** ${m.hp}${m.hitDice ? ` (${m.hitDice})` : ""}` : "",
			m.speed ? `**Speed** ${m.speed}` : "",
			`**Initiative** ${signed(initBonus)}`,
		].filter(Boolean).join(" · "),
		`| ${ABIL_SHORT.join(" | ")} |\n|${" :-: |".repeat(6)}\n| ${m.stats.map((s) => `${s} (${signed(mod(s))})`).join(" | ")} |`,
		[
			fmtMap(m.saves) && `**Saving Throws** ${fmtMap(m.saves)}`,
			fmtMap(m.skills) && `**Skills** ${fmtMap(m.skills)}`,
			m.vulnerabilities && `**Vulnerabilities** ${m.vulnerabilities}`,
			m.resistances && `**Resistances** ${m.resistances}`,
			m.immunities && `**Immunities** ${m.immunities}`,
			m.conditionImmunities && `**Condition Immunities** ${m.conditionImmunities}`,
			m.senses && `**Senses** ${m.senses}`,
			m.languages && `**Languages** ${m.languages}`,
			m.cr && `**Challenge** ${m.cr}${xp ? ` (${xp} XP)` : ""}`,
		].filter(Boolean).join("  \n"),
		section("Traits", m.traits),
		section("Actions", m.actions),
		section("Bonus Actions", m.bonusActions),
		section("Reactions", m.reactions),
		section("Legendary Actions", m.legendary, m.legendaryIntro),
		m.lairActions ? `### Lair Actions\n\n${m.lairActions}` : "",
		m.regionalEffects ? `### Regional Effects\n\n${m.regionalEffects}` : "",
		m.lore ? `## Description\n\n${m.lore}` : "",
		`*Source: ${sourceName}*`,
	];

	let body = [`# ${m.name}`, ...lines].filter(Boolean).join("\n\n");
	if (statblocks) body = `${statblockBlock(m, initBonus)}\n\n${body}`;
	return { kind: "monster", name: m.name, source, sourceName, fm, body, images: uniq(m.images) };
}

/* ---------------- opcje postaci ---------------- */

/** „**Etykieta:** wartość” — pusty tekst, gdy wartości brak. */
const fact = (label: string, v: string | undefined) => (v ? `**${label}:** ${v}` : "");
const facts = (list: string[]) => list.filter(Boolean).join("  \n");
const loreSection = (lore?: string) => (lore ? `## Description\n\n${lore}` : "");

export function backgroundEntry(b: BackgroundInfo, source: string, sourceName: string): CompendiumEntry {
	const fm = removeEmpty({
		...baseFm("background", b.name, source, sourceName),
		skills: b.skills,
		feat: b.feat,
		abilities: b.abilities,
	});
	// Tekst z 5etools ma już listę biegłości — fakty dopisujemy tylko, gdy ich w nim nie ma
	const head = /Skill Proficienc/i.test(b.desc)
		? ""
		: facts([
				fact("Ability Scores", b.abilities),
				fact("Feat", b.feat),
				fact("Skill Proficiencies", b.skills?.join(", ")),
				fact("Tool Proficiencies", b.tools),
				fact("Languages", b.languages),
				fact("Equipment", b.equipment),
			]);
	const parts = [`# ${b.name}`, "*Background*", head, b.desc, loreSection(b.lore), `*Source: ${sourceName}*`];
	return { kind: "background", name: b.name, source, sourceName, fm, body: parts.filter(Boolean).join("\n\n"), images: uniq(b.images) };
}

export function speciesEntry(sp: SpeciesInfo, source: string, sourceName: string): CompendiumEntry {
	const fm = removeEmpty({
		...baseFm("species", sp.name, source, sourceName),
		parent: sp.parent,
		size: sp.size,
		speed: sp.speed,
		creature_type: sp.creatureType,
		darkvision: sp.darkvision,
		abilities: sp.abilities,
	});
	const head = facts([
		fact("Creature Type", sp.creatureType),
		fact("Size", sp.size),
		fact("Speed", sp.speed),
		fact("Ability Scores", sp.abilities),
		sp.darkvision ? `**Darkvision:** ${sp.darkvision} ft.` : "",
		fact("Languages", sp.languages),
	]);
	const sub = sp.parent ? `*Species · subrace of [[${sp.parent}]]*` : "*Species*";
	const parts = [`# ${sp.name}`, sub, head, sp.desc, loreSection(sp.lore), `*Source: ${sourceName}*`];
	return { kind: "species", name: sp.name, source, sourceName, fm, body: parts.filter(Boolean).join("\n\n"), images: uniq(sp.images) };
}

export function featEntry(f: FeatInfo, source: string, sourceName: string): CompendiumEntry {
	const fm = removeEmpty({
		...baseFm("feat", f.name, source, sourceName),
		category: f.category,
		prerequisite: f.prerequisite,
		abilities: f.abilities,
		repeatable: f.repeatable || undefined,
	});
	const sub = `*${[f.category ? `${f.category} feat` : "Feat", f.repeatable ? "repeatable" : ""].filter(Boolean).join(" · ")}*`;
	const head = facts([fact("Prerequisite", f.prerequisite), fact("Ability Score Increase", f.abilities)]);
	const parts = [`# ${f.name}`, sub, head, f.desc, loreSection(f.lore), `*Source: ${sourceName}*`];
	return { kind: "feat", name: f.name, source, sourceName, fm, body: parts.filter(Boolean).join("\n\n"), images: uniq(f.images) };
}

/** Cechy po poziomach: „### Level 3: Nazwa” (podklasy — o poziom nagłówka niżej). */
function levelFeatures(list: LevelFeature[], heading: string): string {
	return [...list]
		.sort((a, b) => a.level - b.level)
		.map((f) => `${heading} Level ${f.level}: ${f.name}${f.desc ? `\n\n${f.desc}` : ""}`)
		.join("\n\n");
}

export function classEntry(c: ClassInfo, source: string, sourceName: string): CompendiumEntry {
	const fm = removeEmpty({
		...baseFm("class", c.name, source, sourceName),
		hit_die: c.hitDie,
		primary_ability: c.primaryAbility,
		saves: c.saves,
		spellcasting_ability: c.spellcastingAbility,
		subclass_title: c.subclassTitle,
		subclasses: c.subclasses.map((s) => s.name),
	});
	const head = facts([
		fact("Hit Die", c.hitDie),
		fact("Primary Ability", c.primaryAbility),
		fact("Saving Throws", c.saves?.join(", ")),
		fact("Armor", c.armor),
		fact("Weapons", c.weapons),
		fact("Tools", c.tools),
		fact("Skills", c.skills),
		fact("Spellcasting Ability", c.spellcastingAbility),
	]);
	const subclass = (s: SubclassInfo) =>
		[`### ${s.name}`, s.sourceName && s.sourceName !== sourceName ? `*Source: ${s.sourceName}*` : "", s.desc ?? "", levelFeatures(s.features, "####")]
			.filter(Boolean)
			.join("\n\n");
	const parts = [
		`# ${c.name}`,
		"*Class*",
		head,
		fact("Starting Equipment", c.equipment),
		c.desc ?? "",
		c.table ? `## ${c.name} Table\n\n${c.table}` : "",
		c.features.length ? `## Class Features\n\n${levelFeatures(c.features, "###")}` : "",
		c.subclasses.length ? `## ${c.subclassTitle ?? "Subclasses"}\n\n${c.subclasses.map(subclass).join("\n\n")}` : "",
		loreSection(c.lore),
		`*Source: ${sourceName}*`,
	];
	return { kind: "class", name: c.name, source, sourceName, fm, body: parts.filter(Boolean).join("\n\n"), images: uniq(c.images) };
}

const uniq = (list?: string[]) => [...new Set((list ?? []).filter((x) => typeof x === "string" && x.trim()))];

/** Adres obrazu: pełny URL, ścieżka względem `base` (URL lub folder w vaulcie). */
export function joinImage(base: string | undefined, path: string): string | undefined {
	if (/^https?:\/\//i.test(path)) return path;
	if (!base) return undefined;
	return `${base.replace(/\/+$/, "")}/${path.replace(/^\/+/, "")}`;
}

/**
 * Blok dla pluginu Fantasy Statblocks. Zapisany jako JSON, który jest poprawnym YAML-em.
 * Format pól według dokumentacji Fantasy Statblocks (warstwa 5e) — do sprawdzenia w praktyce.
 */
function statblockBlock(m: MonsterInfo, initBonus: number): string {
	const kv = (r?: Record<string, number>) => (r && Object.keys(r).length ? Object.entries(r).map(([k, v]) => ({ [k]: v })) : undefined);
	const nt = (l: NamedText[]) => (l.length ? l.map((t) => ({ name: t.name, desc: t.desc })) : undefined);
	const sb = removeEmpty({
		layout: "Basic 5e Layout",
		name: m.name,
		size: m.size,
		type: m.type,
		alignment: m.alignment,
		ac: m.ac,
		hp: m.hp,
		hit_dice: m.hitDice,
		speed: m.speed,
		stats: m.stats,
		saves: kv(m.saves),
		skillsaves: kv(m.skills),
		damage_vulnerabilities: m.vulnerabilities,
		damage_resistances: m.resistances,
		damage_immunities: m.immunities,
		condition_immunities: m.conditionImmunities,
		senses: m.senses,
		languages: m.languages,
		cr: m.cr,
		initiative: initBonus,
		traits: nt(m.traits),
		actions: nt(m.actions),
		bonus_actions: nt(m.bonusActions),
		reactions: nt(m.reactions),
		legendary_actions: nt(m.legendary),
	});
	return "```statblock\n" + JSON.stringify(sb, null, 2) + "\n```";
}

function cell(v: string | undefined) {
	return (v ?? "—").replace(/\|/g, "\\|").replace(/\n/g, " ");
}

export { ABIL };

/* ---------------- obrazy ---------------- */

const IMAGE_EXT = /\.(png|jpe?g|webp|gif|svg|avif|bmp)(?:$|[?#])/i;
const MIME_EXT: Record<string, string> = {
	"image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "image/gif": "gif",
	"image/svg+xml": "svg", "image/avif": "avif", "image/bmp": "bmp",
};

/** Rozszerzenie obrazu z adresu albo z typu MIME; `undefined` = to raczej nie jest obraz. */
export function imageExt(url: string, contentType?: string): string | undefined {
	const fromMime = contentType ? MIME_EXT[contentType.split(";")[0].trim().toLowerCase()] : undefined;
	if (fromMime) return fromMime;
	if (contentType && !contentType.toLowerCase().startsWith("image/") && !contentType.includes("octet-stream")) return undefined;
	const m = url.match(IMAGE_EXT);
	return m ? m[1].toLowerCase().replace("jpeg", "jpg") : undefined;
}

/**
 * Dokleja pobrane obrazy do wpisu: osadzenie pod tytułem notatki, `image` we frontmatterze
 * i pole `image` w bloku statblock (Fantasy Statblocks pokazuje je w karcie potwora).
 */
export function attachImages(e: CompendiumEntry, vaultPaths: string[], width = 300): CompendiumEntry {
	if (!vaultPaths.length) return e;
	// Ścieżka w vaulcie → osadzenie wiki; adres URL (tryb „tylko linki”) → osadzenie Markdown
	const isUrl = (p: string) => /^https?:\/\//i.test(p);
	const ref = (p: string) => (isUrl(p) ? p : `[[${p}]]`);
	const embeds = vaultPaths.map((p) => (isUrl(p) ? `![|${width}](${p.replace(/ /g, "%20")})` : `![[${p}|${width}]]`)).join(" ");
	const lines = e.body.split("\n");
	const h = lines.findIndex((l) => l.startsWith("# "));
	if (h === -1) lines.unshift(embeds, "");
	else lines.splice(h + 1, 0, "", embeds);
	let body = lines.join("\n");
	body = body.replace(/```statblock\n([\s\S]*?)\n```/, (all, json: string) => {
		try {
			const sb = JSON.parse(json) as Record<string, unknown>;
			return "```statblock\n" + JSON.stringify({ image: ref(vaultPaths[0]), ...sb }, null, 2) + "\n```";
		} catch {
			return all;
		}
	});
	return { ...e, body, fm: { ...e.fm, image: ref(vaultPaths[0]) } };
}

/** Czy użytkownik dopisał coś pod „My notes” (albo poza częścią generowaną)? */
export function hasUserContent(text: string): boolean {
	const g = findGenerated(text);
	if (!g) return true; // brak znaczników — to nie nasz format, nie ruszamy
	return text.slice(g.end).replace(MY_NOTES_RE, "").trim().length > 0;
}
