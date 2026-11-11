import type { Ability, Attack, CharacterData, CharacterState, Feature, InventoryItem, RestKind, RollMode, ShortRestInput, Spell } from "./types";

export const ABILITIES: Ability[] = ["str", "dex", "con", "int", "wis", "cha"];

export const ABILITY_LABELS: Record<Ability, string> = {
	str: "STR",
	dex: "DEX",
	con: "CON",
	int: "INT",
	wis: "WIS",
	cha: "CHA",
};

export const SKILLS: Record<string, { label: string; ability: Ability }> = {
	acrobatics: { label: "Acrobatics", ability: "dex" },
	animal_handling: { label: "Animal Handling", ability: "wis" },
	arcana: { label: "Arcana", ability: "int" },
	athletics: { label: "Athletics", ability: "str" },
	deception: { label: "Deception", ability: "cha" },
	history: { label: "History", ability: "int" },
	insight: { label: "Insight", ability: "wis" },
	intimidation: { label: "Intimidation", ability: "cha" },
	investigation: { label: "Investigation", ability: "int" },
	medicine: { label: "Medicine", ability: "wis" },
	nature: { label: "Nature", ability: "int" },
	perception: { label: "Perception", ability: "wis" },
	performance: { label: "Performance", ability: "cha" },
	persuasion: { label: "Persuasion", ability: "cha" },
	religion: { label: "Religion", ability: "int" },
	sleight_of_hand: { label: "Sleight of Hand", ability: "dex" },
	stealth: { label: "Stealth", ability: "dex" },
	survival: { label: "Survival", ability: "wis" },
};

export const modifier = (score: number) => Math.floor((score - 10) / 2);
export const fmt = (n: number) => (n >= 0 ? `+${n}` : `${n}`);
export const proficiencyBonus = (level: number) => Math.ceil(Math.max(1, level) / 4) + 1;

export function normalizeStats(raw: CharacterData["stats"]): Record<Ability, number> {
	const out: Record<Ability, number> = { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 };
	if (Array.isArray(raw)) {
		ABILITIES.forEach((a, i) => {
			if (typeof raw[i] === "number") out[a] = raw[i];
		});
	} else if (raw) {
		for (const a of ABILITIES) {
			const v = raw[a];
			if (typeof v === "number") out[a] = v;
		}
	}
	return out;
}

export function abilityMods(data: CharacterData): Record<Ability, number> {
	const stats = normalizeStats(data.stats);
	return Object.fromEntries(ABILITIES.map((a) => [a, modifier(stats[a])])) as Record<Ability, number>;
}

export function initiativeBonus(data: CharacterData): number {
	return abilityMods(data).dex + (data.initiative_bonus ?? 0);
}

/* ---------- PW ---------- */

/**
 * Maksimum PW. Bez `state` — wartość z bloku; ze `state` — z tymczasową zmianą
 * (`temp_max_hp`, np. +5 z Aid albo −7 z wyssania życia), nigdy poniżej 0.
 */
export function maxHp(data: CharacterData, state?: CharacterState): number {
	const base = data.hp_max ?? data.hp ?? 0;
	return Math.max(0, base + (state?.temp_max_hp ?? 0));
}

/** Aktualne PW, przycięte do maksimum (po obniżeniu maksimum PW nie mogą być wyżej). */
export function currentHp(data: CharacterData, state: CharacterState): number {
	const max = maxHp(data, state);
	const hp = state.hp ?? data.hp ?? max;
	return max > 0 ? Math.min(hp, max) : hp;
}

/**
 * Obrażenia (ujemne `delta`) najpierw zbijają PW tymczasowe, dopiero reszta schodzi z PW.
 * Leczenie nie dodaje PW tymczasowych. Zmienia `s` w miejscu.
 */
export function applyHpChange(s: CharacterState, delta: number, current: number, max: number): void {
	let d = delta;
	if (d < 0 && s.temp_hp) {
		const absorbed = Math.min(s.temp_hp, -d);
		const left = s.temp_hp - absorbed;
		if (left) s.temp_hp = left;
		else delete s.temp_hp;
		d += absorbed;
	}
	s.hp = Math.max(0, Math.min(max, current + d));
}

/* ---------- kości wytrzymałości i odpoczynki ---------- */

/** Liczba kości wytrzymałości: z `hit_dice` (np. "3d8" → 3), a bez niego z poziomu. */
export function hitDiceTotal(data: CharacterData): number {
	const m = data.hit_dice?.match(/^\s*(\d+)/);
	return m ? parseInt(m[1], 10) : data.level ?? 1;
}

/** Rodzaj kości wytrzymałości ("3d8" → 8), gdy jest podany. */
export function hitDieType(data: CharacterData): number | undefined {
	const m = data.hit_dice?.match(/[dk](\d+)/i);
	return m ? parseInt(m[1], 10) : undefined;
}

/** Czy coś z danym `recharge` odnawia się przy tym odpoczynku. Długi odnawia też to, co krótki. */
export const recharges = (recharge: RestKind | undefined, rest: RestKind): boolean =>
	recharge === "short" || (rest === "long" && recharge === "long");

const featureObjects = (data: CharacterData) =>
	[...(data.features ?? []), ...(data.feats ?? [])].filter((f): f is Exclude<Feature, string> => typeof f === "object" && !!f);

/** Czyści zużycia zdolności i własnych liczników z pasującym `recharge`. */
function resetByRecharge(s: CharacterState, data: CharacterData, rest: RestKind) {
	if (s.uses) {
		for (const f of featureObjects(data)) if (recharges(f.recharge, rest)) delete s.uses[f.name];
		if (!Object.keys(s.uses).length) delete s.uses;
	}
	if (s.custom) {
		for (const f of data.custom ?? []) if (f.type === "counter" && recharges(f.recharge, rest)) delete s.custom[f.id];
		if (!Object.keys(s.custom).length) delete s.custom;
	}
}

/**
 * Krótki odpoczynek (zmienia `s` w miejscu). Plugin nie rzuca kośćmi: gracz wydaje kości
 * wytrzymałości, rzuca przy stole i wpisuje sumę jako `healed`.
 * Zwraca, ile kości faktycznie wydano (nie więcej, niż zostało).
 */
export function applyShortRest(s: CharacterState, data: CharacterData, input: ShortRestInput): number {
	const used = s.hit_dice_used ?? 0;
	const spent = Math.max(0, Math.min(Math.floor(input.hitDice) || 0, hitDiceTotal(data) - used));
	if (spent) s.hit_dice_used = used + spent;
	if (input.healed > 0) s.hp = Math.min(maxHp(data, s), currentHp(data, s) + Math.floor(input.healed));
	resetByRecharge(s, data, "short");
	if (data.spellcasting?.recharge === "short") delete s.slots_used;
	return spent;
}

/**
 * Długi odpoczynek (zmienia `s` w miejscu): kończy tymczasową zmianę maksimum PW, pełne PW,
 * sloty, wszystkie użycia zdolności, własne liczniki z `recharge`, połowa kości wytrzymałości
 * (co najmniej 1), reset rzutów przeciw śmierci i PW tymczasowych.
 */
export function applyLongRest(s: CharacterState, data: CharacterData): void {
	delete s.temp_max_hp;
	s.hp = maxHp(data);
	delete s.slots_used;
	delete s.temp_hp;
	delete s.death;
	delete s.uses; // zdolności bez `recharge` odnawia tylko długi odpoczynek
	resetByRecharge(s, data, "long");
	if (s.hit_dice_used) {
		const back = Math.max(1, Math.floor(hitDiceTotal(data) / 2));
		const left = Math.max(0, s.hit_dice_used - back);
		if (left) s.hit_dice_used = left;
		else delete s.hit_dice_used;
	}
}

/* ---------- rzuty ---------- */

/** Rzut w formacie "NkM+X" / "NdM+X" (np. "2d6+3", "1k8-1", "d20"). */
export function rollFormula(formula: string): { total: number; detail: string } | null {
	const m = formula.replace(/\s+/g, "").match(/^(\d*)[dk](\d+)([+-]\d+)?$/i);
	if (!m) {
		const flat = formula.trim().match(/^\d+$/);
		return flat ? { total: parseInt(flat[0], 10), detail: "" } : null;
	}
	const count = Math.min(parseInt(m[1] || "1", 10), 100);
	const sides = parseInt(m[2], 10);
	const flat = parseInt(m[3] || "0", 10);
	if (sides < 1) return null;
	const rolls = Array.from({ length: count }, () => 1 + Math.floor(Math.random() * sides));
	const total = rolls.reduce((s, r) => s + r, 0) + flat;
	return { total, detail: `[${rolls.join(", ")}]${flat ? ` ${fmt(flat)}` : ""}` };
}

export function d20(mode: RollMode): { value: number; detail: string } {
	const a = 1 + Math.floor(Math.random() * 20);
	if (mode === "normal") return { value: a, detail: `d20=${a}` };
	const b = 1 + Math.floor(Math.random() * 20);
	const value = mode === "adv" ? Math.max(a, b) : Math.min(a, b);
	return { value, detail: `${mode === "adv" ? "advantage" : "disadvantage"} [${a}, ${b}]` };
}

export const ROLL_MODE_LABELS: Record<RollMode, string> = {
	normal: "Normal roll",
	adv: "Advantage",
	dis: "Disadvantage",
};

export const nextRollMode = (m: RollMode): RollMode => (m === "normal" ? "adv" : m === "adv" ? "dis" : "normal");

/** Kolejny stan biegłości: brak → biegłość → expertise → brak. */
export function cycleSkill(data: CharacterData, key: string): CharacterData {
	const skills = new Set(data.skills ?? []);
	const expertise = new Set(data.expertise ?? []);
	if (expertise.has(key)) {
		expertise.delete(key);
		skills.delete(key);
	} else if (skills.has(key)) {
		expertise.add(key);
	} else {
		skills.add(key);
	}
	return { ...data, skills: [...skills], expertise: [...expertise] };
}

export function toggleSave(data: CharacterData, a: Ability): CharacterData {
	const saves = new Set(data.saves ?? []);
	if (saves.has(a)) saves.delete(a);
	else saves.add(a);
	return { ...data, saves: ABILITIES.filter((x) => saves.has(x)) };
}

/** Kliknięcie i-tej kratki slotu: zaznacza do niej włącznie albo odznacza od niej. */
export function toggleSlot(used: number, index: number): number {
	return index < used ? index : index + 1;
}

/** Czysta nazwa czaru (bez [[ ]] i aliasu) — używana jako klucz przygotowania. */
export function spellKey(name: string): string {
	const m = name.match(/^\[\[([^\]|#]+)(?:[#|][^\]]*)?\]\]$/);
	return (m ? m[1] : name).trim();
}

export function sortCombatants<T extends { initiative: number | null; initBonus: number; name: string }>(list: T[]): T[] {
	return [...list].sort(
		(a, b) =>
			(b.initiative ?? -Infinity) - (a.initiative ?? -Infinity) ||
			b.initBonus - a.initBonus ||
			a.name.localeCompare(b.name, "en")
	);
}

/** Pozycja czaru może być samą nazwą — zamieniamy ją na obiekt. */
export const normalizeSpell = (s: Spell | string): Spell => (typeof s === "string" ? { name: s } : s);

export const normalizeItem = (i: InventoryItem | string): InventoryItem => (typeof i === "string" ? { name: i } : i);

const sameName = (a: string, b: string) => spellKey(a).toLowerCase() === spellKey(b).toLowerCase();

/**
 * Dodaje czar do listy (przycisk „Dodaj czar” na karcie). Czar już obecny nie jest dublowany.
 * `name` to nazwa albo link do notatki kompendium (np. "[[Fireball (XPHB)|Fireball]]").
 */
export function addSpell(data: CharacterData, name: string): { data: CharacterData; added: boolean } {
	const list = data.spells ?? [];
	if (list.some((s) => sameName(normalizeSpell(s).name, name))) return { data, added: false };
	return { data: { ...data, spells: [...list, name] }, added: true };
}

/** Dodaje przedmiot do ekwipunku; gdy już jest — zwiększa jego ilość o 1. */
export function addItem(data: CharacterData, name: string): { data: CharacterData; qty: number } {
	const list = data.inventory ?? [];
	const i = list.findIndex((it) => sameName(normalizeItem(it).name, name));
	if (i === -1) return { data: { ...data, inventory: [...list, name] }, qty: 1 };
	const item = { ...normalizeItem(list[i]) };
	item.qty = (item.qty ?? 1) + 1;
	return { data: { ...data, inventory: list.map((it, j) => (j === i ? item : it)) }, qty: item.qty };
}

/**
 * Sprząta szkic z trybu edycji przed zapisem: pozycje list bez nazwy (np. dodany, ale niewypełniony
 * atak) znikają, puste pola tekstowe są usuwane, własne pole bez `id` dostaje je z nazwy.
 */
export function cleanCharacter(data: CharacterData): CharacterData {
	const d: CharacterData = JSON.parse(JSON.stringify(data));
	const named = <T>(list: T[] | undefined, name: (x: T) => string | undefined) => list?.filter((x) => (name(x) ?? "").trim() !== "");
	d.attacks = named(d.attacks, (a) => a.name);
	d.features = named(d.features, (f) => (typeof f === "string" ? f : f.name));
	d.feats = named(d.feats, (f) => (typeof f === "string" ? f : f.name));
	d.spells = named(d.spells, (s) => normalizeSpell(s).name);
	d.inventory = named(d.inventory, (i) => normalizeItem(i).name);
	d.custom = named(d.custom, (f) => f.name)?.map((f) => ({ ...f, id: f.id || slugId(f.name) }));
	const rec = d as unknown as Record<string, unknown>;
	for (const [k, v] of Object.entries(rec)) {
		if (v === undefined) delete rec[k];
		else if (typeof v === "string" && !v.trim() && k !== "name") delete rec[k];
	}
	for (const key of ["proficiencies", "personality"] as const) {
		const o = d[key] as Record<string, unknown> | undefined;
		if (!o) continue;
		for (const [k, v] of Object.entries(o)) if (v === undefined || v === "" || (Array.isArray(v) && !v.length)) delete o[k];
		if (!Object.keys(o).length) delete d[key];
	}
	return d;
}

/** Identyfikator własnego pola z nazwy: „Łaska bogini” → "laska_bogini". */
export const slugId = (name: string) =>
	name
		.toLowerCase()
		.normalize("NFD")
		.replace(/[̀-ͯ]/g, "")
		.replace(/ł/g, "l")
		.replace(/[^a-z0-9]+/g, "_")
		.replace(/^_|_$/g, "") || "field";

/**
 * Atak z broni (przycisk „Add as attack” w ekwipunku): kość obrażeń z kompendium, cecha
 * z właściwości (Finesse → wyższa z SIŁ/ZRC, broń dystansowa → ZRC), modyfikator jako formuła,
 * więc rośnie razem z postacią.
 */
export function weaponAttack(name: string, fm: Record<string, unknown> | undefined, mods: Record<Ability, number>): Attack {
	const damage = typeof fm?.damage === "string" ? fm.damage : "";
	const m = damage.match(/^(\d+d\d+)\s*(.*)$/i);
	const props = String(fm?.properties ?? "");
	const ranged = /ranged/i.test(String(fm?.category ?? ""));
	const ability: Ability = /finesse/i.test(props) ? (mods.dex > mods.str ? "dex" : "str") : ranged ? "dex" : "str";
	const attack: Attack = { name, ability };
	if (m) attack.damage = `${m[1]}{{+mod.${ability}}}${m[2] ? ` ${m[2]}` : ""}`;
	else if (damage) attack.damage = damage;
	const notes = [props, typeof fm?.range === "string" ? fm.range : ""].filter(Boolean).join(" · ");
	if (notes) attack.notes = notes;
	return attack;
}

/** Przełącza „założony”/„dostrojony” przedmiotu o danym indeksie. */
export function toggleInventoryFlag(data: CharacterData, index: number, flag: "equipped" | "attuned"): CharacterData {
	const inventory = (data.inventory ?? []).map((it, i) => {
		if (i !== index) return it;
		const item = { ...normalizeItem(it) };
		if (item[flag]) delete item[flag];
		else item[flag] = true;
		return item;
	});
	return { ...data, inventory };
}
