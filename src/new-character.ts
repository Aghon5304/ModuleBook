import type { Ability } from "./types";

/*
 * Nowa, pusta karta postaci: z imienia, klasy i poziomu dobieramy kość wytrzymałości,
 * cechę czarowania i sloty czarów (tabele 5e). Reszta zostaje do wpisania.
 * Ten moduł NIE importuje „obsidian”.
 */

type Caster = "full" | "half" | "pact" | "none";

interface ClassInfo {
	die: number;
	caster: Caster;
	ability?: Ability;
}

/** Klasy po polsku i angielsku (wystarczy początek nazwy, wielkość liter bez znaczenia). */
const CLASSES: [RegExp, ClassInfo][] = [
	[/^(barbarian|barbarzy)/, { die: 12, caster: "none" }],
	[/^(fighter|wojowni)/, { die: 10, caster: "none" }],
	[/^paladyn|^paladin/, { die: 10, caster: "half", ability: "cha" }],
	[/^(ranger|łowc|lowc|tropiciel)/, { die: 10, caster: "half", ability: "wis" }],
	[/^(monk|mnich|mnisz)/, { die: 8, caster: "none" }],
	[/^(rogue|łotr|lotr)/, { die: 8, caster: "none" }],
	[/^bard/, { die: 8, caster: "full", ability: "cha" }],
	[/^(cleric|kleryk|kleryc|kapła|kapla)/, { die: 8, caster: "full", ability: "wis" }],
	[/^(druid)/, { die: 8, caster: "full", ability: "wis" }],
	[/^(warlock|czarnoksię|czarnoksie)/, { die: 8, caster: "pact", ability: "cha" }],
	[/^(sorcerer|zaklinacz)/, { die: 6, caster: "full", ability: "cha" }],
	[/^(wizard|czarodziej|mag\b)/, { die: 6, caster: "full", ability: "int" }],
	[/^(artificer|wynalaz)/, { die: 8, caster: "half", ability: "int" }],
];

export function classInfo(className: string): ClassInfo {
	const c = className.trim().toLowerCase();
	return CLASSES.find(([re]) => re.test(c))?.[1] ?? { die: 8, caster: "none" };
}

/** Sloty pełnego czarującego na poziomach 1–20 (poziom czaru 1…9). */
const FULL: number[][] = [
	[2], [3], [4, 2], [4, 3], [4, 3, 2], [4, 3, 3], [4, 3, 3, 1], [4, 3, 3, 2], [4, 3, 3, 3, 1], [4, 3, 3, 3, 2],
	[4, 3, 3, 3, 2, 1], [4, 3, 3, 3, 2, 1], [4, 3, 3, 3, 2, 1, 1], [4, 3, 3, 3, 2, 1, 1], [4, 3, 3, 3, 2, 1, 1, 1],
	[4, 3, 3, 3, 2, 1, 1, 1], [4, 3, 3, 3, 2, 1, 1, 1, 1], [4, 3, 3, 3, 3, 1, 1, 1, 1], [4, 3, 3, 3, 3, 2, 1, 1, 1], [4, 3, 3, 3, 3, 2, 2, 1, 1],
];

/** Sloty czarów dla klasy i poziomu; czarnoksiężnik — sloty paktu (odnawiane krótkim odpoczynkiem). */
export function spellSlots(info: ClassInfo, level: number): Record<string, number> {
	const lvl = Math.max(1, Math.min(20, Math.floor(level)));
	let row: number[] = [];
	if (info.caster === "full") row = FULL[lvl - 1];
	// Półczarujący (zasady 2024): czary od 1. poziomu, sloty jak pełny czarujący z połową poziomu (w górę)
	else if (info.caster === "half") row = FULL[Math.ceil(lvl / 2) - 1];
	else if (info.caster === "pact") {
		const count = lvl === 1 ? 1 : lvl < 11 ? 2 : lvl < 17 ? 3 : 4;
		const slotLevel = Math.min(5, Math.ceil(lvl / 2));
		return { [String(slotLevel)]: count };
	}
	const out: Record<string, number> = {};
	row.forEach((n, i) => (out[String(i + 1)] = n));
	return out;
}

const quote = (s: string) => (s === "" || /[:#{}[\],&*!|>'"%@`]|^\s|\s$/.test(s) ? JSON.stringify(s) : s);

export interface NewCharacter {
	name: string;
	className?: string;
	level?: number;
	/** Blok tylko z danymi (`sheet: { show: [] }`) — kartę pokazuje wtedy blok ```cs wyżej w notatce. */
	dataOnly?: boolean;
}

/** Treść bloku ```character dla nowej postaci (bez znaczników bloku). */
export function blankCharacterYaml(c: NewCharacter): string {
	const cls = (c.className ?? "").trim();
	const level = Math.max(1, Math.min(20, Math.floor(c.level ?? 1)));
	const info = classInfo(cls);
	// PW: maksimum kości na 1. poziomie + średnia za każdy kolejny (bez modyfikatora KON — dopisz go)
	const hp = info.die + (level - 1) * (info.die / 2 + 1);
	const lines = [
		`name: ${quote(c.name.trim() || "New character")}`,
		`race: ""`,
		`class: ${quote(cls)}`,
		`level: ${level}`,
		`background: ""`,
		`ac: 10`,
		`hp_max: ${hp}`,
		`hit_dice: ${level}d${info.die}`,
		`speed: 30 ft.`,
		`stats: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 }`,
		`saves: []`,
		`skills: []`,
		`attacks: []`,
		`inventory: []`,
		`features: []`,
		`coins: { gp: 0 }`,
	];
	if (info.caster !== "none" && info.ability) {
		const slots = spellSlots(info, level);
		const slotText = Object.entries(slots).map(([k, v]) => `${k}: ${v}`).join(", ");
		lines.push("spellcasting:", `  ability: ${info.ability}`, `  slots: { ${slotText} }`);
		if (info.caster === "pact") lines.push("  recharge: short");
		lines.push("spells: []");
	}
	if (c.dataOnly) lines.push("sheet: { show: [] }");
	return lines.join("\n") + "\n";
}
