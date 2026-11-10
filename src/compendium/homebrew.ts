/*
 * Kreator homebrew — logika bez zależności od Obsidiana (testowalna w Node).
 * Formularz zamienia się w CompendiumEntry tymi samymi funkcjami co import (spellEntry, itemEntry,
 * monsterEntry), więc notatki homebrew mają dokładnie ten sam format co pobrane z API/plików.
 */
import {
	CompendiumEntry,
	findGenerated,
	MaterialType,
	NamedText,
	arr,
	crToString,
	isObj,
	itemEntry,
	monsterEntry,
	num,
	spellEntry,
	str,
} from "./common";

export const HOMEBREW_TAG = "compendium/homebrew";

export interface HomebrewForm {
	kind: MaterialType;
	name: string;
	source: string;
	aliases: string; // oddzielone przecinkami
	desc: string;
	lore: string;
	image: string; // URL albo ścieżka w vaulcie
	// czar
	level: number;
	school: string;
	castingTime: string;
	range: string;
	verbal: boolean;
	somatic: boolean;
	material: boolean;
	materialText: string;
	duration: string;
	concentration: boolean;
	ritual: boolean;
	classes: string; // oddzielone przecinkami
	damage: string;
	higherLevel: string;
	// przedmiot
	category: string;
	rarity: string;
	attunement: boolean;
	attunementNote: string;
	weight: string;
	cost: string;
	magic: boolean;
	// potwór
	size: string;
	type: string;
	alignment: string;
	ac: string;
	acNote: string;
	hp: string;
	hitDice: string;
	speed: string;
	stats: [number, number, number, number, number, number];
	saves: string; // "dex +4, wis +5"
	skills: string; // "perception +9, stealth +4"
	senses: string;
	languages: string;
	cr: string;
	traits: string; // akapity „Nazwa. Opis”, oddzielone pustą linią
	actions: string;
	bonusActions: string;
	reactions: string;
	legendary: string;
}

export function emptyForm(kind: MaterialType, source: string): HomebrewForm {
	return {
		kind, name: "", source, aliases: "", desc: "", lore: "", image: "",
		level: 1, school: "", castingTime: "1 action", range: "", verbal: true, somatic: true, material: false, materialText: "",
		duration: "Instantaneous", concentration: false, ritual: false, classes: "", damage: "", higherLevel: "",
		category: "", rarity: "", attunement: false, attunementNote: "", weight: "", cost: "", magic: false,
		size: "Medium", type: "", alignment: "", ac: "", acNote: "", hp: "", hitDice: "", speed: "30 ft.",
		stats: [10, 10, 10, 10, 10, 10], saves: "", skills: "", senses: "", languages: "", cr: "",
		traits: "", actions: "", bonusActions: "", reactions: "", legendary: "",
	};
}

/* ---------------- podpowiedzi (wartości jak w SRD, po angielsku — jak w danych z importu) ---------------- */

export const DEFAULT_SUGGESTIONS: Record<string, string[]> = {
	school: ["Abjuration", "Conjuration", "Divination", "Enchantment", "Evocation", "Illusion", "Necromancy", "Transmutation"],
	casting_time: ["1 action", "1 bonus action", "1 reaction", "1 minute", "10 minutes", "1 hour", "8 hours", "12 hours", "24 hours"],
	range: ["Self", "Touch", "5 feet", "10 feet", "30 feet", "60 feet", "90 feet", "120 feet", "150 feet", "300 feet", "1 mile", "Sight", "Unlimited", "Self (15-foot cone)", "Self (30-foot cone)", "Self (60-foot line)", "Self (10-foot radius)"],
	duration: ["Instantaneous", "1 round", "Concentration, up to 1 minute", "Concentration, up to 10 minutes", "Concentration, up to 1 hour", "1 minute", "10 minutes", "1 hour", "8 hours", "24 hours", "7 days", "Until dispelled", "Special"],
	classes: ["Artificer", "Bard", "Cleric", "Druid", "Paladin", "Ranger", "Sorcerer", "Warlock", "Wizard"],
	rarity: ["Common", "Uncommon", "Rare", "Very Rare", "Legendary", "Artifact", "Varies"],
	category: ["Weapon", "Armor", "Shield", "Adventuring Gear", "Ammunition", "Potion", "Ring", "Rod", "Scroll", "Staff", "Wand", "Wondrous Item", "Tools", "Spellcasting Focus", "Treasure"],
	size: ["Tiny", "Small", "Medium", "Large", "Huge", "Gargantuan"],
	type: ["Aberration", "Beast", "Celestial", "Construct", "Dragon", "Elemental", "Fey", "Fiend", "Giant", "Humanoid", "Monstrosity", "Ooze", "Plant", "Undead"],
	alignment: ["lawful good", "neutral good", "chaotic good", "lawful neutral", "neutral", "chaotic neutral", "lawful evil", "neutral evil", "chaotic evil", "unaligned", "any alignment"],
	cr: ["0", "1/8", "1/4", "1/2", ...Array.from({ length: 30 }, (_, i) => String(i + 1))],
	damage_type: ["acid", "bludgeoning", "cold", "fire", "force", "lightning", "necrotic", "piercing", "poison", "psychic", "radiant", "slashing", "thunder"],
};

/** Podpowiedzi dla pola: wartości SRD + wartości już obecne w kompendium (bez duplikatów, bez wielkości liter). */
export function suggestionsFor(key: string, fms: Record<string, unknown>[]): string[] {
	const seen = new Map<string, string>();
	const add = (v: unknown) => {
		if (typeof v !== "string" || !v.trim()) return;
		const k = v.trim().toLowerCase();
		if (!seen.has(k)) seen.set(k, v.trim());
	};
	for (const v of DEFAULT_SUGGESTIONS[key] ?? []) add(v);
	for (const fm of fms) {
		const v = fm[key];
		if (Array.isArray(v)) v.forEach(add);
		else add(v);
	}
	return [...seen.values()];
}

/** Dopasowanie podpowiedzi do wpisanego tekstu: najpierw początki słów, potem dowolne miejsce. */
export function filterSuggestions(all: string[], query: string, limit = 30): string[] {
	const q = query.trim().toLowerCase();
	if (!q) return all.slice(0, limit);
	const starts = all.filter((v) => v.toLowerCase().startsWith(q));
	const words = all.filter((v) => !starts.includes(v) && v.toLowerCase().split(/[\s,(/-]+/).some((w) => w.startsWith(q)));
	const rest = all.filter((v) => !starts.includes(v) && !words.includes(v) && v.toLowerCase().includes(q));
	return [...starts, ...words, ...rest].slice(0, limit);
}

/* ---------------- formularz → wpis ---------------- */

const list = (s: string) => s.split(",").map((x) => x.trim()).filter(Boolean);

/** Akapity „Nazwa. Opis” (oddzielone pustą linią) → lista cech/akcji. */
export function parseNamedBlocks(text: string): NamedText[] {
	return text
		.split(/\n\s*\n/)
		.map((p) => p.trim())
		.filter(Boolean)
		.map((p) => {
			const m = p.match(/^\*{0,3}([^.\n]{1,80}?)\.\*{0,3}\s+([\s\S]+)$/);
			return m ? { name: m[1].trim(), desc: m[2].trim() } : { name: "", desc: p };
		});
}

export const formatNamedBlocks = (items: NamedText[]) => items.map((t) => (t.name ? `${t.name}. ${t.desc}` : t.desc)).join("\n\n");

/** "dex +4, wis +5" → { dex: 4, wis: 5 } */
export function parseBonuses(text: string): Record<string, number> | undefined {
	const out: Record<string, number> = {};
	for (const m of text.matchAll(/([A-Za-z][A-Za-z _]*?)\s*([+-]\s*\d+)/g)) out[m[1].trim().toLowerCase().replace(/\s+/g, "_")] = parseInt(m[2].replace(/\s+/g, ""), 10);
	return Object.keys(out).length ? out : undefined;
}

export const formatBonuses = (r: unknown) =>
	isObj(r) ? Object.entries(r).filter(([, v]) => typeof v === "number").map(([k, v]) => `${k.replace(/_/g, " ")} ${(v as number) >= 0 ? "+" : ""}${v}`).join(", ") : "";

export function validateForm(f: HomebrewForm): string[] {
	const errors: string[] = [];
	if (!f.name.trim()) errors.push("Enter a name.");
	if (!f.source.trim()) errors.push("Enter a source (e.g. your campaign name).");
	if (f.kind === "spell" && (f.level < 0 || f.level > 9)) errors.push("Spell level must be between 0 and 9.");
	if (f.kind === "monster" && f.stats.some((s) => !Number.isFinite(s) || s < 1 || s > 30)) errors.push("Ability scores must be between 1 and 30.");
	return errors;
}

/** Formularz → wpis kompendium (ten sam format co import) z oznaczeniem homebrew. */
export function formToEntry(f: HomebrewForm, statblocks: boolean): CompendiumEntry {
	const name = f.name.trim();
	const source = f.source.trim();
	const images = f.image.trim() ? [f.image.trim()] : [];
	const lore = f.lore.trim() || undefined;
	let entry: CompendiumEntry;
	if (f.kind === "spell") {
		const comps = [f.verbal && "V", f.somatic && "S", f.material && "M"].filter(Boolean).join(", ");
		entry = spellEntry(
			{
				name,
				level: f.level,
				school: f.school.trim() || undefined,
				castingTime: f.castingTime.trim() || undefined,
				range: f.range.trim() || undefined,
				components: comps ? `${comps}${f.material && f.materialText.trim() ? ` (${f.materialText.trim()})` : ""}` : undefined,
				duration: f.duration.trim() || undefined,
				concentration: f.concentration,
				ritual: f.ritual,
				classes: list(f.classes),
				damage: f.damage.trim() || undefined,
				desc: f.desc.trim(),
				higherLevel: f.higherLevel.trim() || undefined,
				lore,
				images,
			},
			source,
			source
		);
	} else if (f.kind === "item") {
		const weight = num(f.weight.replace(",", "."));
		entry = itemEntry(
			{
				name,
				category: f.category.trim() || undefined,
				rarity: f.rarity.trim() || undefined,
				attunement: f.attunement,
				attunementNote: f.attunementNote.trim() || undefined,
				weight: weight && weight > 0 ? weight : undefined,
				cost: f.cost.trim() || undefined,
				damage: f.damage.trim() || undefined,
				magic: f.magic,
				desc: f.desc.trim(),
				lore,
				images,
			},
			source,
			source
		);
	} else {
		const cr = f.cr.trim() || undefined;
		entry = monsterEntry(
			{
				name,
				size: f.size.trim() || undefined,
				type: f.type.trim() || undefined,
				alignment: f.alignment.trim() || undefined,
				ac: num(f.ac),
				acNote: f.acNote.trim() || undefined,
				hp: num(f.hp),
				hitDice: f.hitDice.trim() || undefined,
				speed: f.speed.trim() || undefined,
				stats: f.stats,
				saves: parseBonuses(f.saves),
				skills: parseBonuses(f.skills),
				senses: f.senses.trim() || undefined,
				languages: f.languages.trim() || undefined,
				cr: cr ? crToString(cr) : undefined,
				traits: parseNamedBlocks(f.traits),
				actions: parseNamedBlocks(f.actions),
				bonusActions: parseNamedBlocks(f.bonusActions),
				reactions: parseNamedBlocks(f.reactions),
				legendary: parseNamedBlocks(f.legendary),
				lore,
				images,
			},
			source,
			source,
			statblocks
		);
		// monsterEntry nie ma pola desc — opis wstawiamy przed sekcjami (Cechy, Akcje…) albo przed źródłem
		const desc = f.desc.trim();
		if (desc) {
			const at = [entry.body.indexOf("\n\n### "), entry.body.indexOf("\n\n## Description"), entry.body.lastIndexOf("\n\n*Source: ")].filter((i) => i !== -1);
			const pos = Math.min(...at);
			entry = { ...entry, body: `${entry.body.slice(0, pos)}\n\n${desc}${entry.body.slice(pos)}` };
		}
	}
	const aliases = [...new Set([...(entry.fm.aliases as string[]), ...list(f.aliases)])];
	const tags = [...new Set([...(entry.fm.tags as string[]), HOMEBREW_TAG])];
	return { ...entry, fm: { ...entry.fm, aliases, tags, homebrew: true } };
}

/* ---------------- istniejąca notatka → formularz ---------------- */

/** Wyciąga część generowaną (między znacznikami) z treści notatki. */
export function generatedPart(noteText: string): string {
	const g = findGenerated(noteText);
	return g ? noteText.slice(g.bodyStart, g.bodyEnd).trim() : "";
}

// Nagłówki sekcji — obecne angielskie i dawne polskie (notatki sprzed tłumaczenia)
const SECTION_FIELDS: Record<string, keyof HomebrewForm> = {
	"### Traits": "traits",
	"### Actions": "actions",
	"### Bonus Actions": "bonusActions",
	"### Reactions": "reactions",
	"### Legendary Actions": "legendary",
	"## Description": "lore",
	"### Cechy": "traits",
	"### Akcje": "actions",
	"### Akcje dodatkowe": "bonusActions",
	"### Reakcje": "reactions",
	"### Akcje legendarne": "legendary",
	"## Opis": "lore",
};

/**
 * Wypełnia formularz danymi istniejącego wpisu: pola z frontmattera, opis i sekcje z części generowanej.
 * Działa dla notatek z importu i z kreatora. Wpis spoza homebrew dostaje źródło `defaultSource`
 * (powstaje nowa wersja homebrew), wpis homebrew zachowuje swoje źródło (edycja).
 */
export function entryToForm(kind: MaterialType, fm: Record<string, unknown>, generated: string, defaultSource: string): HomebrewForm {
	const f = emptyForm(kind, fm.homebrew === true ? str(fm.source) ?? defaultSource : defaultSource);
	const s = (k: string) => str(fm[k]) ?? "";
	f.name = s("name");
	f.aliases = arr(fm.aliases).filter((a): a is string => typeof a === "string" && a !== f.name).join(", ");
	const img = str(fm.image);
	f.image = img ? img.replace(/^\[\[|\]\]$/g, "") : "";

	if (kind === "spell") {
		f.level = num(fm.level) ?? 0;
		f.school = s("school");
		f.castingTime = s("casting_time");
		f.range = s("range");
		f.duration = s("duration");
		f.concentration = fm.concentration === true;
		f.ritual = fm.ritual === true;
		f.classes = arr(fm.classes).filter((c) => typeof c === "string").join(", ");
		f.damage = s("damage");
		const comps = s("components");
		f.verbal = /\bV\b/.test(comps.split("(")[0]);
		f.somatic = /\bS\b/.test(comps.split("(")[0]);
		f.material = /\bM\b/.test(comps.split("(")[0]);
		f.materialText = comps.match(/\((.*)\)\s*$/)?.[1] ?? "";
	} else if (kind === "item") {
		f.category = s("category");
		f.rarity = s("rarity");
		f.attunement = fm.attunement === true;
		f.weight = num(fm.weight) !== undefined ? String(fm.weight) : "";
		f.cost = s("cost");
		f.damage = s("damage");
		f.magic = fm.magic === true;
	} else {
		f.size = s("size");
		f.type = s("type");
		f.alignment = s("alignment");
		f.ac = num(fm.ac) !== undefined ? String(fm.ac) : "";
		f.hp = num(fm.hp) !== undefined ? String(fm.hp) : "";
		f.hitDice = s("hit_dice");
		f.cr = fm.cr !== undefined ? String(fm.cr) : "";
		f.speed = s("speed");
		const st = arr(fm.stats).map((x) => num(x));
		if (st.length === 6 && st.every((x) => x !== undefined)) f.stats = st as HomebrewForm["stats"];
		f.saves = formatBonuses(fm.saves);
		f.skills = formatBonuses(fm.skills);
		f.senses = s("senses");
		f.languages = s("languages");
	}

	// Część generowana: akapity opisu i sekcje
	const body = generated.replace(/```statblock\n[\s\S]*?\n```/, "");
	const chunks = body.split(/\n\s*\n/).map((c) => c.trim()).filter(Boolean);
	const desc: string[] = [];
	let section: keyof HomebrewForm | null = null;
	const sectionText: Partial<Record<keyof HomebrewForm, string[]>> = {};
	for (const c of chunks) {
		if (SECTION_FIELDS[c]) {
			section = SECTION_FIELDS[c];
			continue;
		}
		if (c.startsWith("# ") || c.startsWith("![[") || c.startsWith("![") || c.startsWith("|") || /^\*(Source|Źródło): .*\*$/.test(c) || /^\*(Classes|Klasy): .*\*$/.test(c)) continue;
		if (/^\*[^*].*\*$/.test(c) && !c.includes("\n")) continue; // linia z poziomem/rodzajem
		// Linia faktów przedmiotu (angielskie i dawne polskie etykiety)
		if (/^\*\*(AC|Damage|Range|Properties|Mastery|Requirements|Weight|Cost|KP|Waga|Cena|Obrażenia|Zasięg|Właściwości|Mistrzostwo|Wymagania):\*\*/.test(c)) {
			if (kind === "item") {
				const note = c.match(/\*\*(?:Cost|Cena):\*\* ([^·]+)/);
				if (note && !f.cost) f.cost = note[1].trim();
			}
			continue;
		}
		if (
			/^\*\*(AC|HP|Speed|Initiative|KP|Szybkość|Inicjatywa)\*\*/.test(c) ||
			/^\*\*(Saving Throws|Skills|Vulnerabilities|Resistances|Immunities|Senses|Languages|Challenge|Rzuty obronne|Umiejętności|Podatności|Odporności|Niewrażliwość|Zmysły|Języki|Wyzwanie)\*\*/.test(c)
		)
			continue;
		const higher = c.match(/^\*\*(?:At Higher Levels|Na wyższych poziomach)\.\*\* /);
		if (higher) {
			f.higherLevel = c.slice(higher[0].length);
			continue;
		}
		if (section) {
			(sectionText[section] ??= []).push(c);
			continue;
		}
		desc.push(c);
	}
	f.desc = desc.join("\n\n");
	for (const [key, parts] of Object.entries(sectionText) as [keyof HomebrewForm, string[]][]) {
		const text = parts.join("\n\n");
		if (key === "lore") f.lore = text;
		else (f as unknown as Record<string, string>)[key] = formatNamedBlocks(parseNamedBlocks(text.replace(/\*{3}([^*]+?)\.\*{3}/g, "$1.")));
	}
	// Atunement: notatka w linii rodzaju przedmiotu „wymaga dostrojenia (…)”
	const attune = generated.match(/(?:requires attunement|wymaga dostrojenia) \(([^)]*)\)/i);
	if (attune) f.attunementNote = attune[1];
	return f;
}
