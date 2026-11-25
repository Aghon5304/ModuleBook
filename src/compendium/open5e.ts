import {
	BackgroundInfo,
	ClassInfo,
	CompendiumEntry,
	EntryKind,
	FeatInfo,
	FetchOptions,
	FetchResult,
	Io,
	ItemInfo,
	LevelFeature,
	MaterialType,
	MonsterInfo,
	NamedText,
	Provider,
	SourceInfo,
	SpeciesInfo,
	SpellInfo,
	arr,
	backgroundEntry,
	classEntry,
	crToString,
	featEntry,
	firstDice,
	isObj,
	itemEntry,
	monsterEntry,
	nameOf,
	num,
	speciesEntry,
	spellEntry,
	str,
} from "./common";

/*
 * Open5e API v2 — https://api.open5e.com
 * Otwarte treści (SRD 5.1 i 5.2 od WotC oraz materiały wydawców na licencjach OGL/ORC/CC),
 * podzielone na „dokumenty” (document.key), np. srd-2024, tob-2023, a5e-ag.
 */

const ENDPOINTS: Record<MaterialType, string> = { spell: "spells", item: "items", monster: "creatures" };

const trimBase = (url: string) => url.trim().replace(/\/+$/, "").replace(/\/v2$/, "");

/** Pobiera wszystkie strony listy (DRF: { count, next, results }). */
async function allPages(io: Io, first: string, opts?: FetchOptions, label?: string): Promise<Record<string, unknown>[]> {
	const out: Record<string, unknown>[] = [];
	let url: string | null = first;
	while (url && !opts?.isCancelled()) {
		const page = await io.getJson(url);
		if (!isObj(page)) throw new Error(`Unexpected response from ${url}`);
		for (const r of arr(page.results)) if (isObj(r)) out.push(r);
		if (label && opts) opts.onProgress(`${label}: ${out.length}${num(page.count) ? ` / ${page.count}` : ""}`);
		url = str(page.next) ?? null;
	}
	return out;
}

function docInfo(raw: Record<string, unknown>): { key: string; name: string } {
	const d = isObj(raw.document) ? raw.document : {};
	const key = str(d.key) ?? "open5e";
	return { key, name: str(d.display_name) ?? str(d.name) ?? key };
}

export function open5eSpell(r: Record<string, unknown>): SpellInfo {
	const comps = [r.verbal && "V", r.somatic && "S", r.material && "M"].filter(Boolean).join(", ");
	const material = str(r.material_specified);
	const desc = str(r.desc) ?? "";
	return {
		name: str(r.name) ?? "?",
		level: num(r.level) ?? 0,
		school: nameOf(r.school),
		castingTime: str(r.casting_time),
		range: str(r.range_text) ?? (num(r.range) !== undefined ? `${r.range} ${str(r.range_unit) ?? "feet"}` : undefined),
		components: comps ? `${comps}${material ? ` (${material})` : ""}` : undefined,
		duration: str(r.duration),
		concentration: r.concentration === true,
		ritual: r.ritual === true,
		classes: arr(r.classes).map(nameOf).filter((x): x is string => !!x),
		damage: str(r.damage_roll) ?? firstDice(desc),
		desc,
		higherLevel: str(r.higher_level),
	};
}

export function open5eItem(r: Record<string, unknown>): ItemInfo {
	const weight = num(r.weight);
	const cost = num(r.cost);
	const weapon = isObj(r.weapon) ? r.weapon : undefined;
	return {
		name: str(r.name) ?? "?",
		category: nameOf(r.category),
		rarity: nameOf(r.rarity),
		attunement: r.requires_attunement === true,
		attunementNote: str(r.attunement_detail),
		weight: weight && weight > 0 ? weight : undefined,
		cost: cost && cost > 0 ? `${cost} gp` : undefined,
		damage: weapon ? str(weapon.damage_dice) : undefined,
		magic: r.is_magic_item === true,
		desc: str(r.desc) ?? "",
	};
}

const SPEED_ORDER = ["walk", "burrow", "climb", "fly", "swim"];

/** Ilustracja potwora: pole `illustration` (adres albo obiekt z `file_url`/`url`) lub `img_main` z API v1. */
export function open5eImage(r: Record<string, unknown>, base: string): string | undefined {
	const ill = r.illustration ?? r.img_main;
	const url = typeof ill === "string" ? ill : isObj(ill) ? str(ill.file_url) ?? str(ill.url) ?? str(ill.image) : undefined;
	if (!url) return undefined;
	return /^https?:\/\//i.test(url) ? url : `${base}${url.startsWith("/") ? "" : "/"}${url}`;
}

export function open5eMonster(r: Record<string, unknown>): MonsterInfo {
	const abil = isObj(r.ability_scores) ? r.ability_scores : {};
	const s = (k: string) => num(abil[k]) ?? 10;
	const speedObj = isObj(r.speed_all) ? r.speed_all : isObj(r.speed) ? r.speed : {};
	const unit = str(speedObj.unit) ?? "feet";
	const u = unit.startsWith("f") ? "ft." : unit;
	const speed = SPEED_ORDER.filter((k) => (num(speedObj[k]) ?? 0) > 0)
		.map((k) => (k === "walk" ? `${speedObj[k]} ${u}` : `${k} ${speedObj[k]} ${u}${k === "fly" && speedObj.hover ? " (hover)" : ""}`))
		.join(", ");
	const senses = [
		["darkvision_range", "darkvision"],
		["blindsight_range", "blindsight"],
		["tremorsense_range", "tremorsense"],
		["truesight_range", "truesight"],
	]
		.filter(([k]) => num(r[k]))
		.map(([k, label]) => `${label} ${r[k]} ft.`);
	if (num(r.passive_perception)) senses.push(`passive Perception ${r.passive_perception}`);
	const ri = isObj(r.resistances_and_immunities) ? r.resistances_and_immunities : {};
	const nums = (v: unknown) =>
		isObj(v) ? Object.fromEntries(Object.entries(v).filter(([, x]) => typeof x === "number") as [string, number][]) : undefined;

	const byType: Record<string, NamedText[]> = { ACTION: [], BONUS_ACTION: [], REACTION: [], LEGENDARY_ACTION: [] };
	for (const a of arr(r.actions)) {
		if (!isObj(a)) continue;
		const t = str(a.action_type) ?? "ACTION";
		(byType[t] ?? byType.ACTION).push({ name: str(a.name) ?? "", desc: str(a.desc) ?? "" });
	}
	return {
		name: str(r.name) ?? "?",
		size: nameOf(r.size),
		type: nameOf(r.type),
		alignment: str(r.alignment),
		ac: num(r.armor_class),
		acNote: str(r.armor_detail),
		hp: num(r.hit_points),
		hitDice: str(r.hit_dice),
		speed: speed || undefined,
		stats: [s("strength"), s("dexterity"), s("constitution"), s("intelligence"), s("wisdom"), s("charisma")],
		saves: nums(r.saving_throws),
		skills: nums(r.skill_bonuses),
		immunities: str(ri.damage_immunities_display),
		resistances: str(ri.damage_resistances_display),
		vulnerabilities: str(ri.damage_vulnerabilities_display),
		conditionImmunities: str(ri.condition_immunities_display),
		senses: senses.join(", ") || undefined,
		languages: isObj(r.languages) ? str(r.languages.as_string) : str(r.languages),
		cr: crToString(num(r.challenge_rating) ?? str(r.challenge_rating_text)),
		xp: num(r.experience_points),
		initBonus: num(r.initiative_bonus),
		traits: arr(r.traits).filter(isObj).map((t) => ({ name: str(t.name) ?? "", desc: str(t.desc) ?? "" })),
		actions: byType.ACTION,
		bonusActions: byType.BONUS_ACTION,
		reactions: byType.REACTION,
		legendary: byType.LEGENDARY_ACTION,
	};
}

/* ---------------- opcje postaci ---------------- */

type Row = Record<string, unknown>;

/** Lista cech/korzyści ({ name, desc }) jako akapity „***Nazwa.*** opis” (opis z własnym pogrubieniem zostaje bez zmian). */
function namedParagraphs(list: unknown, skip: (r: Row) => boolean = () => false): string {
	return arr(list)
		.filter(isObj)
		.filter((t) => !skip(t))
		.map((t) => {
			const name = str(t.name);
			const desc = str(t.desc) ?? "";
			return !name || /^\s*\*\*/.test(desc) ? desc : `***${name}.*** ${desc}`;
		})
		.filter(Boolean)
		.join("\n\n");
}

const benefit = (r: Row, type: string) => arr(r.benefits).filter(isObj).find((b) => b.type === type);
const benefitText = (r: Row, type: string) => {
	const b = benefit(r, type);
	return b ? str(b.desc) : undefined;
};
/** "srd_halfling" → "Halfling" (nazwa rasy bazowej z klucza, gdy API podaje tylko klucz). */
const nameFromKey = (k: string) =>
	k.replace(/^[^_]*_/, "").split("-").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");

export function open5eBackground(r: Row): BackgroundInfo {
	const skills = benefitText(r, "skill_proficiency");
	return {
		name: str(r.name) ?? "?",
		abilities: benefitText(r, "ability_score"),
		feat: benefitText(r, "feat"),
		skills: skills ? skills.split(/,\s*|\s+and\s+/).map((s) => s.trim()).filter(Boolean) : undefined,
		tools: benefitText(r, "tool_proficiency"),
		languages: benefitText(r, "language"),
		equipment: benefitText(r, "equipment"),
		desc: [str(r.desc), namedParagraphs(r.benefits, (b) => ["ability_score", "feat", "skill_proficiency", "tool_proficiency", "language", "equipment"].includes(String(b.type)))]
			.filter(Boolean)
			.join("\n\n"),
	};
}

export function open5eSpecies(r: Row): SpeciesInfo {
	const trait = (type: string) => arr(r.traits).filter(isObj).find((t) => t.type === type);
	const of = r.subspecies_of;
	const parent = isObj(of) ? str(of.name) : str(of) ? nameFromKey(of as string) : undefined;
	return {
		name: str(r.name) ?? "?",
		parent,
		size: str(trait("SIZE")?.desc),
		speed: str(trait("SPEED")?.desc),
		desc: [str(r.desc), namedParagraphs(r.traits, (t) => t.type === "SIZE" || t.type === "SPEED")].filter(Boolean).join("\n\n"),
	};
}

export function open5eFeat(r: Row): FeatInfo {
	const benefits = arr(r.benefits).filter(isObj).map((b) => str(b.desc)).filter((x): x is string => !!x);
	const type = str(r.type);
	return {
		name: str(r.name) ?? "?",
		category: type ? type.charAt(0).toUpperCase() + type.slice(1).toLowerCase().replace(/_/g, " ") : undefined,
		prerequisite: str(r.prerequisite),
		repeatable: false,
		desc: [str(r.desc), benefits.map((b) => `- ${b}`).join("\n")].filter(Boolean).join("\n\n"),
	};
}

/** Cechy klasy: jedna cecha może mieć kilka poziomów (np. ASI) — bierzemy najniższy. */
function classFeatures(r: Row): LevelFeature[] {
	return arr(r.features)
		.filter(isObj)
		.filter((f) => f.feature_type === "CLASS_LEVEL_FEATURE")
		.map((f) => ({
			level: Math.min(...arr(f.gained_at).filter(isObj).map((g) => num(g.level) ?? 1), 20),
			name: str(f.name) ?? "?",
			desc: str(f.desc) ?? "",
		}));
}

/** Tabela klasy z kolumn `data_for_class_table` (premia z biegłości, sloty, liczniki). */
function open5eClassTable(r: Row): string | undefined {
	const feats = arr(r.features).filter(isObj);
	const byLevel = new Map<number, string[]>();
	for (const f of feats.filter((x) => x.feature_type === "CLASS_LEVEL_FEATURE"))
		for (const g of arr(f.gained_at).filter(isObj)) {
			const l = num(g.level) ?? 1;
			byLevel.set(l, [...(byLevel.get(l) ?? []), str(f.name) ?? "?"]);
		}
	const cols = feats
		.filter((f) => arr(f.data_for_class_table).length && f.feature_type !== "PROFICIENCY_BONUS")
		.map((f) => {
			const cells = new Map(arr(f.data_for_class_table).filter(isObj).map((d) => [num(d.level) ?? 0, str(d.column_value) ?? String(d.column_value ?? "—")]));
			return { label: str(f.name) ?? "", cells };
		});
	if (!byLevel.size && !cols.length) return undefined;
	const head = ["Level", "Proficiency Bonus", "Features", ...cols.map((c) => c.label)];
	const lines = [`| ${head.join(" | ")} |`, `|${" --- |".repeat(head.length)}`];
	for (let l = 1; l <= 20; l++) {
		const cells = [String(l), `+${Math.ceil(l / 4) + 1}`, (byLevel.get(l) ?? []).join(", ") || "—", ...cols.map((c) => c.cells.get(l) ?? "—")];
		lines.push(`| ${cells.map((x) => x.replace(/\|/g, "\\|")).join(" | ")} |`);
	}
	return lines.join("\n");
}

/** `subclasses` — podklasy tej klasy (wpisy klas z `subclass_of`). */
export function open5eClass(r: Row, subclasses: Row[] = []): ClassInfo {
	const hp = isObj(r.hit_points) ? r.hit_points : {};
	const hd = str(r.hit_dice) ?? str(hp.hit_dice);
	const feature = (type: string) => arr(r.features).filter(isObj).find((f) => f.feature_type === type);
	return {
		name: str(r.name) ?? "?",
		hitDie: hd ? hd.toLowerCase() : undefined,
		primaryAbility: arr(r.primary_abilities).map(nameOf).filter(Boolean).join(", ") || undefined,
		saves: arr(r.saving_throws).map(nameOf).filter((x): x is string => !!x),
		equipment: str(feature("STARTING_EQUIPMENT")?.desc),
		desc: [str(r.desc), str(feature("PROFICIENCIES")?.desc)].filter(Boolean).join("\n\n") || undefined,
		table: open5eClassTable(r),
		features: classFeatures(r),
		subclasses: subclasses
			.map((s) => ({ name: str(s.name) ?? "?", sourceName: docInfo(s).name, desc: str(s.desc), features: classFeatures(s) }))
			.sort((a, b) => a.name.localeCompare(b.name)),
	};
}

/* ---------------- wyszukiwanie pojedynczych wpisów ---------------- */

export const OPEN5E_ENDPOINTS: Record<EntryKind, string> = {
	spell: "spells", item: "items", monster: "creatures", background: "backgrounds", species: "species", feat: "feats", class: "classes",
};

export interface Open5eHit {
	kind: EntryKind;
	name: string;
	source: string;
	sourceName: string;
	detail: string;
	raw: Row;
}

/** Klasy (z podklasami) — API nie filtruje ich po nazwie, więc pobieramy całą listę raz na sesję. */
const classCache = new Map<string, Row[]>();

async function allClasses(io: Io, base: string): Promise<Row[]> {
	if (!classCache.has(base)) classCache.set(base, await allPages(io, `${base}/v2/classes/?format=json&limit=200`));
	return classCache.get(base)!;
}

function hitDetail(kind: EntryKind, r: Row): string {
	if (kind === "spell") return [num(r.level) === 0 ? "Cantrip" : `Level ${r.level}`, nameOf(r.school)].filter(Boolean).join(" · ");
	if (kind === "monster") return [r.challenge_rating_text ? `CR ${r.challenge_rating_text}` : "", nameOf(r.type) ?? ""].filter(Boolean).join(" · ");
	if (kind === "item") return [nameOf(r.category), nameOf(r.rarity)].filter(Boolean).join(" · ");
	if (kind === "species") return r.is_subspecies ? "subspecies" : "";
	if (kind === "feat") return [str(r.type), str(r.prerequisite)].filter(Boolean).join(" · ");
	if (kind === "class") return str(r.hit_dice) ?? "";
	return "";
}

/** Szuka wpisów po fragmencie nazwy (zapytanie tylko po akcji użytkownika). */
export async function open5eSearch(io: Io, url: string, kind: EntryKind, query: string): Promise<Open5eHit[]> {
	const base = trimBase(url);
	const q = query.trim();
	let rows: Row[];
	if (kind === "class") {
		const all = await allClasses(io, base);
		rows = all.filter((c) => !c.subclass_of && (str(c.name) ?? "").toLowerCase().includes(q.toLowerCase()));
	} else {
		const page = await io.getJson(`${base}/v2/${OPEN5E_ENDPOINTS[kind]}/?format=json&limit=100${q ? `&name__icontains=${encodeURIComponent(q)}` : ""}`);
		rows = arr(isObj(page) ? page.results : undefined).filter(isObj);
	}
	return rows
		.map((r) => {
			const d = docInfo(r);
			return { kind, name: str(r.name) ?? "?", source: d.key, sourceName: d.name, detail: hitDetail(kind, r), raw: r };
		})
		.sort((a, b) => a.name.localeCompare(b.name) || a.sourceName.localeCompare(b.sourceName));
}

/** Notatka z wyniku wyszukiwania. Podklasy: z tego samego dokumentu albo (`allSubclasses`) z każdego. */
export async function open5eEntry(
	io: Io,
	url: string,
	hit: Open5eHit,
	opts: { images: boolean; statblocks: boolean; allSubclasses: boolean }
): Promise<CompendiumEntry> {
	const base = trimBase(url);
	const r = hit.raw;
	const { key, name } = docInfo(r);
	const img = opts.images ? open5eImage(r, base) : undefined;
	const images = img ? [img] : [];
	switch (hit.kind) {
		case "spell":
			return spellEntry({ ...open5eSpell(r), images }, key, name);
		case "item":
			return itemEntry({ ...open5eItem(r), images }, key, name);
		case "monster":
			return monsterEntry({ ...open5eMonster(r), images }, key, name, opts.statblocks);
		case "background":
			return backgroundEntry(open5eBackground(r), key, name);
		case "species":
			return speciesEntry(open5eSpecies(r), key, name);
		case "feat":
			return featEntry(open5eFeat(r), key, name);
		case "class": {
			const subs = (await allClasses(io, base)).filter((c) => {
				const of = c.subclass_of;
				const parent = isObj(of) ? str(of.key) : str(of);
				return parent === str(r.key) && (opts.allSubclasses || docInfo(c).key === key);
			});
			return classEntry(open5eClass(r, subs), key, name);
		}
	}
}

export function createOpen5e(io: Io): Provider {
	return {
		id: "open5e",
		label: "Open5e (API)",
		defaultUrl: "https://api.open5e.com",
		urlHint: "Open5e API address. The default works out of the box.",
		multiline: false,
		materials: ["spell", "item", "monster"],
		licenseNote: "Open content: SRD 5.1/5.2 by Wizards of the Coast and content from other publishers under OGL, ORC or Creative Commons licenses. Each source shows its license next to its name.",

		async listSources(url) {
			const docs = await allPages(io, `${trimBase(url)}/v2/documents/?format=json&limit=100`);
			return docs
				.map((d): SourceInfo => {
					const licenses = arr(d.licenses).map(nameOf).filter(Boolean).join(", ");
					return {
						key: str(d.key) ?? "?",
						name: str(d.display_name) ?? str(d.name) ?? "?",
						detail: [nameOf(d.publisher), nameOf(d.gamesystem), licenses].filter(Boolean).join(" · "),
					};
				})
				.sort((a, b) => a.name.localeCompare(b.name));
		},

		async fetch(url, opts): Promise<FetchResult> {
			const base = trimBase(url);
			const entries = [];
			const warnings: string[] = [];
			for (const kind of opts.kinds) {
				for (const doc of opts.sources) {
					if (opts.isCancelled()) break;
					const label = `${kind === "spell" ? "Spells" : kind === "item" ? "Items" : "Monsters"} (${doc})`;
					let rows: Record<string, unknown>[];
					try {
						rows = await allPages(io, `${base}/v2/${ENDPOINTS[kind]}/?document__key=${encodeURIComponent(doc)}&format=json&limit=100`, opts, label);
					} catch (e) {
						warnings.push(`${label}: ${(e as Error).message}`);
						continue;
					}
					for (const r of rows) {
						const d = docInfo(r);
						const img = opts.images ? open5eImage(r, base) : undefined;
						const images = img ? [img] : [];
						if (kind === "spell") entries.push(spellEntry({ ...open5eSpell(r), images }, d.key, d.name));
						else if (kind === "item") entries.push(itemEntry({ ...open5eItem(r), images }, d.key, d.name));
						else entries.push(monsterEntry({ ...open5eMonster(r), images }, d.key, d.name, opts.statblocks));
					}
				}
			}
			return { entries, warnings };
		},
	};
}
