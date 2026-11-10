import type { Ability, CharacterData, CharacterState, Feature, InventoryItem, RestKind, RollMode, ShortRestInput, Spell } from "./types";

export const ABILITIES: Ability[] = ["str", "dex", "con", "int", "wis", "cha"];

export const ABILITY_LABELS: Record<Ability, string> = {
	str: "SIŁ",
	dex: "ZRC",
	con: "KON",
	int: "INT",
	wis: "MDR",
	cha: "CHA",
};

export const SKILLS: Record<string, { label: string; ability: Ability }> = {
	acrobatics: { label: "Akrobatyka", ability: "dex" },
	animal_handling: { label: "Opieka nad zwierzętami", ability: "wis" },
	arcana: { label: "Wiedza tajemna", ability: "int" },
	athletics: { label: "Atletyka", ability: "str" },
	deception: { label: "Oszustwo", ability: "cha" },
	history: { label: "Historia", ability: "int" },
	insight: { label: "Intuicja", ability: "wis" },
	intimidation: { label: "Zastraszanie", ability: "cha" },
	investigation: { label: "Śledztwo", ability: "int" },
	medicine: { label: "Medycyna", ability: "wis" },
	nature: { label: "Natura", ability: "int" },
	perception: { label: "Percepcja", ability: "wis" },
	performance: { label: "Występy", ability: "cha" },
	persuasion: { label: "Perswazja", ability: "cha" },
	religion: { label: "Religia", ability: "int" },
	sleight_of_hand: { label: "Zręczne dłonie", ability: "dex" },
	stealth: { label: "Skradanie", ability: "dex" },
	survival: { label: "Sztuka przetrwania", ability: "wis" },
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
	if (mode === "normal") return { value: a, detail: `k20=${a}` };
	const b = 1 + Math.floor(Math.random() * 20);
	const value = mode === "adv" ? Math.max(a, b) : Math.min(a, b);
	return { value, detail: `${mode === "adv" ? "ułatwienie" : "utrudnienie"} [${a}, ${b}]` };
}

export const ROLL_MODE_LABELS: Record<RollMode, string> = {
	normal: "Zwykły rzut",
	adv: "Ułatwienie",
	dis: "Utrudnienie",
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
			a.name.localeCompare(b.name, "pl")
	);
}

/** Pozycja czaru może być samą nazwą — zamieniamy ją na obiekt. */
export const normalizeSpell = (s: Spell | string): Spell => (typeof s === "string" ? { name: s } : s);

export const normalizeItem = (i: InventoryItem | string): InventoryItem => (typeof i === "string" ? { name: i } : i);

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
