import {
	CompendiumEntry,
	FetchResult,
	Io,
	ItemInfo,
	MaterialType,
	MonsterInfo,
	NamedText,
	Provider,
	SpellInfo,
	arr,
	crToString,
	isObj,
	itemEntry,
	monsterEntry,
	nameOf,
	num,
	pool,
	spellEntry,
	str,
} from "./common";

/*
 * D&D 5e API (5e-bits) — https://www.dnd5eapi.co
 * SRD 5.1 (zasady 2014). Lista zwraca tylko nazwy i adresy, więc każdy wpis
 * pobieramy osobno (kilka zapytań naraz).
 */

const SOURCE_KEY = "srd-2014";
const SOURCE_NAME = "SRD 5.1 (zasady 2014)";
const ENDPOINTS: Record<MaterialType, string[]> = {
	spell: ["spells"],
	item: ["equipment", "magic-items"],
	monster: ["monsters"],
};

const trimBase = (url: string) => url.trim().replace(/\/+$/, "").replace(/\/api(\/2014)?$/, "");
const lines = (v: unknown) => arr(v).map((x) => str(x)).filter((x): x is string => !!x).join("\n\n");
const named = (v: unknown): NamedText[] =>
	arr(v).filter(isObj).map((a) => ({ name: str(a.name) ?? "", desc: str(a.desc) ?? lines(a.desc) }));

export function dndSpell(r: Record<string, unknown>): SpellInfo {
	const level = num(r.level) ?? 0;
	const comps = arr(r.components).map((c) => str(c)).filter(Boolean).join(", ");
	const material = str(r.material);
	const dmg = isObj(r.damage) ? r.damage : {};
	const bySlot = isObj(dmg.damage_at_slot_level) ? dmg.damage_at_slot_level : undefined;
	const byChar = isObj(dmg.damage_at_character_level) ? dmg.damage_at_character_level : undefined;
	const heal = isObj(r.heal_at_slot_level) ? r.heal_at_slot_level : undefined;
	const damage =
		str(bySlot?.[String(level)]) ?? str(byChar?.["1"]) ?? str(heal?.[String(level)])?.replace(/\s*\+\s*MOD/i, "") ??
		(bySlot ? str(Object.values(bySlot)[0]) : undefined);
	return {
		name: str(r.name) ?? "?",
		level,
		school: nameOf(r.school),
		castingTime: str(r.casting_time),
		range: str(r.range),
		components: comps ? `${comps}${material ? ` (${material})` : ""}` : undefined,
		duration: str(r.duration),
		concentration: r.concentration === true,
		ritual: r.ritual === true,
		classes: arr(r.classes).map(nameOf).filter((x): x is string => !!x),
		damage,
		desc: lines(r.desc),
		higherLevel: lines(r.higher_level) || undefined,
	};
}

export function dndItem(r: Record<string, unknown>): ItemInfo {
	const desc = arr(r.desc).map((x) => str(x)).filter((x): x is string => !!x);
	const cost = isObj(r.cost) ? `${r.cost.quantity} ${str(r.cost.unit) ?? "gp"}` : undefined;
	const dmg = isObj(r.damage) ? r.damage : undefined;
	const rarity = nameOf(r.rarity);
	const magic = !!rarity || /magic/i.test(str(r.url) ?? "");
	// W magicznych przedmiotach pierwsza linia opisu to np. "Weapon (any sword), rare (requires attunement)".
	const attune = desc.length && /requires attunement/i.test(desc[0]);
	return {
		name: str(r.name) ?? "?",
		category: nameOf(r.equipment_category),
		rarity,
		attunement: !!attune,
		weight: num(r.weight),
		cost,
		damage: dmg ? [str(dmg.damage_dice), nameOf(dmg.damage_type)].filter(Boolean).join(" ") : undefined,
		magic,
		desc: (magic && desc.length > 1 ? desc.slice(1) : desc).join("\n\n"),
	};
}

export function dndMonster(r: Record<string, unknown>): MonsterInfo {
	const s = (k: string) => num(r[k]) ?? 10;
	const ac = arr(r.armor_class).find(isObj);
	const speed = isObj(r.speed)
		? Object.entries(r.speed)
				.map(([k, v]) => (k === "walk" ? String(v) : k === "hover" ? "" : `${k} ${v}`))
				.filter(Boolean)
				.join(", ")
		: undefined;
	const senses = isObj(r.senses)
		? Object.entries(r.senses)
				.map(([k, v]) => `${k.replace(/_/g, " ").replace("passive perception", "passive Perception")} ${v}`)
				.join(", ")
		: undefined;
	const saves: Record<string, number> = {};
	const skills: Record<string, number> = {};
	for (const p of arr(r.proficiencies)) {
		if (!isObj(p) || !isObj(p.proficiency)) continue;
		const idx = str(p.proficiency.index) ?? "";
		const v = num(p.value) ?? 0;
		if (idx.startsWith("saving-throw-")) saves[idx.slice(13)] = v;
		else if (idx.startsWith("skill-")) skills[idx.slice(6).replace(/-/g, "_")] = v;
	}
	const list = (v: unknown) => arr(v).map((x) => nameOf(x)).filter(Boolean).join(", ") || undefined;
	return {
		name: str(r.name) ?? "?",
		size: str(r.size),
		type: [str(r.type), str(r.subtype) && `(${r.subtype})`].filter(Boolean).join(" ") || undefined,
		alignment: str(r.alignment),
		ac: ac ? num(ac.value) : undefined,
		acNote: ac && str(ac.type) !== "dex" ? str(ac.type) : undefined,
		hp: num(r.hit_points),
		hitDice: str(r.hit_points_roll) ?? str(r.hit_dice),
		speed,
		stats: [s("strength"), s("dexterity"), s("constitution"), s("intelligence"), s("wisdom"), s("charisma")],
		saves: Object.keys(saves).length ? saves : undefined,
		skills: Object.keys(skills).length ? skills : undefined,
		immunities: list(r.damage_immunities),
		resistances: list(r.damage_resistances),
		vulnerabilities: list(r.damage_vulnerabilities),
		conditionImmunities: list(r.condition_immunities),
		senses,
		languages: str(r.languages),
		cr: crToString(num(r.challenge_rating)),
		xp: num(r.xp),
		traits: named(r.special_abilities),
		actions: named(r.actions),
		bonusActions: named(r.bonus_actions),
		reactions: named(r.reactions),
		legendary: named(r.legendary_actions),
	};
}

/**
 * Obraz z D&D 5e API: pole `image` (ścieżka względem serwera), a dla potworów bez tego pola
 * adres /api/2014/monsters/<index>.png. Brakujący obraz to po prostu nieudane pobranie przy zapisie.
 */
export function dndImage(r: Record<string, unknown>, base: string, endpoint: string): string | undefined {
	const img = str(r.image);
	if (img) return /^https?:\/\//i.test(img) ? img : `${base}${img.startsWith("/") ? "" : "/"}${img}`;
	if (endpoint === "monsters" && str(r.index)) return `${base}/api/2014/monsters/${r.index}.png`;
	return undefined;
}

export function createDnd5eApi(io: Io): Provider {
	return {
		id: "dnd5eapi",
		label: "D&D 5e API (dnd5eapi.co)",
		defaultUrl: "https://www.dnd5eapi.co",
		urlHint: "Adres D&D 5e API. Pobieranie trwa dłużej, bo każdy wpis to osobne zapytanie.",
		multiline: false,
		materials: ["spell", "item", "monster"],
		licenseNote: "Treść SRD 5.1 (zasady 2014) od Wizards of the Coast, udostępniona na licencji Creative Commons (CC-BY-4.0).",

		async listSources() {
			return [{ key: SOURCE_KEY, name: SOURCE_NAME, detail: "Wizards of the Coast · CC-BY-4.0" }];
		},

		async fetch(url, opts): Promise<FetchResult> {
			const base = trimBase(url);
			const entries: CompendiumEntry[] = [];
			const warnings: string[] = [];
			if (!opts.sources.includes(SOURCE_KEY)) return { entries, warnings };
			for (const kind of opts.kinds) {
				for (const ep of ENDPOINTS[kind]) {
					if (opts.isCancelled()) break;
					let index: unknown;
					try {
						index = await io.getJson(`${base}/api/2014/${ep}`);
					} catch (e) {
						warnings.push(`${ep}: ${(e as Error).message}`);
						continue;
					}
					const refs = arr(isObj(index) ? index.results : undefined).filter(isObj);
					let done = 0;
					const details = await pool(
						refs,
						6,
						async (ref) => {
							try {
								const d = await io.getJson(`${base}${str(ref.url) ?? `/api/2014/${ep}/${ref.index}`}`);
								return isObj(d) ? { index: ref.index, ...d } : undefined; // index z listy, gdyby szczegóły go nie miały
							} catch (e) {
								warnings.push(`${str(ref.name)}: ${(e as Error).message}`);
								return undefined;
							} finally {
								opts.onProgress(`${ep}: ${++done} / ${refs.length}`);
							}
						},
						opts.isCancelled
					);
					for (const d of details) {
						if (!d) continue;
						const img = opts.images ? dndImage(d, base, ep) : undefined;
						const images = img ? [img] : [];
						if (kind === "spell") entries.push(spellEntry({ ...dndSpell(d), images }, SOURCE_KEY, SOURCE_NAME));
						else if (kind === "item") entries.push(itemEntry({ ...dndItem(d), images }, SOURCE_KEY, SOURCE_NAME));
						else entries.push(monsterEntry({ ...dndMonster(d), images }, SOURCE_KEY, SOURCE_NAME, opts.statblocks));
					}
				}
			}
			return { entries, warnings };
		},
	};
}
