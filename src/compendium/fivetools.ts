import {
	CompendiumEntry,
	EntryKind,
	FetchResult,
	Io,
	ItemInfo,
	MaterialType,
	MonsterInfo,
	NamedText,
	Provider,
	SourceInfo,
	SpellInfo,
	arr,
	crToString,
	isObj,
	itemEntry,
	joinImage,
	mod,
	monsterEntry,
	num,
	signed,
	spellEntry,
	str,
} from "./common";
import { dndImage, dndItem, dndMonster, dndSpell } from "./dnd5eapi";
import { monsterProficiency, resolveCopy } from "./fivetools-copy";
import { open5eImage, open5eItem, open5eMonster, open5eSpell } from "./open5e";

/*
 * Konwersja danych 5etools do notatek kompendium + dostawca „Pliki JSON”.
 * Format każdego wpisu rozpoznawany automatycznie:
 *  - 5etools: pliki danych ({ "spell": [...] }, { "item": [...] }, { "monster": [...] }), homebrew,
 *    pliki „fluff” (opisy i obrazy: monsterFluff, itemFluff, spellFluff) i pliki index.json,
 *  - eksporty Open5e (obiekty z polem `document`) i D&D 5e API (obiekty z `index` i `url`),
 *  - pojedynczy obiekt, tablica obiektów albo cały folder w vaulcie.
 * Każdy rozpoznany czar, przedmiot i potwór staje się osobną notatką.
 * Plugin niczego z 5etools sam nie pobiera — dane zawierają treści z płatnych podręczników,
 * więc importuj tylko książki, które posiadasz. Pełne dane obsługuje Biblioteka 5etools (fivetools-library.ts).
 * Teksty w notatkach zostają w języku źródła (angielskim) — także etykiety ze znaczników {@…}.
 */

type Obj = Record<string, unknown>;

const ARRAY_KINDS: Record<string, MaterialType> = {
	spell: "spell", spells: "spell",
	item: "item", baseitem: "item", items: "item", equipment: "item", "magic-items": "item", magicitems: "item", magicvariant: "item",
	monster: "monster", monsters: "monster", creatures: "monster",
};
const FLUFF_KEYS: Record<string, MaterialType> = { spellFluff: "spell", itemFluff: "item", monsterFluff: "monster" };

/** Obrazy znalezione w treści (wpisy typu "image") podczas jednej konwersji. */
let imageSink: { images: string[]; base?: string } | null = null;

/** Zbiera obrazy z wpisów typu "image" renderowanych w `fn` (konwertery z innych plików, np. fivetools-options.ts). */
export function collectImages<T>(base: string | undefined, fn: () => T): { value: T; images: string[] } {
	const prev = imageSink;
	const sink = { images: [] as string[], base };
	imageSink = sink;
	try {
		return { value: fn(), images: sink.images };
	} finally {
		imageSink = prev;
	}
}

/** Ścieżka obrazu względem bazy: dla adresu URL kodujemy spacje i znaki specjalne, dla folderu w vaulcie — nie. */
function imagePath(base: string | undefined, path: string): string | undefined {
	return joinImage(base, base && /^https?:\/\//i.test(base) ? path.split("/").map(encodeURIComponent).join("/") : path);
}

function hrefToUrl(href: unknown, base?: string): string | undefined {
	if (!isObj(href)) return undefined;
	if (href.type === "external") return str(href.url);
	if (href.type === "internal" && str(href.path)) return imagePath(base, href.path as string);
	return str(href.url);
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const uniq = <T>(l: T[]) => [...new Set(l)];

/* ---------------- konwersja tekstu ---------------- */

// Odnośniki do rodzajów, które da się zaimportować jako notatki
const LINK_TAGS = new Set(["spell", "item", "creature", "feat", "background", "race", "class"]);
const ABILITY_NAMES: Record<string, string> = {
	str: "Strength", dex: "Dexterity", con: "Constitution", int: "Intelligence", wis: "Wisdom", cha: "Charisma",
};

/** Etykieta ataku: {@atk mw,rw} (zasady 2014) i {@atkr m,r} (zasady 2024). */
function attackLabel(codes: string, roll: boolean): string {
	const parts = codes.split(",").map((c) => c.trim()).filter(Boolean);
	const ranges = uniq(parts.map((p) => (p.startsWith("r") ? "Ranged" : "Melee"))).join(" or ") || "Melee";
	if (roll) return `*${ranges} Attack Roll:*`;
	const types = uniq(parts.map((p) => (p[1] === "s" ? "Spell" : p[1] === "w" ? "Weapon" : "")).filter(Boolean)).join(" or ");
	return `*${ranges}${types ? ` ${types}` : ""} Attack:*`;
}

/** Zamienia znaczniki {@tag tekst|źródło|wyświetl} na Markdown. */
export function convertTags(text: string): string {
	let out = text;
	for (let guard = 0; guard < 10 && out.includes("{@"); guard++) {
		out = out.replace(/\{@(\w+)\s*([^{}]*)\}/g, (_m, tag: string, content: string) => {
			const parts = content.split("|");
			const first = parts[0].trim();
			const display = (parts[2] ?? "").trim() || first.replace(/\s*\[[^\]]*\]$/, "");
			switch (tag) {
				case "b":
				case "bold":
					return `**${first}**`;
				case "i":
				case "italic":
				case "note":
					return `*${first}*`;
				case "s":
				case "strike":
					return `~~${first}~~`;
				case "code":
					return `\`${first}\``;
				case "damage":
				case "dice":
					return `\`dice: ${first.split(";")[0].replace(/\s+/g, "")}\``;
				case "d20":
					return (parts[1] ?? "").trim() || (first.startsWith("-") ? first : `+${first}`);
				case "hit":
					return `${first.startsWith("-") || first.startsWith("+") ? "" : "+"}${first}`;
				case "chance":
					return (parts[1] ?? "").trim() || `${first} percent`;
				case "dc":
					return `DC ${first}`;
				case "dcYourSpellSave":
					return first || "your spell save DC";
				case "hitYourSpellAttack":
					return first || "your spell attack modifier";
				case "h":
					return "*Hit:* ";
				case "m":
					return "*Miss:* ";
				case "hom":
					return "*Hit or Miss:* ";
				case "atk":
					return attackLabel(first, false);
				case "atkr":
					return attackLabel(first, true);
				case "actSave":
					return `*${ABILITY_NAMES[first.toLowerCase()] ?? cap(first)} Saving Throw:*`;
				case "actSaveFail":
					return first ? `*Failure by ${first} or More:*` : "*Failure:*";
				case "actSaveFailBy":
					return `*Failure by ${first} or More:*`;
				case "actSaveSuccess":
					return "*Success:*";
				case "actSaveSuccessOrFail":
					return "*Failure or Success:*";
				case "actTrigger":
					return "*Trigger:*";
				case "actResponse":
					return first === "d" ? "*Response—*" : "*Response:*";
				case "recharge":
					return first && first !== "6" ? `(Recharge ${first}–6)` : "(Recharge 6)";
				case "filter":
				case "5etools":
					return first;
				case "quickref":
					return (parts[4] ?? "").trim() || first;
				default:
					if (LINK_TAGS.has(tag) && first) return display !== first ? `[[${first}|${display}]]` : `[[${first}]]`;
					return display;
			}
		});
	}
	return out;
}

/** Renderuje pole `entries` 5etools (zagnieżdżone obiekty) do Markdown. */
export function renderEntries(entries: unknown, depth = 0): string {
	return arr(entries)
		.map((e) => renderEntry(e, depth))
		.filter(Boolean)
		.join("\n\n");
}

function renderEntry(e: unknown, depth: number): string {
	if (typeof e === "string") return convertTags(e);
	if (!isObj(e)) return "";
	const name = str(e.name);
	switch (e.type) {
		case "list":
			return arr(e.items)
				.map((it) => {
					if (isObj(it) && (it.type === "item" || it.type === "itemSub")) {
						const inner = str(it.entry) ? convertTags(it.entry as string) : renderEntries(it.entries, depth + 1).replace(/\n\n/g, " ");
						return `- **${convertTags(str(it.name) ?? "")}** ${inner}`;
					}
					return `- ${renderEntry(it, depth + 1).replace(/\n\n/g, " ")}`;
				})
				.join("\n");
		case "table": {
			const labels = arr(e.colLabels).map((c) => convertTags(String(c)));
			const rows = arr(e.rows).map((row) => arr(isObj(row) ? row.row : row).map((c) => renderEntry(c, depth + 1).replace(/\n+/g, " ").replace(/\|/g, "\\|")));
			const width = Math.max(labels.length, ...rows.map((r) => r.length), 1);
			const head = labels.length ? labels : Array(width).fill(" ");
			const table = [`| ${head.join(" | ")} |`, `|${" --- |".repeat(width)}`, ...rows.map((r) => `| ${r.join(" | ")} |`)].join("\n");
			return name || str(e.caption) ? `**${name ?? e.caption}**\n\n${table}` : table;
		}
		case "quote":
			return renderEntries(e.entries, depth).split("\n").map((l) => `> ${l}`).join("\n");
		case "inset":
		case "insetReadaloud": {
			const body = renderEntries(e.entries, depth + 1);
			return `${name ? `**${convertTags(name)}**\n\n` : ""}${body}`.split("\n").map((l) => `> ${l}`).join("\n");
		}
		case "inline":
		case "inlineBlock":
			return arr(e.entries).map((x) => renderEntry(x, depth + 1)).join("");
		case "link":
			return str(e.text) ?? "";
		case "abilityGeneric":
			return convertTags(str(e.text) ?? "");
		case "hr":
			return "---";
		case "cell":
			return isObj(e.roll) ? `${e.roll.exact ?? `${e.roll.min}–${e.roll.max}`}` : renderEntries(e.entry ? [e.entry] : e.entries, depth);
		case "image": {
			const url = hrefToUrl(e.href, imageSink?.base);
			if (url && imageSink) imageSink.images.push(url);
			return ""; // obrazy są pobierane i osadzane na górze notatki
		}
		case "gallery":
			for (const img of arr(e.images)) renderEntry(img, depth);
			return "";
		case "spellcasting":
			return `***${convertTags(name ?? "Spellcasting")}.*** ${spellcastingText(e)}`;
		case "abilityDc":
			return `**Spell save DC** = 8 + your proficiency bonus + your ${arr(e.attributes).map((a) => ABILITY_NAMES[String(a)] ?? a).join("/")} modifier`;
		case "abilityAttackMod":
			return `**Spell attack modifier** = your proficiency bonus + your ${arr(e.attributes).map((a) => ABILITY_NAMES[String(a)] ?? a).join("/")} modifier`;
		default: {
			const body = renderEntries(e.entries ?? (e.entry ? [e.entry] : []), depth + 1);
			if (!name) return body;
			// Nazwane sekcje: pogrubiony tytuł na początku pierwszego akapitu
			return depth === 0 && e.type === "section" ? `### ${convertTags(name)}\n\n${body}` : `***${convertTags(name)}.*** ${body}`;
		}
	}
}

/** Pierwsza formuła z {@damage …} lub {@dice …}. */
function firstDamageTag(entries: unknown): string | undefined {
	const m = JSON.stringify(entries ?? "").match(/\{@(?:damage|dice) ([^}|;]+)/);
	return m ? m[1].replace(/\s+/g, "") : undefined;
}

/* ---------------- czary ---------------- */

const SCHOOLS: Record<string, string> = {
	A: "Abjuration", C: "Conjuration", D: "Divination", E: "Enchantment", V: "Evocation",
	I: "Illusion", N: "Necromancy", T: "Transmutation", P: "Psionic",
};

const plural = (n: number, unit: string) => `${n} ${unit}${n === 1 ? "" : "s"}`;
const TIME_UNITS: Record<string, string> = { bonus: "bonus action" };

function spellTime(v: unknown): string | undefined {
	return arr(v)
		.filter(isObj)
		.map((t) => {
			const unit = str(t.unit) ?? "action";
			return `${plural(num(t.number) ?? 1, TIME_UNITS[unit] ?? unit)}${str(t.condition) ? `, ${convertTags(t.condition as string)}` : ""}`;
		})
		.join(" or ") || undefined;
}

function spellRange(v: unknown): string | undefined {
	if (!isObj(v)) return undefined;
	const d = isObj(v.distance) ? v.distance : {};
	const dt = str(d.type);
	const amount = num(d.amount);
	const dist = dt === "self" ? "Self" : dt === "touch" ? "Touch" : dt === "sight" ? "Sight" : dt === "unlimited" ? "Unlimited" : amount !== undefined ? `${amount} ${dt}` : dt;
	if (v.type === "point" || !v.type) return dist;
	if (v.type === "special") return "Special";
	// obszar: np. "Self (15-foot cone)"
	const singular = dt === "feet" || !dt ? "foot" : dt === "miles" ? "mile" : dt.replace(/s$/, "");
	return amount !== undefined ? `Self (${amount}-${singular} ${v.type})` : dist;
}

function spellComponents(v: unknown): string | undefined {
	if (!isObj(v)) return undefined;
	const list = [v.v && "V", v.s && "S", v.m && "M", v.r && "R"].filter(Boolean).join(", ");
	const m = typeof v.m === "string" ? v.m : isObj(v.m) ? str(v.m.text) : undefined;
	return list ? `${list}${m ? ` (${m})` : ""}` : undefined;
}

const ENDS: Record<string, string> = { dispel: "dispelled", trigger: "triggered", discharge: "discharged" };

function spellDuration(v: unknown): { text?: string; concentration: boolean } {
	let concentration = false;
	const text = arr(v)
		.filter(isObj)
		.map((d) => {
			if (d.concentration) concentration = true;
			if (d.type === "instant") return "Instantaneous";
			if (d.type === "permanent") {
				const ends = arr(d.ends).map((x) => ENDS[String(x)] ?? String(x));
				return ends.length ? `Until ${ends.join(" or ")}` : "Permanent";
			}
			if (d.type === "special") return "Special";
			if (d.type === "timed" && isObj(d.duration)) {
				const amt = num(d.duration.amount) ?? 1;
				const t = plural(amt, str(d.duration.type) ?? "round");
				if (d.concentration) return `Concentration, up to ${t}`;
				return d.duration.upTo ? `Up to ${t}` : t;
			}
			return str(d.type) ?? "";
		})
		.filter(Boolean)
		.join(" or ");
	return { text: text || undefined, concentration };
}

/** `classes` — lista klas z osobnego pliku (spells/sources.json); stare dane mają ją w samym czarze. */
export function fivetoolsSpell(r: Obj, classes?: string[]): SpellInfo {
	const dur = spellDuration(r.duration);
	const higher = arr(r.entriesHigherLevel)
		.map((e) => (isObj(e) ? renderEntries(e.entries) : renderEntry(e, 1)))
		.join("\n\n");
	const inline = isObj(r.classes) ? arr(r.classes.fromClassList).map((c) => (isObj(c) ? str(c.name) : undefined)) : [];
	return {
		name: str(r.name) ?? "?",
		level: num(r.level) ?? 0,
		school: SCHOOLS[str(r.school) ?? ""] ?? str(r.school),
		castingTime: spellTime(r.time),
		range: spellRange(r.range),
		components: spellComponents(r.components),
		duration: dur.text,
		concentration: dur.concentration,
		ritual: isObj(r.meta) && r.meta.ritual === true,
		classes: uniq([...(classes ?? []), ...inline.filter((x): x is string => !!x)]),
		damage: firstDamageTag(r.entries),
		desc: renderEntries(r.entries),
		higherLevel: higher || undefined,
	};
}

/* ---------------- przedmioty ---------------- */

const ITEM_TYPES: Record<string, string> = {
	A: "Ammunition", AF: "Ammunition", AT: "Artisan's Tools", EXP: "Explosive", FD: "Food and Drink",
	G: "Adventuring Gear", GS: "Gaming Set", HA: "Heavy Armor", INS: "Instrument", LA: "Light Armor",
	M: "Melee Weapon", MA: "Medium Armor", MNT: "Mount", P: "Potion", R: "Ranged Weapon", RD: "Rod",
	RG: "Ring", S: "Shield", SC: "Scroll", SCF: "Spellcasting Focus", T: "Tools", TAH: "Tack and Harness",
	TG: "Trade Good", VEH: "Vehicle", SHP: "Vehicle", AIR: "Vehicle", SPC: "Vehicle", WD: "Wand",
	$C: "Treasure", $A: "Treasure", $G: "Treasure", GV: "Generic Variant", OTH: "Other", IDG: "Illegal Drug",
};
const DAMAGE_TYPES: Record<string, string> = {
	A: "acid", B: "bludgeoning", C: "cold", F: "fire", O: "force", L: "lightning", N: "necrotic",
	P: "piercing", I: "poison", Y: "psychic", R: "radiant", S: "slashing", T: "thunder",
};
const PROPERTIES: Record<string, string> = {
	"2H": "Two-Handed", A: "Ammunition", AF: "Ammunition", BF: "Burst Fire", F: "Finesse", H: "Heavy",
	L: "Light", LD: "Loading", R: "Reach", RLD: "Reload", S: "Special", T: "Thrown", V: "Versatile",
};

const code = (v: unknown) => (str(v) ?? "").split("|")[0];

function money(copper: number | undefined): string | undefined {
	if (!copper) return undefined;
	if (copper >= 100) return `${+(copper / 100).toFixed(2)} gp`;
	if (copper >= 10) return `${+(copper / 10).toFixed(1)} sp`;
	return `${copper} cp`;
}

/** Wariant ogólny (np. „Flame Tongue”, „+1 Weapon”): na jakie przedmioty się nakłada. */
function variantCategory(requires: unknown): string {
	const ARMOR_TYPES: Record<string, string> = { HA: "heavy", MA: "medium", LA: "light", S: "shield" };
	let kind = "Weapon";
	const alts = arr(requires)
		.filter(isObj)
		.map((req) => {
			const bits: string[] = [];
			for (const [k, v] of Object.entries(req)) {
				if (k === "armor") kind = "Armor";
				if (k === "type") {
					const t = code(v);
					if (ARMOR_TYPES[t]) kind = "Armor";
					if (t === "A" || t === "AF") kind = "Ammunition";
					bits.push(ARMOR_TYPES[t] ?? ITEM_TYPES[t]?.toLowerCase() ?? t);
				} else if (k === "name") bits.push(String(v).toLowerCase());
				else if (k === "weaponCategory") bits.push(`${v}`);
				else if (k !== "weapon" && k !== "armor" && v === true) bits.push(k);
			}
			return bits.length ? `any ${bits.join(" ")}` : "any";
		});
	return `${kind} (${uniq(alts).join(" or ") || "any"})`;
}

export function fivetoolsItem(r: Obj): ItemInfo {
	const typeCode = code(r.type);
	const rarity = str(r.rarity);
	const attune = r.reqAttune;
	const dmgType = DAMAGE_TYPES[str(r.dmgType) ?? ""] ?? str(r.dmgType);
	const dmg = [str(r.dmg1), dmgType].filter(Boolean).join(" ");
	const props = arr(r.property).map((p) => {
		const c = code(isObj(p) ? p.uid : p);
		const label = PROPERTIES[c] ?? c;
		return c === "V" && str(r.dmg2) ? `${label} (${r.dmg2})` : label;
	});
	let category = r.wondrous ? "Wondrous Item" : ITEM_TYPES[typeCode] ?? (typeCode || undefined);
	if (typeCode === "GV") category = variantCategory(r.requires);
	else if (str(r.weaponCategory) && category) category = `${cap(r.weaponCategory as string)} ${category}`;
	const acVal = num(r.ac);
	const ac = acVal === undefined ? undefined : typeCode === "S" ? `+${acVal}` : typeCode === "LA" ? `${acVal} + Dex` : typeCode === "MA" ? `${acVal} + Dex (max 2)` : String(acVal);
	const reqs = [str(r.strength) || num(r.strength) ? `Strength ${r.strength}` : undefined, r.stealth ? "Stealth Disadvantage" : undefined].filter(Boolean);
	return {
		name: str(r.name) ?? "?",
		category,
		rarity: rarity && rarity !== "none" && rarity !== "unknown" ? rarity : undefined,
		attunement: attune === true || typeof attune === "string",
		attunementNote: typeof attune === "string" ? convertTags(attune) : undefined,
		weight: num(r.weight),
		cost: money(num(r.value)),
		damage: dmg || undefined,
		ac,
		properties: props.length ? props.join(", ") : undefined,
		range: str(r.range) ? `${r.range} ft.` : undefined,
		mastery: arr(r.mastery).map((m) => code(isObj(m) ? m.uid : m)).filter(Boolean).join(", ") || undefined,
		requirements: reqs.length ? reqs.join(", ") : undefined,
		magic: !!(rarity && rarity !== "none"),
		desc: renderEntries(r.entries),
	};
}

/** Rzeczownik dla wariantu ogólnego: {sword} → "sword", {arrow},{bolt} → "arrow or bolt". */
function variantNoun(requires: unknown): string {
	const words = arr(requires)
		.filter(isObj)
		.map((req) => {
			if (str(req.name)) return (req.name as string).toLowerCase();
			if (str(req.type)) return (ITEM_TYPES[code(req.type)] ?? "item").toLowerCase();
			const key = Object.keys(req).find((k) => req[k] === true && k !== "weapon" && k !== "armor");
			return key ?? (req.armor ? "armor" : req.weapon ? "weapon" : "item");
		});
	return uniq(words).join(" or ") || "item";
}

/**
 * Wpis z magicvariants.json (już po rozwiązaniu `_copy`) → zwykły obiekt przedmiotu.
 * Dane właściwe leżą w `inherits`; zmienne w tekście ({=bonusWeapon}, {=baseName/l}…) wypełniamy
 * dla wariantu ogólnego (np. „+1 Weapon”: +1, „weapon”).
 */
export function magicVariantToItem(v: Obj): Obj {
	const inh = isObj(v.inherits) ? v.inherits : {};
	const noun = variantNoun(v.requires);
	const article = /^[aeiou]/i.test(noun) ? "an" : "a";
	const fill = (text: string) =>
		text
			.replace(/\{=baseName(?:\/(\w+))?\}/g, (_m, f?: string) => (f === "l" ? noun : f === "a" ? article : f === "at" ? cap(article) : cap(noun)))
			.replace(/\{=(\w+)(?:\/\w+)?\}/g, (_m, k: string) => (typeof inh[k] === "string" || typeof inh[k] === "number" ? String(inh[k]) : ""))
			.replace(/ {2,}/g, " ");
	const entries = JSON.parse(fill(JSON.stringify(inh.entries ?? [])));
	return {
		...inh,
		entries,
		name: v.name,
		source: str(v.source) ?? str(inh.source), // kopia ma własne źródło, baza — w inherits
		type: "GV",
		requires: v.requires,
		excludes: v.excludes,
		hasFluffImages: v.hasFluffImages,
	};
}

/* ---------------- potwory ---------------- */

const SIZES: Record<string, string> = { T: "Tiny", S: "Small", M: "Medium", L: "Large", H: "Huge", G: "Gargantuan" };
const ALIGN: Record<string, string> = { L: "lawful", N: "neutral", NX: "neutral", NY: "neutral", C: "chaotic", G: "good", E: "evil", U: "unaligned", A: "any alignment" };

/** Charakter: ["L","G"] → "lawful good", ["L","NX","C","NY","E"] → "any non-good alignment" itd. */
export function alignmentText(v: unknown): string | undefined {
	const list = arr(v);
	if (list.some(isObj))
		return list
			.filter(isObj)
			.map((a) => str(a.special) ?? `${alignmentText(a.alignment) ?? ""}${num(a.chance) !== undefined ? ` (${a.chance}%)` : ""}`)
			.join(" or ") || undefined;
	const codes = list.map(String);
	if (!codes.length) return undefined;
	if (codes.length <= 2) return codes.map((c) => ALIGN[c] ?? c).join(" ").replace(/^neutral neutral$/, "neutral");
	const law = ["L", "NX", "C"].filter((c) => codes.includes(c));
	const good = ["G", "NY", "E"].filter((c) => codes.includes(c));
	if (law.length === 3 && good.length === 2) return `any non-${ALIGN[["G", "NY", "E"].find((c) => !codes.includes(c))!]} alignment`;
	if (good.length === 3 && law.length === 2) return `any non-${ALIGN[["L", "NX", "C"].find((c) => !codes.includes(c))!]} alignment`;
	if (law.length === 1 && good.length === 3) return `any ${ALIGN[law[0]]} alignment`;
	if (good.length === 1 && law.length === 3) return `any ${ALIGN[good[0]]} alignment`;
	if (law.length === 3 && good.length === 3) return "any alignment";
	return codes.map((c) => ALIGN[c] ?? c).join(" ");
}

function monsterType(v: unknown): string | undefined {
	if (typeof v === "string") return v;
	if (!isObj(v)) return undefined;
	const base = typeof v.type === "string" ? v.type : isObj(v.type) ? arr(v.type.choose).join(" or ") : undefined;
	const tags = arr(v.tags).map((t) => (typeof t === "string" ? t : isObj(t) ? [str(t.prefix), str(t.tag)].filter(Boolean).join(" ") : undefined)).filter(Boolean);
	if (!base) return undefined;
	const head = str(v.swarmSize) ? `swarm of ${SIZES[v.swarmSize as string] ?? v.swarmSize} ${base}s` : base;
	return `${head}${tags.length ? ` (${tags.join(", ")})` : ""}`;
}

function monsterSpeed(v: unknown): string | undefined {
	if (typeof v === "number") return `${v} ft.`;
	if (!isObj(v)) return undefined;
	return ["walk", "burrow", "climb", "fly", "swim"]
		.filter((k) => v[k] !== undefined && v[k] !== true)
		.map((k) => {
			const s = v[k];
			const cond = isObj(s) ? str(s.condition) : undefined;
			const n = isObj(s) ? `${s.number} ft.${cond ? ` ${convertTags(cond)}` : ""}` : `${s} ft.`;
			const hover = k === "fly" && v.canHover && !/hover/i.test(cond ?? "") ? " (hover)" : "";
			return k === "walk" ? n : `${k} ${n}${hover}`;
		})
		.join(", ") || undefined;
}

function monsterAc(v: unknown): { ac?: number; note?: string } {
	const list = arr(v);
	const first = list[0];
	const ac = isObj(first) ? num(first.ac) : num(first);
	const notes: string[] = [];
	if (isObj(first)) {
		const from = arr(first.from).map((f) => convertTags(String(f))).join(", ");
		if (from) notes.push(from);
		if (str(first.condition)) notes.push(convertTags(first.condition as string));
	}
	// Dodatkowe wartości, np. "15 with mage armor"
	for (const alt of list.slice(1)) {
		if (isObj(alt)) notes.push([num(alt.ac), convertTags(str(alt.condition) ?? arr(alt.from).map(String).join(", "))].filter((x) => x !== undefined && x !== "").join(" "));
		else if (num(alt) !== undefined) notes.push(String(alt));
	}
	if (isObj(first) && str(first.special)) return { ac: num(first.ac), note: convertTags(first.special as string) };
	return { ac, note: notes.filter(Boolean).join("; ") || undefined };
}

function bonusMap(v: unknown): Record<string, number> | undefined {
	if (!isObj(v)) return undefined;
	const out: Record<string, number> = {};
	for (const [k, x] of Object.entries(v)) {
		const n = num(typeof x === "string" ? x.replace(/^\+/, "") : x);
		if (n !== undefined) out[k.replace(/\s+/g, "_")] = n;
	}
	return Object.keys(out).length ? out : undefined;
}

const namedEntries = (v: unknown): NamedText[] =>
	arr(v)
		.filter(isObj)
		.map((t) => ({ name: convertTags(str(t.name) ?? ""), desc: renderEntries(t.entries).replace(/\n\n/g, " ") }));

/**
 * Odporności/niewrażliwości: napisy albo obiekty z listą, notą i tekstem specjalnym.
 * Grupy z notą oddziela średnik, jak w podręczniku: "fire; bludgeoning, piercing, slashing from nonmagical attacks".
 */
function textList(v: unknown): string | undefined {
	let out = "";
	for (const x of arr(v)) {
		let part = "";
		let group = false;
		if (typeof x === "string") part = x;
		else if (isObj(x)) {
			group = true;
			const inner = x.immune ?? x.resist ?? x.vulnerable ?? x.conditionImmune;
			part = str(x.special) ?? [str(x.preNote), textList(inner), str(x.note)].filter(Boolean).join(" ");
		}
		if (!part) continue;
		out += out ? `${group ? "; " : ", "}${part}` : part;
	}
	return out ? convertTags(out) : undefined;
}

const ORD = ["Cantrips", "1st", "2nd", "3rd", "4th", "5th", "6th", "7th", "8th", "9th"];

/** Treść bloku `spellcasting` potwora: wstęp, listy czarów, zakończenie. */
function spellcastingText(sc: Obj): string {
	const lines: string[] = [renderEntries(sc.headerEntries).replace(/\n\n/g, " ")];
	const hidden = new Set(arr(sc.hidden).map(String));
	const spellList = (l: unknown) => arr(l).map((s) => convertTags(typeof s === "string" ? s : isObj(s) ? str(s.entry) ?? "" : "")).join(", ");
	if (!hidden.has("will") && arr(sc.will).length) lines.push(`At will: ${spellList(sc.will)}`);
	const perPeriod = (field: string, period: string) => {
		if (hidden.has(field) || !isObj(sc[field])) return;
		for (const [key, list] of Object.entries(sc[field] as Obj).sort((a, b) => b[0].localeCompare(a[0]))) {
			const each = key.endsWith("e");
			lines.push(`${key.replace(/e$/, "")}/${period}${each ? " each" : ""}: ${spellList(list)}`);
		}
	};
	perPeriod("daily", "day");
	perPeriod("rest", "rest");
	perPeriod("weekly", "week");
	if (!hidden.has("spells") && isObj(sc.spells)) {
		for (const [lvl, data] of Object.entries(sc.spells as Obj).sort((a, b) => Number(a[0]) - Number(b[0]))) {
			if (!isObj(data)) continue;
			const n = Number(lvl);
			const slots = num(data.slots);
			const label =
				n === 0
					? "Cantrips (at will)"
					: num(data.lower) !== undefined && num(data.lower) !== n
						? `${ORD[num(data.lower)!]}–${ORD[n]} level (${slots} ${ORD[n]}-level slots)`
						: `${ORD[n] ?? `${n}th`} level${slots !== undefined ? ` (${slots} slot${slots === 1 ? "" : "s"})` : data.atWill ? " (at will)" : ""}`;
			lines.push(`${label}: ${spellList(data.spells)}`);
		}
	}
	const footer = renderEntries(sc.footerEntries).replace(/\n\n/g, " ");
	if (footer) lines.push(footer);
	return lines.filter(Boolean).join("\n");
}

export interface MonsterExtras {
	/** Grupa legendarna (bestiary/legendarygroups.json): akcje legowiska i efekty regionalne. */
	legendaryGroup?: Obj;
}

export function fivetoolsMonster(r: Obj, extras: MonsterExtras = {}): MonsterInfo {
	const s = (k: string) => num(r[k]) ?? 10;
	const ac = monsterAc(r.ac);
	const hp = isObj(r.hp) ? r.hp : {};
	const cr = isObj(r.cr) ? str(r.cr.cr) : str(r.cr);
	const senses = [arr(r.senses).map((x) => convertTags(String(x))).join(", "), num(r.passive) !== undefined ? `passive Perception ${r.passive}` : ""].filter(Boolean).join(", ");

	const traits = namedEntries(r.trait);
	const actions = namedEntries(r.action);
	const bonusActions = namedEntries(r.bonus);
	const reactions = namedEntries(r.reaction);
	const legendary = namedEntries(r.legendary);
	// Czarowanie: zasady 2014 — cecha, zasady 2024 — akcja/akcja dodatkowa/reakcja (displayAs)
	for (const sc of arr(r.spellcasting).filter(isObj)) {
		const entry = { name: convertTags(str(sc.name) ?? "Spellcasting"), desc: spellcastingText(sc) };
		const target = { action: actions, bonus: bonusActions, reaction: reactions, legendary }[str(sc.displayAs) ?? ""] ?? traits;
		target.push(entry);
	}

	// Inicjatywa (2024): { proficiency: 1|2 } albo liczba
	const dexMod = mod(s("dex"));
	const init = r.initiative;
	const initBonus = typeof init === "number" ? init : isObj(init) ? (num(init.initiative) ?? dexMod + monsterProficiency(r.cr) * (num(init.proficiency) ?? 0)) : undefined;

	const short = r.isNamedCreature ? str(r.shortName) ?? (str(r.name) ?? "").split(/[ ,]/)[0] : `the ${(typeof r.shortName === "string" ? r.shortName : str(r.name) ?? "creature").toLowerCase()}`;
	const uses = num(r.legendaryActions) ?? 3;
	const lairUses = num(r.legendaryActionsLair);
	const legendaryIntro = legendary.length
		? renderEntries(r.legendaryHeader).replace(/\n\n/g, " ") ||
			(lairUses !== undefined || /^X(MM|PHB|DMG)$/.test(str(r.source) ?? "")
				? `*Legendary Action Uses: ${uses}${lairUses !== undefined ? ` (${lairUses} in Lair)` : ""}.* Immediately after another creature's turn, ${short} can expend a use to take one of the following actions. ${cap(short)} regains all expended uses at the start of each of its turns.`
				: `${cap(short)} can take ${uses} legendary actions, choosing from the options below. Only one legendary action option can be used at a time and only at the end of another creature's turn. ${cap(short)} regains spent legendary actions at the start of its turn.`)
		: undefined;

	const lg = extras.legendaryGroup;
	return {
		name: str(r.name) ?? "?",
		size: arr(r.size).map((x) => SIZES[String(x)] ?? x).join(" or ") || undefined,
		type: monsterType(r.type),
		alignment: alignmentText(r.alignment),
		ac: ac.ac,
		acNote: ac.note,
		hp: num(hp.average),
		hitDice: str(hp.formula) ?? (str(hp.special) ? convertTags(hp.special as string) : undefined),
		speed: monsterSpeed(r.speed),
		stats: [s("str"), s("dex"), s("con"), s("int"), s("wis"), s("cha")],
		saves: bonusMap(r.save),
		skills: bonusMap(r.skill),
		immunities: textList(r.immune),
		resistances: textList(r.resist),
		vulnerabilities: textList(r.vulnerable),
		conditionImmunities: textList(r.conditionImmune),
		senses: senses || undefined,
		languages: arr(r.languages).map((x) => convertTags(String(x))).join(", ") || undefined,
		cr: crToString(cr),
		initBonus,
		traits,
		actions,
		bonusActions,
		reactions,
		legendary,
		legendaryIntro,
		lairActions: lg ? renderEntries(lg.lairActions) || undefined : undefined,
		regionalEffects: lg ? renderEntries(lg.regionalEffects) || undefined : undefined,
	};
}

/* ---------------- wspólna konwersja wpisu 5etools ---------------- */

export interface Fluff {
	lore?: string;
	images: string[];
}

export const fluffKey = (kind: EntryKind, name: string, source: string) => `${kind}|${name}|${source}`.toLowerCase();

/** Opis i obrazy z wpisu fluff (już po rozwiązaniu `_copy`). */
export function buildFluff(f: Obj, imageBase?: string): Fluff {
	imageSink = { images: [], base: imageBase };
	try {
		const lore = renderEntries(f.entries);
		for (const img of arr(f.images)) renderEntry(img, 0);
		return { lore: lore || undefined, images: imageSink.images };
	} finally {
		imageSink = null;
	}
}

export interface ConvertContext {
	statblocks: boolean;
	/** Obrazy z plików fluff i z treści wpisów. */
	fluffImages: boolean;
	/** Tokeny potworów (bestiary/tokens/…). */
	tokens: boolean;
	imageBase?: string;
	fluff: Map<string, Fluff>;
	/** Klasy czaru (nazwa, źródło). */
	spellClasses?: (name: string, source: string) => string[] | undefined;
	/** Grupa legendarna potwora (nazwa, źródło). */
	legendaryGroup?: (name: string, source: string) => Obj | undefined;
}

/** Konwertuje wpis 5etools (po rozwiązaniu `_copy`) na gotową notatkę. */
export function convertFiveTools(kind: MaterialType, o: Obj, source: string, sourceName: string, ctx: ConvertContext): CompendiumEntry {
	imageSink = { images: [], base: ctx.imageBase };
	try {
		const name = str(o.name) ?? "?";
		const f = ctx.fluff.get(fluffKey(kind, name, source));
		const images = ctx.fluffImages ? [...(f?.images ?? [])] : [];
		if (kind === "monster" && ctx.tokens && ctx.imageBase && (o.hasToken || isObj(o.token))) {
			const t = isObj(o.token) ? o.token : o;
			images.unshift(imagePath(ctx.imageBase, `bestiary/tokens/${t.source}/${t.name}.webp`)!);
		}
		const lore = f?.lore;
		const inline = () => (ctx.fluffImages ? imageSink!.images : []);
		if (kind === "spell") {
			const info = fivetoolsSpell(o, ctx.spellClasses?.(name, source));
			return spellEntry({ ...info, lore, images: [...images, ...inline()] }, source, sourceName);
		}
		if (kind === "item") {
			const info = fivetoolsItem(o);
			return itemEntry({ ...info, lore, images: [...images, ...inline()] }, source, sourceName);
		}
		const lgRef = isObj(o.legendaryGroup) ? o.legendaryGroup : undefined;
		const lg = lgRef ? ctx.legendaryGroup?.(str(lgRef.name) ?? "", str(lgRef.source) ?? "") : undefined;
		const info = fivetoolsMonster(o, { legendaryGroup: lg });
		return monsterEntry({ ...info, lore, images: [...images, ...inline()] }, source, sourceName, ctx.statblocks);
	} finally {
		imageSink = null;
	}
}

/* ---------------- rozpoznawanie formatu (Pliki JSON) ---------------- */

type Format = "5etools" | "open5e" | "dnd5eapi";

interface Raw {
	format: Format;
	kind: MaterialType;
	obj: Obj;
	source: string;
	sourceName: string;
}

/** Rozpoznaje format i rodzaj pojedynczego wpisu. `hint` to nazwa tablicy, w której leżał. */
export function detect(o: Obj, hint?: MaterialType, fileLabel = "plik"): Raw | null {
	if (!str(o.name)) return null;
	// D&D 5e API: { index, url: "/api/2014/spells/fireball", desc: [...] }
	const url = str(o.url);
	const dndShape = url?.startsWith("/api/") || Array.isArray(o.desc) || (o.hit_points !== undefined && Array.isArray(o.armor_class));
	if (dndShape && !str(o.source) && !isObj(o.document)) {
		// Sam odnośnik z listy (bez treści) to jeszcze nie wpis
		if (o.desc === undefined && o.hit_points === undefined && o.equipment_category === undefined) return null;
		const kind: MaterialType | undefined =
			url && /\/spells\//.test(url) ? "spell"
			: url && /\/monsters\//.test(url) ? "monster"
			: url && /\/(equipment|magic-items)\//.test(url) ? "item"
			: hint ?? (o.hit_points !== undefined ? "monster" : o.casting_time !== undefined ? "spell" : o.equipment_category !== undefined ? "item" : undefined);
		return kind ? { format: "dnd5eapi", kind, obj: o, source: "srd-2014", sourceName: "SRD 5.1 (2014 rules)" } : null;
	}
	// Open5e: obiekt z polem document
	if (isObj(o.document)) {
		const d = o.document;
		const kind =
			hint ??
			(o.casting_time !== undefined || (o.level !== undefined && o.school !== undefined)
				? "spell"
				: o.hit_points !== undefined || o.ability_scores !== undefined
					? "monster"
					: "item");
		const key = str(d.key) ?? str(d.slug) ?? "open5e";
		return { format: "open5e", kind, obj: o, source: key, sourceName: str(d.display_name) ?? str(d.name) ?? str(d.title) ?? key };
	}
	// 5etools: obiekt z polem source
	if (str(o.source)) {
		const kind =
			hint ??
			(typeof o.level === "number" && typeof o.school === "string"
				? "spell"
				: o.cr !== undefined || isObj(o.hp) || o.str !== undefined
					? "monster"
					: o.rarity !== undefined || o.type !== undefined || o.weight !== undefined || o.value !== undefined
						? "item"
						: undefined);
		return kind ? { format: "5etools", kind, obj: o, source: o.source as string, sourceName: o.source as string } : null;
	}
	// Nieznany format, ale z nazwą tablicy: spróbuj jako 5etools (np. homebrew bez pola source)
	if (hint) return { format: "5etools", kind: hint, obj: o, source: fileLabel, sourceName: fileLabel };
	return null;
}

interface Loaded {
	raws: Raw[];
	fluffRaw: { kind: MaterialType; obj: Obj; source: string }[];
	index: Map<string, string[]>; // źródło → pliki (z plików index.json)
	names: Map<string, string>; // skrót źródła → pełna nazwa (homebrew _meta)
	legendaryGroups: Obj[];
	warnings: string[];
}

const isIndex = (j: unknown): j is Record<string, string> =>
	isObj(j) && Object.keys(j).length > 0 && Object.values(j).every((v) => typeof v === "string" && v.endsWith(".json"));

function resolveRelative(base: string, file: string): string {
	if (/^https?:\/\//i.test(file)) return file;
	return base.replace(/[^/]*$/, "") + file;
}

/** Wyciąga wpisy z dowolnej struktury JSON. */
function collect(json: unknown, label: string, out: Loaded) {
	const push = (o: unknown, hint?: MaterialType) => {
		if (!isObj(o)) return;
		const obj = hint === "item" && o.inherits ? magicVariantToItem(o) : o;
		const raw = detect(obj, hint, label);
		if (raw) out.raws.push(raw);
	};
	if (Array.isArray(json)) return json.forEach((o) => push(o));
	if (!isObj(json)) return;
	if (detect(json)) return push(json); // pojedynczy wpis
	// Homebrew: pełne nazwy źródeł z _meta.sources
	if (isObj(json._meta))
		for (const src of arr(json._meta.sources)) if (isObj(src) && str(src.json) && str(src.full)) out.names.set(src.json as string, src.full as string);
	for (const [key, val] of Object.entries(json)) {
		if (key === "_meta") continue;
		const fluffKind = FLUFF_KEYS[key];
		if (fluffKind) {
			for (const f of arr(val)) if (isObj(f) && str(f.name)) out.fluffRaw.push({ kind: fluffKind, obj: f, source: str(f.source) ?? label });
			continue;
		}
		if (key === "legendaryGroup") {
			out.legendaryGroups.push(...arr(val).filter(isObj));
			continue;
		}
		const hint = ARRAY_KINDS[key];
		if (key === "results" || hint) for (const o of arr(val)) push(o, hint);
	}
}

/** Słownik do szukania wpisów bazowych `_copy` po rodzaju, nazwie i źródle. */
function lookupBy<T>(items: T[], key: (t: T) => string) {
	const map = new Map<string, T>();
	for (const it of items) map.set(key(it).toLowerCase(), it);
	return (k: string) => map.get(k.toLowerCase());
}

/* ---------------- dostawca ---------------- */

export function createFiveTools(io: Io): Provider {
	const cache = new Map<string, unknown>();
	const load = async (pathOrUrl: string) => {
		if (!cache.has(pathOrUrl)) cache.set(pathOrUrl, JSON.parse(await io.readText(pathOrUrl)));
		return cache.get(pathOrUrl);
	};
	const inputs = (url: string) =>
		url
			.split(/\r?\n/)
			.map((l) => l.trim())
			.filter((l) => l && !l.startsWith("#"));

	async function loadAll(url: string, wanted?: Set<string>, onProgress?: (t: string) => void): Promise<Loaded> {
		const out: Loaded = { raws: [], fluffRaw: [], index: new Map(), names: new Map(), legendaryGroups: [], warnings: [] };
		const files: string[] = [];
		for (const input of inputs(url)) {
			try {
				files.push(...(await io.expand(input)));
			} catch (e) {
				out.warnings.push(`${input}: ${(e as Error).message}`);
			}
		}
		const queue = [...files];
		const seenFiles = new Set<string>();
		while (queue.length) {
			const file = queue.shift()!;
			if (seenFiles.has(file)) continue;
			seenFiles.add(file);
			let json: unknown;
			try {
				onProgress?.(`Reading ${file.split("/").pop()}…`);
				json = await load(file);
			} catch (e) {
				out.warnings.push(`${file.split("/").pop()}: ${(e as Error).message}`);
				continue;
			}
			if (isIndex(json)) {
				for (const [src, f] of Object.entries(json)) {
					const resolved = resolveRelative(file, f);
					out.index.set(src, [...(out.index.get(src) ?? []), resolved]);
					// Pliki z indeksu ładujemy tylko dla wybranych źródeł (przy listowaniu — wcale)
					if (wanted?.has(src)) queue.push(resolved);
				}
				continue;
			}
			collect(json, file.split("/").pop()?.replace(/\.json$/i, "") ?? "plik", out);
		}
		for (const r of out.raws) if (r.format === "5etools" && out.names.has(r.source)) r.sourceName = out.names.get(r.source)!;
		return out;
	}

	return {
		id: "5etools",
		label: "JSON files (5etools and other formats)",
		defaultUrl: "",
		urlHint:
			"URLs, files or vault folders, one per line. The format is detected automatically: 5etools data (including homebrew, fluff files with images and index.json), Open5e and D&D 5e API exports. Each spell, item and monster becomes its own note. Full 5etools data (the whole data/ folder or a ZIP) is easier to import with the 5etools Library.",
		multiline: true,
		materials: ["spell", "item", "monster"],
		licenseNote:
			"5etools data contains content from paid Wizards of the Coast books. Only point to your own files and only pick books you own. The plugin never downloads anything from 5etools on its own.",

		async listSources(url) {
			const loaded = await loadAll(url);
			const counts = new Map<string, { name: string; n: number; formats: Set<string> }>();
			for (const r of loaded.raws) {
				const c = counts.get(r.source) ?? { name: r.sourceName, n: 0, formats: new Set<string>() };
				c.n++;
				c.formats.add(r.format);
				counts.set(r.source, c);
			}
			const out: SourceInfo[] = [...counts].map(([key, c]) => ({
				key,
				name: c.name,
				// Pliki z indeksu wczytujemy dopiero przy pobieraniu, więc licznik ich nie obejmuje
				detail: `${c.n} entries · ${[...c.formats].join(", ")}${loaded.index.has(key) ? " + files from index" : ""}`,
			}));
			for (const key of loaded.index.keys()) if (!counts.has(key)) out.push({ key, name: key, detail: "from index file" });
			if (!out.length && loaded.warnings.length) throw new Error(loaded.warnings.join("; "));
			return out.sort((a, b) => a.key.localeCompare(b.key));
		},

		async fetch(url, opts): Promise<FetchResult> {
			const wanted = new Set(opts.sources);
			const base = opts.images ? opts.imageBase?.trim() || undefined : undefined;
			const loaded = await loadAll(url, wanted, opts.onProgress);
			const warnings = [...loaded.warnings];
			const warn = (m: string) => warnings.push(m);
			const entries: CompendiumEntry[] = [];
			const seen = new Set<string>();

			// Kopie (_copy) rozwiązujemy wśród wczytanych wpisów tego samego rodzaju
			const rawBy = lookupBy(loaded.raws.filter((r) => r.format === "5etools"), (r) => `${r.kind}|${r.obj.name}|${r.source}`);
			const fluffBy = lookupBy(loaded.fluffRaw, (f) => `${f.kind}|${f.obj.name}|${f.source}`);
			const fluff = new Map<string, Fluff>();
			for (const f of loaded.fluffRaw) {
				if (!wanted.has(f.source)) continue;
				try {
					const obj = resolveCopy(f.obj, (n, s) => fluffBy(`${f.kind}|${n}|${s}`)?.obj, warn);
					fluff.set(fluffKey(f.kind, f.obj.name as string, f.source), buildFluff(obj, base));
				} catch {
					/* brak bazowego fluffu — to tylko opis */
				}
			}
			const groups = lookupBy(loaded.legendaryGroups, (g) => `${g.name}|${g.source}`);
			const ctx: ConvertContext = {
				statblocks: opts.statblocks,
				fluffImages: opts.images,
				tokens: opts.images,
				imageBase: base,
				fluff,
				legendaryGroup: (n, s) => groups(`${n}|${s}`),
			};

			for (const r of loaded.raws) {
				if (opts.isCancelled()) break;
				if (!opts.kinds.includes(r.kind) || !wanted.has(r.source)) continue;
				const id = `${r.kind}|${r.obj.name}|${r.source}`.toLowerCase();
				if (seen.has(id)) continue;
				seen.add(id);
				try {
					entries.push(convert(r, opts.statblocks, opts.images, base, ctx, (n, s) => rawBy(`${r.kind}|${n}|${s}`)?.obj, warn));
				} catch (e) {
					warnings.push(`${r.obj.name}: ${(e as Error).message}`);
				}
			}
			opts.onProgress(`Prepared ${entries.length} entries`);
			return { entries, warnings };
		},
	};
}

/** Konwertuje rozpoznany wpis odpowiednim konwerterem. */
function convert(
	r: Raw,
	statblocks: boolean,
	withImages: boolean,
	imageBase: string | undefined,
	ctx: ConvertContext,
	lookup: (name: string, source: string) => Obj | undefined,
	warn: (m: string) => void
): CompendiumEntry {
	const o = r.obj;
	if (r.format === "open5e") {
		const img = withImages ? open5eImage(o, "https://api.open5e.com") : undefined;
		const images = img ? [img] : [];
		if (r.kind === "spell") return spellEntry({ ...open5eSpell(o), images }, r.source, r.sourceName);
		if (r.kind === "item") return itemEntry({ ...open5eItem(o), images }, r.source, r.sourceName);
		return monsterEntry({ ...open5eMonster(o), images }, r.source, r.sourceName, statblocks);
	}
	if (r.format === "dnd5eapi") {
		const ep = r.kind === "spell" ? "spells" : r.kind === "monster" ? "monsters" : "equipment";
		const img = withImages ? dndImage(o, "https://www.dnd5eapi.co", ep) : undefined;
		const images = img ? [img] : [];
		if (r.kind === "spell") return spellEntry({ ...dndSpell(o), images }, r.source, r.sourceName);
		if (r.kind === "item") return itemEntry({ ...dndItem(o), images }, r.source, r.sourceName);
		return monsterEntry({ ...dndMonster(o), images }, r.source, r.sourceName, statblocks);
	}
	const full = resolveCopy(o, lookup, warn);
	return convertFiveTools(r.kind, full, r.source, r.sourceName, { ...ctx, imageBase });
}
