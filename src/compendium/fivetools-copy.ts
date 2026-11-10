import { arr, isObj, num, str } from "./common";

/*
 * Wpisy `_copy` z 5etools: wpis = kopia innego wpisu (po nazwie i źródle) + zmiany z `_mod`.
 * Około 1/5 potworów i większość plików fluff tak wygląda, więc bez tego brakowałoby wielu wpisów.
 * Obsługujemy tryby `_mod` spotykane w oficjalnych danych; nieznany tryb zgłaszamy przez `warn`.
 * Ten moduł NIE importuje „obsidian”.
 */

type Obj = Record<string, unknown>;
/** Szuka wpisu bazowego tego samego rodzaju (nazwa i źródło bez rozróżniania wielkości liter). */
export type CopyLookup = (name: string, source: string) => Obj | undefined;

/** Pola, których 5etools nie kopiuje z wpisu bazowego (chyba że `_preserve`). */
const NOT_COPIED = new Set([
	"_copy", "_mod", "_versions", "_isCopy", "page", "otherSources", "additionalSources", "referenceSources",
	"srd", "srd52", "basicRules", "basicRules2024", "reprintedAs", "isReprinted", "hasFluff", "hasFluffImages",
	"hasToken", "legendaryGroup",
]);

const clone = <T>(v: T): T => (v === undefined ? v : (JSON.parse(JSON.stringify(v)) as T));

export function resolveCopy(o: Obj, lookup: CopyLookup, warn: (msg: string) => void = () => {}, depth = 0): Obj {
	const c = o._copy;
	if (!isObj(c)) return o;
	if (depth > 8) throw new Error("zbyt długi łańcuch kopii (_copy)");
	const baseRaw = lookup(str(c.name) ?? "", str(c.source) ?? "");
	if (!baseRaw) throw new Error(`brak wpisu bazowego „${c.name}” (${c.source})`);
	const base = resolveCopy(baseRaw, lookup, warn, depth + 1);
	const preserve = isObj(c._preserve) ? c._preserve : {};

	const out: Obj = {};
	for (const [k, v] of Object.entries(base)) if (!NOT_COPIED.has(k) || preserve[k]) out[k] = clone(v);
	for (const [k, v] of Object.entries(o)) {
		if (k === "_copy") continue;
		if (v === null) delete out[k]; // null w kopii = usuń pole
		else out[k] = v;
	}
	if (isObj(c._mod)) applyMods(out, c._mod, warn);
	return out;
}

/* ---------------- tryby _mod ---------------- */

function applyMods(out: Obj, mods: Obj, warn: (msg: string) => void) {
	for (const [prop, list] of Object.entries(mods)) {
		// Pole zagnieżdżone, np. "inherits.entries" (warianty przedmiotów)
		const dot = prop.lastIndexOf(".");
		let target: Obj = out;
		let field = prop;
		if (dot > 0 && prop !== "*" && prop !== "_") {
			const parent = prop.slice(0, dot);
			if (!isObj(getPath(out, parent))) setPath(out, parent, {});
			target = getPath(out, parent) as Obj;
			field = prop.slice(dot + 1);
		}
		for (const m of Array.isArray(list) ? list : [list]) {
			if (m === "remove") {
				delete target[field];
				continue;
			}
			if (!isObj(m)) continue;
			const mode = str(m.mode) ?? "";
			const root = prop === "*" || prop === "_";
			try {
				if (root ? !applyRootMod(out, mode, m) : !applyPropMod(target, field, mode, m)) warn(`nieobsługiwana zmiana „${mode}” w kopii „${out.name}”`);
			} catch (e) {
				warn(`„${out.name}”: ${(e as Error).message}`);
			}
		}
	}
}

/** Zmiana na poziomie całego wpisu. Zwraca false, gdy tryb nieznany. */
function applyRootMod(out: Obj, mode: string, m: Obj): boolean {
	switch (mode) {
		case "replaceTxt":
			for (const k of Object.keys(out)) if (k !== "name" && k !== "source" && k !== "_copy") out[k] = replaceText(out[k], m);
			return true;
		case "setProp":
			if (str(m.prop)) setPath(out, m.prop as string, clone(m.value));
			return true;
		case "addSkills":
			addProficiencies(out, "skill", m.skills);
			return true;
		case "addSaves":
			addProficiencies(out, "save", m.saves);
			return true;
		case "addSenses":
			for (const s of arr(m.senses)) if (isObj(s) && str(s.type)) out.senses = [...arr(out.senses), `${s.type} ${num(s.range) ?? ""} ft.`.replace("  ", " ")];
			return true;
		case "addSpells":
		case "removeSpells":
		case "replaceSpells":
			editSpells(out, mode, m);
			return true;
		case "scalarAddProp":
		case "scalarMultProp":
			if (str(m.prop) && num(m.scalar) !== undefined) {
				const cur = num(getPath(out, m.prop as string));
				if (cur !== undefined) setPath(out, m.prop as string, mode === "scalarAddProp" ? cur + num(m.scalar)! : Math.floor(cur * num(m.scalar)!));
			}
			return true;
		default:
			return false;
	}
}

const sameItem = (a: unknown, name: string) => (isObj(a) ? a.name === name : a === name);

/** Zmiana jednego pola (zwykle tablicy, np. `action`). Zwraca false, gdy tryb nieznany. */
function applyPropMod(out: Obj, prop: string, mode: string, m: Obj): boolean {
	const items = m.items === undefined ? [] : Array.isArray(m.items) ? m.items : [m.items];
	const list = () => (Array.isArray(out[prop]) ? (out[prop] as unknown[]) : (out[prop] = []) as unknown[]);
	const findIndex = (target: unknown) => {
		const l = list();
		if (isObj(target) && num(target.index) !== undefined) return num(target.index)!;
		if (isObj(target) && str(target.regex)) {
			const re = new RegExp(target.regex as string, str(target.flags) ?? "");
			return l.findIndex((x) => re.test(isObj(x) ? String(x.name ?? "") : String(x)));
		}
		return l.findIndex((x) => sameItem(x, String(target)));
	};
	switch (mode) {
		case "appendArr":
			list().push(...clone(items));
			return true;
		case "prependArr":
			list().unshift(...clone(items));
			return true;
		case "insertArr":
			list().splice(num(m.index) ?? 0, 0, ...clone(items));
			return true;
		case "appendIfNotExistsArr": {
			const l = list();
			for (const it of items) if (!l.some((x) => JSON.stringify(x) === JSON.stringify(it))) l.push(clone(it));
			return true;
		}
		case "replaceArr":
		case "replaceOrAppendArr": {
			const i = findIndex(m.replace);
			if (i >= 0) list().splice(i, 1, ...clone(items));
			else if (mode === "replaceOrAppendArr") list().push(...clone(items));
			return true;
		}
		case "removeArr": {
			const names = m.names !== undefined ? (Array.isArray(m.names) ? m.names : [m.names]) : items;
			out[prop] = list().filter((x) => !names.some((n) => (typeof n === "string" ? sameItem(x, n) : JSON.stringify(n) === JSON.stringify(x))));
			return true;
		}
		case "replaceTxt":
			out[prop] = replaceText(out[prop], m);
			return true;
		case "setProp":
			setPath(out, str(m.prop) ? `${prop}.${m.prop}` : prop, clone(m.value));
			return true;
		default:
			return false;
	}
}

/** Podmienia tekst we wszystkich napisach, z pominięciem wnętrza znaczników {@…}. */
function replaceText(v: unknown, m: Obj): unknown {
	const pattern = str(m.replace);
	if (!pattern) return v;
	const re = new RegExp(pattern, `${(str(m.flags) ?? "").replace("g", "")}g`);
	const withText = typeof m.with === "string" ? m.with : "";
	const walk = (x: unknown, key?: string): unknown => {
		if (typeof x === "string") return x.split(/(\{@[^}]+\})/g).map((part) => (part.startsWith("{@") ? part : part.replace(re, withText))).join("");
		if (Array.isArray(x)) return x.map((y) => walk(y));
		if (isObj(x)) {
			const o: Obj = {};
			for (const [k, y] of Object.entries(x)) o[k] = k === "type" || k === "source" || key === "href" ? y : walk(y, k);
			return o;
		}
		return x;
	};
	return walk(v);
}

function getPath(o: Obj, path: string): unknown {
	return path.split(".").reduce<unknown>((cur, k) => (isObj(cur) ? cur[k] : undefined), o);
}

function setPath(o: Obj, path: string, value: unknown) {
	const keys = path.split(".");
	let cur: Obj = o;
	for (const k of keys.slice(0, -1)) {
		if (!isObj(cur[k])) cur[k] = {};
		cur = cur[k] as Obj;
	}
	const last = keys[keys.length - 1];
	if (value === null || value === undefined) delete cur[last];
	else cur[last] = value;
}

/* ---------------- biegłości i czary potwora ---------------- */

const SKILL_ABILITY: Record<string, string> = {
	acrobatics: "dex", "animal handling": "wis", arcana: "int", athletics: "str", deception: "cha", history: "int",
	insight: "wis", intimidation: "cha", investigation: "int", medicine: "wis", nature: "int", perception: "wis",
	performance: "cha", persuasion: "cha", religion: "int", "sleight of hand": "dex", stealth: "dex", survival: "wis",
};

function crNumber(cr: unknown): number {
	const s = isObj(cr) ? str(cr.cr) : typeof cr === "number" ? String(cr) : str(cr);
	if (!s) return 0;
	const [a, b] = s.split("/");
	return b ? Number(a) / Number(b) : Number(a) || 0;
}

/** Premia z biegłości potwora wg CR (tabela 5e). */
export const monsterProficiency = (cr: unknown) => Math.max(2, Math.floor((Math.max(crNumber(cr), 1) - 1) / 4) + 2);

/** addSkills / addSaves: wartość 1 = biegłość, 2 = ekspertyza; premia liczona z CR i cechy. */
function addProficiencies(out: Obj, field: "skill" | "save", add: unknown) {
	if (!isObj(add)) return;
	const pb = monsterProficiency(out.cr);
	const target: Obj = isObj(out[field]) ? (out[field] as Obj) : {};
	for (const [name, mult] of Object.entries(add)) {
		const ability = field === "save" ? name : SKILL_ABILITY[name];
		const score = num(ability ? out[ability] : undefined) ?? 10;
		const bonus = Math.floor((score - 10) / 2) + pb * (num(mult) ?? 1);
		target[name] = `${bonus >= 0 ? "+" : ""}${bonus}`;
	}
	out[field] = target;
}

/** addSpells / removeSpells / replaceSpells w pierwszym bloku `spellcasting`. */
function editSpells(out: Obj, mode: string, m: Obj) {
	const blocks = arr(out.spellcasting).filter(isObj);
	if (!blocks.length) {
		if (mode !== "addSpells") return;
		const fresh: Obj = { name: "Spellcasting", type: "spellcasting", headerEntries: [] };
		out.spellcasting = [fresh];
		blocks.push(fresh);
	}
	const sc = blocks[0];
	// Pola z listami: spells (poziomy), will, daily/rest/weekly (klucze typu "1e")
	const groups: [string, Obj | unknown[] | undefined][] = [
		["spells", isObj(m.spells) ? m.spells : undefined],
		["will", Array.isArray(m.will) ? m.will : undefined],
		["daily", isObj(m.daily) ? m.daily : undefined],
		["rest", isObj(m.rest) ? m.rest : undefined],
		["weekly", isObj(m.weekly) ? m.weekly : undefined],
	];
	for (const [field, change] of groups) {
		if (!change) continue;
		if (Array.isArray(change)) {
			sc[field] = editList(arr(sc[field]), change, mode);
			continue;
		}
		const target: Obj = isObj(sc[field]) ? (sc[field] as Obj) : (sc[field] = {});
		for (const [key, val] of Object.entries(change)) {
			if (field === "spells") {
				const lvl: Obj = isObj(target[key]) ? (target[key] as Obj) : (target[key] = { spells: [] });
				const add = isObj(val) ? arr(val.spells) : arr(val);
				lvl.spells = editList(arr(lvl.spells), add, mode);
				if (isObj(val) && num(val.slots) !== undefined) lvl.slots = val.slots;
			} else target[key] = editList(arr(target[key]), arr(val), mode);
		}
	}
}

function editList(list: unknown[], change: unknown[], mode: string): unknown[] {
	if (mode === "addSpells") return [...list, ...change];
	if (mode === "removeSpells") return list.filter((x) => !change.includes(x));
	// replaceSpells: [{ replace, with }]
	let out = [...list];
	for (const r of change) {
		if (!isObj(r)) continue;
		const i = out.indexOf(r.replace);
		const repl = Array.isArray(r.with) ? r.with : [r.with];
		if (i >= 0) out.splice(i, 1, ...repl);
		else out = [...out, ...repl];
	}
	return out;
}
