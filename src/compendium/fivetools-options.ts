import {
	BackgroundInfo,
	ClassInfo,
	CompendiumEntry,
	FeatInfo,
	LevelFeature,
	OptionType,
	SpeciesInfo,
	SubclassInfo,
	arr,
	backgroundEntry,
	classEntry,
	featEntry,
	isObj,
	num,
	speciesEntry,
	str,
} from "./common";
import { collectImages, convertTags, renderEntries } from "./fivetools";

/*
 * Opcje postaci z 5etools: pochodzenia (backgrounds.json), rasy i podrasy (races.json),
 * atuty (feats.json) i klasy z podklasami (class/class-*.json).
 * Ten moduł NIE importuje „obsidian”.
 */

type Obj = Record<string, unknown>;

const ABIL: Record<string, string> = {
	str: "Strength", dex: "Dexterity", con: "Constitution", int: "Intelligence", wis: "Wisdom", cha: "Charisma",
};
const SIZES: Record<string, string> = { T: "Tiny", S: "Small", M: "Medium", L: "Large", H: "Huge", G: "Gargantuan", V: "Varies" };
const FEAT_CATEGORIES: Record<string, string> = {
	O: "Origin", G: "General", FS: "Fighting Style", "FS:P": "Fighting Style (Paladin)", "FS:R": "Fighting Style (Ranger)", EB: "Epic Boon", D: "Dragonmark",
};

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** "animal handling" → "Animal Handling", "magic initiate; cleric" → "Magic Initiate; Cleric" */
const title = (s: string) => s.replace(/(^|[\s;(/-])([a-z])/g, (_m, p: string, c: string) => p + c.toUpperCase());
/** "holy symbol|phb" → "holy symbol" */
const plain = (s: string) => s.split("|")[0].trim();
/** Biegłość „dowolna”: anyStandard: 2 → "any 2 standard languages", anyArtisansTool: 1 → "any one artisan's tool". */
function anyOf(key: string, n: number): string {
	const NOUNS: Record<string, string> = { standard: "standard language", exotic: "exotic language", "artisans tool": "artisan's tool" };
	const rest = key.replace(/^any/, "").replace(/([a-z])([A-Z])/g, "$1 $2").trim().toLowerCase();
	const noun = NOUNS[rest] ?? rest;
	return `any ${n === 1 ? "one" : n}${noun ? ` ${noun}${n > 1 ? "s" : ""}` : ""}`;
}
const ability = (k: string) => ABIL[k.toLowerCase()] ?? cap(k);

/* ---------------- wspólne pola ---------------- */

/** Premie do cech: [{dex:2, wis:1}] / choose { from, count, amount } / choose { weighted } (zasady 2024). */
export function abilityText(v: unknown): string | undefined {
	const alts = arr(v)
		.filter(isObj)
		.map((a) => {
			const parts: string[] = [];
			for (const [k, x] of Object.entries(a)) {
				if (k === "choose" && isObj(x)) {
					if (isObj(x.weighted)) {
						parts.push(arr(x.weighted.from).map((s) => ability(String(s))).join(", "));
						continue;
					}
					const from = arr(x.from).map((s) => ability(String(s)));
					const count = num(x.count) ?? 1;
					const amount = num(x.amount) ?? 1;
					const any = from.length >= 6;
					parts.push(`${any ? `${count === 1 ? "one" : count} ability score${count === 1 ? "" : "s"} of your choice` : `choose ${count} of ${from.join(", ")}`} +${amount}`);
				} else if (typeof x === "number") parts.push(`${ability(k)} ${x >= 0 ? "+" : ""}${x}`);
			}
			return parts.join("; ");
		})
		.filter(Boolean);
	return alts.join(" or ") || undefined;
}

/** Biegłości (narzędzia, języki, umiejętności): [{ "dwarvish": true, "anyStandard": 1, choose: {...} }]. */
export function proficiencyText(v: unknown): string | undefined {
	const alts = arr(v)
		.filter(isObj)
		.map((p) => {
			const parts: string[] = [];
			for (const [k, x] of Object.entries(p)) {
				if (k === "choose" && isObj(x)) parts.push(`choose ${num(x.count) ?? 1} of ${arr(x.from).map((s) => title(plain(String(s)))).join(", ")}`);
				else if (x === true) parts.push(title(plain(k)));
				else if (typeof x === "number") parts.push(anyOf(k, x));
			}
			return parts.join(", ");
		})
		.filter(Boolean);
	return alts.join(" or ") || undefined;
}

/** Stałe umiejętności (do frontmattera): [{ insight: true, religion: true }] → ["Insight", "Religion"]. */
function fixedSkills(v: unknown): string[] | undefined {
	const first = arr(v).find(isObj);
	if (!first) return undefined;
	const list = Object.entries(first).filter(([, x]) => x === true).map(([k]) => title(k));
	return list.length ? list : undefined;
}

/* ---------------- pochodzenia ---------------- */

export function fivetoolsBackground(r: Obj): BackgroundInfo {
	const feats = arr(r.feats)
		.filter(isObj)
		.flatMap((f) => Object.keys(f))
		.map((k) => title(plain(k)));
	return {
		name: str(r.name) ?? "?",
		abilities: abilityText(r.ability),
		feat: feats.join(", ") || undefined,
		skills: fixedSkills(r.skillProficiencies),
		tools: proficiencyText(r.toolProficiencies),
		languages: proficiencyText(r.languageProficiencies),
		desc: renderEntries(r.entries),
	};
}

/* ---------------- rasy ---------------- */

function speedText(v: unknown): string | undefined {
	if (typeof v === "number") return `${v} ft.`;
	if (!isObj(v)) return undefined;
	return ["walk", "burrow", "climb", "fly", "swim"]
		.filter((k) => v[k] !== undefined)
		.map((k) => {
			const s = v[k];
			const n = s === true ? "equal to your walking speed" : isObj(s) ? `${s.number} ft.` : `${s} ft.`;
			return k === "walk" ? n : `${k} ${n}`;
		})
		.join(", ") || undefined;
}

/**
 * Podrasa (subrace) jako osobny wpis: „Elf (High)”. Treść = cechy rasy + cechy podrasy;
 * wpis podrasy z `data.overwrite` zastępuje cechę rasy o tej nazwie (jak w 5etools).
 */
export function mergeSubrace(race: Obj, sub: Obj): Obj {
	const entries = [...arr(race.entries)];
	for (const e of arr(sub.entries)) {
		const over = isObj(e) && isObj(e.data) ? str(e.data.overwrite) : undefined;
		const i = over ? entries.findIndex((x) => isObj(x) && str(x.name) === over) : -1;
		if (i >= 0) entries[i] = e;
		else entries.push(e);
	}
	const ra = arr(race.ability);
	const sa = arr(sub.ability);
	const overwrite = isObj(sub.overwrite) ? sub.overwrite : {};
	const abilityMerged =
		overwrite.ability || !ra.length ? sa : !sa.length ? ra : ra.length === 1 && sa.length === 1 && isObj(ra[0]) && isObj(sa[0]) ? [{ ...ra[0], ...sa[0] }] : sa;
	const pick = (k: string) => (sub[k] !== undefined ? sub[k] : race[k]);
	return {
		...race,
		name: `${str(race.name)} (${str(sub.name)})`,
		source: str(sub.source) ?? str(race.source),
		entries,
		ability: abilityMerged,
		speed: pick("speed"),
		size: pick("size"),
		darkvision: pick("darkvision"),
		languageProficiencies: pick("languageProficiencies"),
		_parent: str(race.name),
		_alias: `${str(sub.name)} ${str(race.name)}`,
	};
}

export function fivetoolsSpecies(r: Obj): SpeciesInfo {
	return {
		name: str(r.name) ?? "?",
		parent: str(r._parent),
		size: arr(r.size).map((s) => SIZES[String(s)] ?? String(s)).join(" or ") || undefined,
		speed: speedText(r.speed),
		creatureType: arr(r.creatureTypes).map((t) => cap(String(t))).join(", ") || undefined,
		abilities: abilityText(r.ability),
		darkvision: num(r.darkvision),
		languages: proficiencyText(r.languageProficiencies),
		desc: renderEntries(r.entries),
	};
}

/* ---------------- atuty ---------------- */

/** Wymagania atutu: tablica alternatyw (lub), w każdej warunki łącznie (i). */
export function prerequisiteText(v: unknown): string | undefined {
	const alts = arr(v)
		.filter(isObj)
		.map((p) => {
			const parts: string[] = [];
			if (num(p.level) !== undefined) parts.push(`Level ${p.level}`);
			else if (isObj(p.level)) {
				const cls = isObj(p.level.class) ? str(p.level.class.name) : undefined;
				parts.push(cls ? `${cls} level ${p.level.level}` : `Level ${p.level.level}`);
			}
			for (const a of arr(p.ability).filter(isObj)) parts.push(Object.entries(a).map(([k, x]) => `${ability(k)} ${x}+`).join(" or "));
			const races = arr(p.race).filter(isObj).map((x) => str(x.displayEntry) ?? `${title(str(x.name) ?? "")}${str(x.subrace) ? ` (${title(x.subrace as string)})` : ""}`);
			if (races.length) parts.push(races.join(" or "));
			if (p.spellcasting || p.spellcasting2020 || p.spellcastingFeature || p.spellcastingPrepared) parts.push("Spellcasting or Pact Magic feature");
			for (const x of arr(p.proficiency).filter(isObj)) parts.push(Object.entries(x).map(([k, y]) => `Proficiency with ${y} ${k}${k === "weapon" ? "s" : ""}`).join(", "));
			const feats = arr(p.feat).map((f) => title(plain(String(f))));
			if (feats.length) parts.push(`${feats.join(" or ")} feat`);
			const features = arr(p.feature).map(String);
			if (features.length) parts.push(`${features.join(" or ")} feature`);
			const bgs = arr(p.background).filter(isObj).map((b) => title(str(b.name) ?? ""));
			if (bgs.length) parts.push(`${bgs.join(" or ")} background`);
			const camp = arr(p.campaign).map(String);
			if (camp.length) parts.push(`${camp.join(" or ")} campaign`);
			if (p.psionics) parts.push("Psionics");
			if (str(p.other)) parts.push(convertTags(p.other as string));
			if (isObj(p.otherSummary) && str(p.otherSummary.entry)) parts.push(convertTags(p.otherSummary.entry as string));
			return parts.join(", ");
		})
		.filter(Boolean);
	return alts.join("; or ") || undefined;
}

export function fivetoolsFeat(r: Obj): FeatInfo {
	const cat = str(r.category);
	return {
		name: str(r.name) ?? "?",
		category: cat ? FEAT_CATEGORIES[cat] ?? cat : undefined,
		prerequisite: prerequisiteText(r.prerequisite),
		abilities: abilityText(r.ability),
		repeatable: r.repeatable === true,
		desc: renderEntries(r.entries),
	};
}

/* ---------------- klasy ---------------- */

/** Szukanie cech klasy/podklasy po kluczu UID (wartości już z domyślnymi źródłami). */
export interface ClassLookup {
	classFeature(name: string, className: string, classSource: string, level: number, source: string): Obj | undefined;
	subclassFeature(name: string, className: string, classSource: string, scShort: string, scSource: string, level: number, source: string): Obj | undefined;
	/** Podklasy danej klasy (już przefiltrowane, np. tylko z wybranych książek). */
	subclasses(className: string, classSource: string): Obj[];
	sourceName(source: string): string;
}

export const classFeatureKey = (name: string, className: string, classSource: string, level: number, source: string) =>
	`${name}|${className}|${classSource}|${level}|${source}`.toLowerCase();
export const subclassFeatureKey = (name: string, className: string, classSource: string, scShort: string, scSource: string, level: number, source: string) =>
	`${name}|${className}|${classSource}|${scShort}|${scSource}|${level}|${source}`.toLowerCase();

/** "Rage|Barbarian||1" → części z domyślnymi źródłami (puste źródło klasy = PHB, źródło cechy = źródło klasy). */
function parseClassUid(uid: string) {
	const [name, className, cs, lvl, src] = uid.split("|").map((x) => x?.trim() ?? "");
	const classSource = cs || "PHB";
	return { name, className, classSource, level: num(lvl) ?? 1, source: src || classSource };
}
/** "Frenzy|Barbarian||Berserker||3" */
function parseSubclassUid(uid: string) {
	const [name, className, cs, scShort, scs, lvl, src] = uid.split("|").map((x) => x?.trim() ?? "");
	const classSource = cs || "PHB";
	const scSource = scs || "PHB";
	return { name, className, classSource, scShort, scSource, level: num(lvl) ?? 1, source: src || scSource };
}

/** Zamienia odnośniki do cech (refClassFeature / refSubclassFeature / refOptionalfeature) na ich treść. */
function expandRefs(entries: unknown, look: ClassLookup, depth = 0): unknown[] {
	return arr(entries).map((e) => {
		if (!isObj(e)) return e;
		if (depth < 4 && e.type === "refClassFeature" && str(e.classFeature)) {
			const u = parseClassUid(e.classFeature as string);
			const f = look.classFeature(u.name, u.className, u.classSource, u.level, u.source);
			return f ? { type: "entries", name: str(f.name), entries: expandRefs(f.entries, look, depth + 1) } : u.name;
		}
		if (depth < 4 && e.type === "refSubclassFeature" && str(e.subclassFeature)) {
			const u = parseSubclassUid(e.subclassFeature as string);
			const f = look.subclassFeature(u.name, u.className, u.classSource, u.scShort, u.scSource, u.level, u.source);
			return f ? { type: "entries", name: str(f.name), entries: expandRefs(f.entries, look, depth + 1) } : u.name;
		}
		if (e.type === "refOptionalfeature" && str(e.optionalfeature)) return `{@optfeature ${e.optionalfeature}}`;
		if (Array.isArray(e.entries)) return { ...e, entries: expandRefs(e.entries, look, depth) };
		if (Array.isArray(e.items)) return { ...e, items: expandRefs(e.items, look, depth) };
		return e;
	});
}

/** Komórka tabeli klasy: liczba, tekst, premia ({type: bonus}), kości ({type: dice}). */
function tableCell(c: unknown, spellSlots: boolean): string {
	if (typeof c === "number") return spellSlots && c === 0 ? "—" : String(c);
	if (typeof c === "string") return convertTags(c).replace(/\|/g, "\\|") || "—";
	if (!isObj(c)) return "—";
	if (c.type === "bonus") return `+${c.value}`;
	if (c.type === "bonusSpeed") return `+${c.value} ft.`;
	if (c.type === "dice") return arr(c.toRoll).filter(isObj).map((d) => `${d.number ?? 1}d${d.faces}`).join(" + ") || "—";
	return str(c.value) ?? (num(c.value) !== undefined ? String(c.value) : "—");
}

/** Tabela klasy: poziom, premia z biegłości, cechy i kolumny z `classTableGroups` (bez kolumn podklas). */
function classTable(r: Obj, features: LevelFeature[]): string | undefined {
	const cols: { label: string; cells: string[] }[] = [];
	for (const g of arr(r.classTableGroups).filter(isObj)) {
		if (g.subclasses) continue;
		const spellRows = Array.isArray(g.rowsSpellProgression);
		const rows = arr(spellRows ? g.rowsSpellProgression : g.rows);
		arr(g.colLabels).forEach((label, i) => {
			cols.push({ label: convertTags(String(label)).replace(/\|/g, "\\|"), cells: rows.map((row) => tableCell(arr(row)[i], spellRows)) });
		});
	}
	if (!features.length && !cols.length) return undefined;
	const head = ["Level", "Proficiency Bonus", "Features", ...cols.map((c) => c.label)];
	const lines = [`| ${head.join(" | ")} |`, `|${" --- |".repeat(head.length)}`];
	for (let lvl = 1; lvl <= 20; lvl++) {
		const names = features.filter((f) => f.level === lvl).map((f) => f.name).join(", ") || "—";
		const cells = [String(lvl), `+${Math.ceil(lvl / 4) + 1}`, names, ...cols.map((c) => c.cells[lvl - 1] ?? "—")];
		lines.push(`| ${cells.join(" | ")} |`);
	}
	return lines.join("\n");
}

/** Lista biegłości startowych klasy: napisy z tagami albo obiekty { proficiency, full }. */
function profList(v: unknown): string | undefined {
	const list = arr(v).map((x) => (typeof x === "string" ? convertTags(x) : isObj(x) ? convertTags(str(x.full) ?? str(x.proficiency) ?? "") : "")).filter(Boolean);
	return list.length ? cap(list.join(", ")) : undefined;
}

function classSkills(v: unknown): string | undefined {
	return arr(v)
		.filter(isObj)
		.map((s) => {
			if (isObj(s.choose)) return `Choose ${num(s.choose.count) ?? 1}: ${arr(s.choose.from).map((x) => title(String(x))).join(", ")}`;
			if (num(s.any) !== undefined) return `Any ${s.any}`;
			return Object.keys(s).filter((k) => s[k] === true).map(title).join(", ");
		})
		.filter(Boolean)
		.join(" or ") || undefined;
}

function startingEquipment(v: unknown): string | undefined {
	if (!isObj(v)) return undefined;
	if (Array.isArray(v.entries)) return renderEntries(v.entries).replace(/\n\n/g, " ") || undefined;
	const lines = arr(v.default).map((x) => convertTags(String(x)));
	return lines.length ? lines.join("; ") : undefined;
}

/** Cechy z listy UID-ów w kolejności klasy. */
function features(refs: unknown, resolve: (uid: string) => Obj | undefined, look: ClassLookup): LevelFeature[] {
	const out: LevelFeature[] = [];
	for (const ref of arr(refs)) {
		const uid = typeof ref === "string" ? ref : isObj(ref) ? str(ref.classFeature) ?? str(ref.subclassFeature) : undefined;
		if (!uid) continue;
		const f = resolve(uid);
		if (!f) continue;
		out.push({ level: num(f.level) ?? 1, name: convertTags(str(f.name) ?? "?"), desc: renderEntries(expandRefs(f.entries, look)) });
	}
	return out;
}

export function fivetoolsClass(r: Obj, look: ClassLookup): ClassInfo {
	const name = str(r.name) ?? "?";
	const source = str(r.source) ?? "PHB";
	const sp = isObj(r.startingProficiencies) ? r.startingProficiencies : {};
	const classFeatures = features(
		r.classFeatures,
		(uid) => {
			const u = parseClassUid(uid);
			return look.classFeature(u.name, u.className, u.classSource, u.level, u.source);
		},
		look
	);
	const subclasses: SubclassInfo[] = look
		.subclasses(name, source)
		.map((sc) => ({
			name: str(sc.name) ?? "?",
			sourceName: look.sourceName(str(sc.source) ?? ""),
			features: features(
				sc.subclassFeatures,
				(uid) => {
					const u = parseSubclassUid(uid);
					return look.subclassFeature(u.name, u.className, u.classSource, u.scShort, u.scSource, u.level, u.source);
				},
				look
			),
		}))
		.sort((a, b) => a.name.localeCompare(b.name));
	const primary = arr(r.primaryAbility)
		.filter(isObj)
		.map((a) => Object.keys(a).filter((k) => a[k] === true).map(ability).join(" and "))
		.filter(Boolean)
		.join(" or ");
	const hd = isObj(r.hd) ? num(r.hd.faces) : undefined;
	return {
		name,
		hitDie: hd ? `d${hd}` : undefined,
		primaryAbility: primary || undefined,
		saves: arr(r.proficiency).map((a) => ability(String(a))),
		armor: profList(sp.armor),
		weapons: profList(sp.weapons),
		tools: profList(sp.tools) ?? proficiencyText(sp.toolProficiencies),
		skills: classSkills(sp.skills),
		equipment: startingEquipment(r.startingEquipment),
		spellcastingAbility: str(r.spellcastingAbility) ? ability(r.spellcastingAbility as string) : undefined,
		subclassTitle: str(r.subclassTitle),
		table: classTable(r, classFeatures),
		features: classFeatures,
		subclasses,
	};
}

/* ---------------- wspólna konwersja ---------------- */

export interface OptionContext {
	imageBase?: string;
	fluffImages: boolean;
	lore?: string;
	images?: string[];
	classes?: ClassLookup;
}

/** Konwertuje opcję postaci 5etools (po rozwiązaniu `_copy`) na notatkę. */
export function convertOption(kind: OptionType, o: Obj, source: string, sourceName: string, ctx: OptionContext): CompendiumEntry {
	const { value: entry, images } = collectImages(ctx.imageBase, () => {
		if (kind === "background") return backgroundEntry({ ...fivetoolsBackground(o), lore: ctx.lore }, source, sourceName);
		if (kind === "species") return speciesEntry({ ...fivetoolsSpecies(o), lore: ctx.lore }, source, sourceName);
		if (kind === "feat") return featEntry({ ...fivetoolsFeat(o), lore: ctx.lore }, source, sourceName);
		if (!ctx.classes) throw new Error("class features are missing");
		return classEntry({ ...fivetoolsClass(o, ctx.classes), lore: ctx.lore }, source, sourceName);
	});
	const all = ctx.fluffImages ? [...(ctx.images ?? []), ...images] : [];
	const alias = str(o._alias);
	const fm = alias ? { ...entry.fm, aliases: [...arr(entry.fm.aliases), alias] } : entry.fm;
	return { ...entry, fm, images: [...new Set(all)] };
}

/** Krótki opis wpisu na liście wyników (bez konwersji całości). */
export function optionDetail(kind: OptionType, o: Obj): string {
	if (kind === "species") return [str(o._parent) ? `subrace of ${o._parent}` : "", arr(o.size).map((s) => SIZES[String(s)] ?? s).join("/")].filter(Boolean).join(" · ");
	if (kind === "feat") {
		const c = str(o.category);
		return [c ? FEAT_CATEGORIES[c] ?? c : "", prerequisiteText(o.prerequisite) ?? ""].filter(Boolean).join(" · ");
	}
	if (kind === "class") return isObj(o.hd) ? `d${o.hd.faces}` : "";
	return fixedSkills(o.skillProficiencies)?.join(", ") ?? "";
}
