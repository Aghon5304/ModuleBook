import {
	FetchOptions,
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
	firstDice,
	isObj,
	itemEntry,
	monsterEntry,
	nameOf,
	num,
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
