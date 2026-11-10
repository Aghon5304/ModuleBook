import {
	CompendiumEntry,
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
	monsterEntry,
	num,
	spellEntry,
	str,
} from "./common";
import { dndImage, dndItem, dndMonster, dndSpell } from "./dnd5eapi";
import { open5eImage, open5eItem, open5eMonster, open5eSpell } from "./open5e";

/*
 * Własne pliki JSON — format każdego wpisu rozpoznawany automatycznie:
 *  - 5etools: pliki danych ({ "spell": [...] }, { "item": [...] }, { "monster": [...] }), homebrew,
 *    pliki „fluff” (opisy i obrazy: monsterFluff, itemFluff, spellFluff) i pliki index.json,
 *  - eksporty Open5e (obiekty z polem `document`) i D&D 5e API (obiekty z `index` i `url`),
 *  - pojedynczy obiekt, tablica obiektów albo cały folder w vaulcie.
 * Każdy rozpoznany czar, przedmiot i potwór staje się osobną notatką.
 * Plugin niczego z 5etools sam nie pobiera — dane zawierają treści z płatnych podręczników,
 * więc importuj tylko książki, które posiadasz.
 */

const ARRAY_KINDS: Record<string, MaterialType> = {
	spell: "spell", spells: "spell",
	item: "item", baseitem: "item", items: "item", equipment: "item", "magic-items": "item", magicitems: "item",
	monster: "monster", monsters: "monster", creatures: "monster",
};
const FLUFF_KEYS: Record<string, MaterialType> = { spellFluff: "spell", itemFluff: "item", monsterFluff: "monster" };

/** Obrazy znalezione w treści (wpisy typu "image") podczas jednej konwersji. */
let imageSink: { images: string[]; base?: string } | null = null;

function hrefToUrl(href: unknown, base?: string): string | undefined {
	if (!isObj(href)) return undefined;
	if (href.type === "external") return str(href.url);
	if (href.type === "internal" && str(href.path)) return joinImage(base, href.path as string);
	return str(href.url);
}

/* ---------------- konwersja tekstu ---------------- */

const LINK_TAGS = new Set(["spell", "item", "creature"]);

/** Zamienia znaczniki {@tag tekst|źródło|wyświetl} na Markdown. */
export function convertTags(text: string): string {
	let out = text;
	for (let guard = 0; guard < 10 && out.includes("{@"); guard++) {
		out = out.replace(/\{@(\w+)\s*([^{}]*)\}/g, (_m, tag: string, content: string) => {
			const parts = content.split("|");
			const first = parts[0].trim();
			const display = (parts[2] ?? "").trim() || first;
			switch (tag) {
				case "b":
				case "bold":
					return `**${first}**`;
				case "i":
				case "italic":
					return `*${first}*`;
				case "damage":
				case "dice":
					return `\`dice: ${first.replace(/\s+/g, "")}\``;
				case "hit":
					return `${first.startsWith("-") ? "" : "+"}${first}`;
				case "dc":
					return `ST ${first}`;
				case "h":
					return "*Trafienie:* ";
				case "atk":
					return `*${first.includes("r") ? "Atak dystansowy" : "Atak wręcz"}:*`;
				case "recharge":
					return `(Odnowienie ${first || 6}–6)`;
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
		case "abilityDc":
			return `**ST czarów** = 8 + premia z biegłości + modyfikator ${arr(e.attributes).join("/")}`;
		case "abilityAttackMod":
			return `**Modyfikator ataku czarem** = premia z biegłości + modyfikator ${arr(e.attributes).join("/")}`;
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
	const m = JSON.stringify(entries ?? "").match(/\{@(?:damage|dice) ([^}|]+)/);
	return m ? m[1].replace(/\s+/g, "") : undefined;
}

/* ---------------- czary ---------------- */

const SCHOOLS: Record<string, string> = {
	A: "Abjuration", C: "Conjuration", D: "Divination", E: "Enchantment", V: "Evocation",
	I: "Illusion", N: "Necromancy", T: "Transmutation", P: "Psionic",
};

const plural = (n: number, unit: string) => `${n} ${unit}${n === 1 ? "" : "s"}`;

function spellTime(v: unknown): string | undefined {
	return arr(v)
		.filter(isObj)
		.map((t) => `${plural(num(t.number) ?? 1, str(t.unit) ?? "action")}${str(t.condition) ? `, ${t.condition}` : ""}`)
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

function spellDuration(v: unknown): { text?: string; concentration: boolean } {
	let concentration = false;
	const text = arr(v)
		.filter(isObj)
		.map((d) => {
			if (d.concentration) concentration = true;
			if (d.type === "instant") return "Instantaneous";
			if (d.type === "permanent") return "Until dispelled";
			if (d.type === "special") return "Special";
			if (d.type === "timed" && isObj(d.duration)) {
				const amt = num(d.duration.amount) ?? 1;
				const t = plural(amt, str(d.duration.type) ?? "round");
				return d.concentration ? `Concentration, up to ${t}` : t;
			}
			return str(d.type) ?? "";
		})
		.filter(Boolean)
		.join(" or ");
	return { text: text || undefined, concentration };
}

export function fivetoolsSpell(r: Record<string, unknown>): SpellInfo {
	const dur = spellDuration(r.duration);
	const higher = arr(r.entriesHigherLevel)
		.map((e) => (isObj(e) ? renderEntries(e.entries) : renderEntry(e, 1)))
		.join("\n\n");
	const classes = isObj(r.classes) ? arr(r.classes.fromClassList).map((c) => (isObj(c) ? str(c.name) : undefined)) : [];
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
		classes: classes.filter((x): x is string => !!x),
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
	TG: "Trade Good", VEH: "Vehicle", SHP: "Vehicle", WD: "Wand", $C: "Treasure", $A: "Treasure", $G: "Treasure",
};

function money(copper: number | undefined): string | undefined {
	if (!copper) return undefined;
	if (copper >= 100) return `${+(copper / 100).toFixed(2)} gp`;
	if (copper >= 10) return `${+(copper / 10).toFixed(1)} sp`;
	return `${copper} cp`;
}

export function fivetoolsItem(r: Record<string, unknown>): ItemInfo {
	const typeCode = (str(r.type) ?? "").split("|")[0];
	const rarity = str(r.rarity);
	const attune = r.reqAttune;
	const dmg = [str(r.dmg1), str(r.dmgType)].filter(Boolean).join(" ");
	return {
		name: str(r.name) ?? "?",
		category: r.wondrous ? "Wondrous Item" : ITEM_TYPES[typeCode] ?? (typeCode || undefined),
		rarity: rarity && rarity !== "none" && rarity !== "unknown" ? rarity : undefined,
		attunement: attune === true || typeof attune === "string",
		attunementNote: typeof attune === "string" ? convertTags(attune) : undefined,
		weight: num(r.weight),
		cost: money(num(r.value)),
		damage: dmg || undefined,
		magic: !!(rarity && rarity !== "none"),
		desc: renderEntries(r.entries),
	};
}

/* ---------------- potwory ---------------- */

const SIZES: Record<string, string> = { T: "Tiny", S: "Small", M: "Medium", L: "Large", H: "Huge", G: "Gargantuan" };
const ALIGN: Record<string, string> = { L: "lawful", N: "neutral", C: "chaotic", G: "good", E: "evil", U: "unaligned", A: "any alignment" };

function monsterType(v: unknown): string | undefined {
	if (typeof v === "string") return v;
	if (!isObj(v)) return undefined;
	const base = typeof v.type === "string" ? v.type : isObj(v.type) ? arr(v.type.choose).join(" or ") : undefined;
	const tags = arr(v.tags).map((t) => (typeof t === "string" ? t : isObj(t) ? str(t.tag) : undefined)).filter(Boolean);
	return base ? `${base}${tags.length ? ` (${tags.join(", ")})` : ""}` : undefined;
}

function monsterSpeed(v: unknown): string | undefined {
	if (!isObj(v)) return undefined;
	return ["walk", "burrow", "climb", "fly", "swim"]
		.filter((k) => v[k] !== undefined)
		.map((k) => {
			const s = v[k];
			const n = isObj(s) ? `${s.number} ft.${str(s.condition) ? ` ${s.condition}` : ""}` : `${s} ft.`;
			return k === "walk" ? n : `${k} ${n}${k === "fly" && v.canHover ? " (hover)" : ""}`;
		})
		.join(", ") || undefined;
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

const textList = (v: unknown) =>
	arr(v)
		.map((x) => (typeof x === "string" ? x : isObj(x) ? [arr(x.immune ?? x.resist ?? x.vulnerable).join(", "), str(x.note)].filter(Boolean).join(" ") : ""))
		.filter(Boolean)
		.join(", ") || undefined;

export function fivetoolsMonster(r: Record<string, unknown>): MonsterInfo {
	const s = (k: string) => num(r[k]) ?? 10;
	const ac0 = arr(r.ac)[0];
	const hp = isObj(r.hp) ? r.hp : {};
	const cr = isObj(r.cr) ? str(r.cr.cr) : str(r.cr);
	const senses = [arr(r.senses).join(", "), num(r.passive) !== undefined ? `passive Perception ${r.passive}` : ""].filter(Boolean).join(", ");
	return {
		name: str(r.name) ?? "?",
		size: arr(r.size).map((x) => SIZES[String(x)] ?? x).join(" or ") || undefined,
		type: monsterType(r.type),
		alignment: arr(r.alignment).map((a) => (typeof a === "string" ? ALIGN[a] ?? a : "")).filter(Boolean).join(" ") || undefined,
		ac: isObj(ac0) ? num(ac0.ac) : num(ac0),
		acNote: isObj(ac0) ? arr(ac0.from).map((f) => convertTags(String(f))).join(", ") || undefined : undefined,
		hp: num(hp.average),
		hitDice: str(hp.formula),
		speed: monsterSpeed(r.speed),
		stats: [s("str"), s("dex"), s("con"), s("int"), s("wis"), s("cha")],
		saves: bonusMap(r.save),
		skills: bonusMap(r.skill),
		immunities: textList(r.immune),
		resistances: textList(r.resist),
		vulnerabilities: textList(r.vulnerable),
		conditionImmunities: textList(r.conditionImmune),
		senses: senses || undefined,
		languages: arr(r.languages).join(", ") || undefined,
		cr: crToString(cr),
		traits: namedEntries(r.trait),
		actions: namedEntries(r.action),
		bonusActions: namedEntries(r.bonus),
		reactions: namedEntries(r.reaction),
		legendary: namedEntries(r.legendary),
	};
}

/* ---------------- rozpoznawanie formatu ---------------- */

type Format = "5etools" | "open5e" | "dnd5eapi";

interface Raw {
	format: Format;
	kind: MaterialType;
	obj: Record<string, unknown>;
	source: string;
	sourceName: string;
}

/** Rozpoznaje format i rodzaj pojedynczego wpisu. `hint` to nazwa tablicy, w której leżał. */
export function detect(o: Record<string, unknown>, hint?: MaterialType, fileLabel = "plik"): Raw | null {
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
		return kind ? { format: "dnd5eapi", kind, obj: o, source: "srd-2014", sourceName: "SRD 5.1 (zasady 2014)" } : null;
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

interface Fluff {
	lore?: string;
	images: string[];
}

interface Loaded {
	raws: Raw[];
	fluff: Map<string, Fluff>; // "kind|nazwa|źródło" małymi literami
	index: Map<string, string[]>; // źródło → pliki (z plików index.json)
	names: Map<string, string>; // skrót źródła → pełna nazwa (homebrew _meta)
	warnings: string[];
}

const fluffKey = (kind: MaterialType, name: string, source: string) => `${kind}|${name}|${source}`.toLowerCase();

const isIndex = (j: unknown): j is Record<string, string> =>
	isObj(j) && Object.keys(j).length > 0 && Object.values(j).every((v) => typeof v === "string" && v.endsWith(".json"));

function resolveRelative(base: string, file: string): string {
	if (/^https?:\/\//i.test(file)) return file;
	return base.replace(/[^/]*$/, "") + file;
}

/** Wyciąga wpisy z dowolnej struktury JSON. */
function collect(json: unknown, label: string, out: Loaded, imageBase?: string) {
	const push = (o: unknown, hint?: MaterialType) => {
		if (!isObj(o)) return;
		const raw = detect(o, hint, label);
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
			for (const f of arr(val)) {
				if (!isObj(f) || !str(f.name) || f._copy) continue;
				imageSink = { images: [], base: imageBase };
				const lore = renderEntries(f.entries);
				for (const img of arr(f.images)) renderEntry(img, 0);
				out.fluff.set(fluffKey(fluffKind, f.name as string, str(f.source) ?? label), { lore: lore || undefined, images: imageSink.images });
				imageSink = null;
			}
			continue;
		}
		const hint = ARRAY_KINDS[key];
		if (key === "results" || hint) for (const o of arr(val)) push(o, hint);
	}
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

	async function loadAll(url: string, imageBase?: string, wanted?: Set<string>, onProgress?: (t: string) => void): Promise<Loaded> {
		const out: Loaded = { raws: [], fluff: new Map(), index: new Map(), names: new Map(), warnings: [] };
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
				onProgress?.(`Wczytuję ${file.split("/").pop()}…`);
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
			collect(json, file.split("/").pop()?.replace(/\.json$/i, "") ?? "plik", out, imageBase);
		}
		for (const r of out.raws) if (r.format === "5etools" && out.names.has(r.source)) r.sourceName = out.names.get(r.source)!;
		return out;
	}

	return {
		id: "5etools",
		label: "Pliki JSON (5etools i inne formaty)",
		defaultUrl: "",
		urlHint:
			"Adresy URL, pliki albo foldery w vaulcie, po jednym w linii. Format jest rozpoznawany sam: dane 5etools (także homebrew, pliki fluff z obrazami i index.json), eksporty Open5e i D&D 5e API. Każdy czar, przedmiot i potwór trafi do osobnej notatki.",
		multiline: true,
		materials: ["spell", "item", "monster"],
		licenseNote:
			"Dane 5etools zawierają treści z płatnych podręczników Wizards of the Coast. Wskazuj tylko własne pliki i wybieraj tylko książki, które posiadasz. Plugin sam niczego z 5etools nie pobiera.",

		async listSources(url) {
			const loaded = await loadAll(url);
			const counts = new Map<string, { name: string; n: number; formats: Set<string> }>();
			for (const r of loaded.raws) {
				const c = counts.get(r.source) ?? { name: r.sourceName, n: 0, formats: new Set<string>() };
				c.n++;
				c.formats.add(r.format);
				counts.set(r.source, c);
			}
			const out: SourceInfo[] = [...counts].map(([key, c]) => ({ key, name: c.name, detail: `${c.n} wpisów · ${[...c.formats].join(", ")}` }));
			for (const key of loaded.index.keys()) if (!counts.has(key)) out.push({ key, name: key, detail: "z pliku indeksu" });
			if (!out.length && loaded.warnings.length) throw new Error(loaded.warnings.join("; "));
			return out.sort((a, b) => a.key.localeCompare(b.key));
		},

		async fetch(url, opts): Promise<FetchResult> {
			const wanted = new Set(opts.sources);
			const base = opts.images ? opts.imageBase?.trim() || undefined : undefined;
			const loaded = await loadAll(url, base, wanted, opts.onProgress);
			const warnings = [...loaded.warnings];
			const entries: CompendiumEntry[] = [];
			const seen = new Set<string>();
			let copies = 0;

			for (const r of loaded.raws) {
				if (opts.isCancelled()) break;
				if (!opts.kinds.includes(r.kind) || !wanted.has(r.source)) continue;
				if (r.obj._copy) {
					copies++; // wpisy „kopiuj z innego wpisu” wymagają pełnego silnika 5etools — pomijamy
					continue;
				}
				const id = `${r.kind}|${r.obj.name}|${r.source}`.toLowerCase();
				if (seen.has(id)) continue;
				seen.add(id);
				try {
					entries.push(convert(r, opts.statblocks, opts.images, base, loaded.fluff));
				} catch (e) {
					warnings.push(`${r.obj.name}: ${(e as Error).message}`);
				}
			}
			if (copies) warnings.push(`Pominięto wpisy będące kopiami innych wpisów (_copy): ${copies}`);
			opts.onProgress(`Przygotowano ${entries.length} wpisów`);
			return { entries, warnings };
		},
	};
}

/** Konwertuje rozpoznany wpis odpowiednim konwerterem i dokleja opis oraz obrazy. */
function convert(r: Raw, statblocks: boolean, withImages: boolean, imageBase: string | undefined, fluff: Map<string, Fluff>): CompendiumEntry {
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

	// 5etools
	imageSink = { images: [], base: imageBase };
	try {
		const f = fluff.get(fluffKey(r.kind, o.name as string, r.source));
		const images = withImages ? [...(f?.images ?? [])] : [];
		if (r.kind === "monster" && withImages && imageBase && (o.hasToken || isObj(o.token))) {
			const t = isObj(o.token) ? o.token : o;
			images.push(joinImage(imageBase, `bestiary/tokens/${encodeURIComponent(String(t.source))}/${encodeURIComponent(String(t.name))}.webp`)!);
		}
		const lore = f?.lore;
		if (r.kind === "spell") {
			const info = fivetoolsSpell(o);
			return spellEntry({ ...info, lore, images: [...images, ...(withImages ? imageSink.images : [])] }, r.source, r.sourceName);
		}
		if (r.kind === "item") {
			const info = fivetoolsItem(o);
			return itemEntry({ ...info, lore, images: [...images, ...(withImages ? imageSink.images : [])] }, r.source, r.sourceName);
		}
		const info = fivetoolsMonster(o);
		return monsterEntry({ ...info, lore, images: [...images, ...(withImages ? imageSink.images : [])] }, r.source, r.sourceName, statblocks);
	} finally {
		imageSink = null;
	}
}
