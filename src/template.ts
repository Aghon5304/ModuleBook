/*
 * Szablony {{ }} — formuły w tekście liczone dla postaci przy rysowaniu.
 * Własny mały parser (bez eval), bez zależności od Obsidiana — testowalne w Node.
 *
 *   {{spell_dc}}            → 13
 *   {{+mod.wis}}            → +3   (liczba ze znakiem)
 *   1k8{{+mod.spell}}       → 1k8+3 albo 1k8-1
 *   {{scale(level, 1:1, 5:2, 11:3, 17:4)}}k10
 *   {{passive @Mira}}       → formuła dla wskazanej postaci (tylko w notatkach)
 *   \{{tekst}}              → dosłownie {{tekst}}
 */
import { ABILITIES, SKILLS, abilityMods, fmt, hitDiceTotal, maxHp, normalizeStats, proficiencyBonus } from "./rules";
import type { CharacterData, CharacterState } from "./types";

export type TemplateVars = Record<string, number>;

export class TemplateError extends Error {}

/**
 * Zamiast „{{” w tekście, który ma zostać dosłowny (escape `\{{` i komunikaty błędów).
 * Niewidoczny łącznik słów między nawiasami — kolejne przetwarzanie (np. w notatce) go nie liczy.
 */
export const LITERAL_OPEN = "{⁠{";

/* ---------------- zmienne ---------------- */

export interface VarInfo {
	name: string;
	desc: string;
}

const ABILITY_NAMES: Record<string, string> = { str: "Strength", dex: "Dexterity", con: "Constitution", int: "Intelligence", wis: "Wisdom", cha: "Charisma" };

export const VARIABLES: VarInfo[] = [
	{ name: "level", desc: "character level" },
	{ name: "prof", desc: "proficiency bonus" },
	...ABILITIES.map((a) => ({ name: `mod.${a}`, desc: `modifier: ${ABILITY_NAMES[a]}` })),
	...ABILITIES.map((a) => ({ name: a, desc: `ability score: ${ABILITY_NAMES[a]}` })),
	...ABILITIES.map((a) => ({ name: `save.${a}`, desc: `saving throw: ${ABILITY_NAMES[a]}` })),
	{ name: "mod.spell", desc: "spellcasting ability modifier (spellcasting.ability)" },
	{ name: "spell_dc", desc: "spell save DC" },
	{ name: "spell_attack", desc: "spell attack bonus" },
	{ name: "passive", desc: "passive Perception" },
	{ name: "ac", desc: "AC" },
	{ name: "hp_max", desc: "max HP (including a temporary change)" },
	{ name: "hit_dice", desc: "number of Hit Dice" },
	...Object.entries(SKILLS).map(([k, s]) => ({ name: `skill.${k}`, desc: `skill: ${s.label}` })),
];

export const FUNCTIONS: VarInfo[] = [
	{ name: "max", desc: "max(a, b, …) — the largest value, e.g. max(1, mod.cha)" },
	{ name: "min", desc: "min(a, b, …) — the smallest value" },
	{ name: "scale", desc: "scale(level, 1:1, 5:2, 11:3, 17:4) — value by thresholds" },
];

const KNOWN = new Set(VARIABLES.map((v) => v.name));
const SPELL_VARS = new Set(["mod.spell", "spell_dc", "spell_attack"]);

/** Wartości zmiennych dla postaci. Liczone tak samo jak na karcie (modyfikatory, biegłość, ST). */
export function templateVars(data: CharacterData, state: CharacterState = {}): TemplateVars {
	const mods = abilityMods(data);
	const stats = normalizeStats(data.stats);
	const level = data.level ?? 1;
	const prof = proficiencyBonus(level);
	const saves = new Set(data.saves ?? []);
	const v: TemplateVars = { level, prof, ac: data.ac ?? 10, hp_max: maxHp(data, state), hit_dice: hitDiceTotal(data) };
	for (const a of ABILITIES) {
		v[a] = stats[a];
		v[`mod.${a}`] = mods[a];
		v[`save.${a}`] = mods[a] + (saves.has(a) ? prof : 0);
	}
	for (const [k, s] of Object.entries(SKILLS)) {
		const tier = (data.expertise ?? []).includes(k) ? 2 : (data.skills ?? []).includes(k) ? 1 : 0;
		v[`skill.${k}`] = mods[s.ability] + prof * tier;
	}
	v.passive = 10 + v["skill.perception"];
	const sa = data.spellcasting?.ability;
	if (sa && ABILITIES.includes(sa)) {
		v["mod.spell"] = mods[sa];
		v.spell_dc = 8 + prof + mods[sa];
		v.spell_attack = prof + mods[sa];
	}
	for (const f of data.custom ?? []) {
		const val = state.custom?.[f.id] ?? f.default;
		if (typeof val === "number") v[`custom.${f.id.toLowerCase()}`] = val;
	}
	return v;
}

/* ---------------- parser wyrażeń ---------------- */

type Tok = { t: "num"; v: number } | { t: "id"; v: string } | { t: "op"; v: string };

const tokText = (t: Tok) => String(t.v);

function tokenize(src: string): Tok[] {
	const out: Tok[] = [];
	let i = 0;
	while (i < src.length) {
		const rest = src.slice(i);
		const ch = src[i];
		if (/\s/.test(ch)) {
			i++;
			continue;
		}
		const num = /^\d+(?:[.,]\d+)?/.exec(rest);
		if (num) {
			out.push({ t: "num", v: parseFloat(num[0].replace(",", ".")) });
			i += num[0].length;
			continue;
		}
		const id = /^[a-z_][a-z0-9_]*(?:\.[a-z0-9_]+)*/i.exec(rest);
		if (id) {
			out.push({ t: "id", v: id[0].toLowerCase() });
			i += id[0].length;
			continue;
		}
		if ("+-*/(),:".includes(ch)) {
			out.push({ t: "op", v: ch });
			i++;
			continue;
		}
		throw new TemplateError(`Unexpected character "${ch}".`);
	}
	return out;
}

interface Arg {
	v: number;
	at?: number; // próg w scale(…, próg:wartość)
}

class Parser {
	private i = 0;

	constructor(private toks: Tok[], private lookup: (name: string) => number) {}

	private peek(): Tok | undefined {
		return this.toks[this.i];
	}

	private isOp(v: string): boolean {
		const t = this.peek();
		return !!t && t.t === "op" && t.v === v;
	}

	private expect(v: string) {
		if (!this.isOp(v)) throw new TemplateError(`Missing "${v}".`);
		this.i++;
	}

	parse(): number {
		if (!this.toks.length) throw new TemplateError("Empty formula.");
		const v = this.expr();
		const t = this.peek();
		if (t) throw new TemplateError(`Unexpected extra "${tokText(t)}".`);
		return v;
	}

	private expr(): number {
		let v = this.term();
		while (this.isOp("+") || this.isOp("-")) {
			const op = this.toks[this.i++].v;
			const r = this.term();
			v = op === "+" ? v + r : v - r;
		}
		return v;
	}

	private term(): number {
		let v = this.unary();
		while (this.isOp("*") || this.isOp("/")) {
			const op = this.toks[this.i++].v;
			const r = this.unary();
			if (op === "*") v *= r;
			else {
				if (r === 0) throw new TemplateError("Division by zero.");
				v = Math.floor(v / r); // jak w 5e: zaokrąglenie w dół
			}
		}
		return v;
	}

	private unary(): number {
		if (this.isOp("+")) {
			this.i++;
			return this.unary();
		}
		if (this.isOp("-")) {
			this.i++;
			return -this.unary();
		}
		return this.primary();
	}

	private primary(): number {
		const t = this.peek();
		if (!t) throw new TemplateError("Unfinished formula.");
		this.i++;
		if (t.t === "num") return t.v;
		if (t.t === "op" && t.v === "(") {
			const v = this.expr();
			this.expect(")");
			return v;
		}
		if (t.t === "id") return this.isOp("(") ? this.call(t.v) : this.lookup(t.v);
		throw new TemplateError(`Unexpected "${tokText(t)}".`);
	}

	private call(name: string): number {
		this.expect("(");
		const args: Arg[] = [];
		if (!this.isOp(")")) {
			for (;;) {
				const a = this.expr();
				if (this.isOp(":")) {
					this.i++;
					args.push({ at: a, v: this.expr() });
				} else args.push({ v: a });
				if (!this.isOp(",")) break;
				this.i++;
			}
		}
		this.expect(")");
		const plain = () => {
			if (!args.length) throw new TemplateError(`${name}() needs at least one value.`);
			if (args.some((a) => a.at !== undefined)) throw new TemplateError(`${name}() does not accept "a:b" thresholds.`);
			return args.map((a) => a.v);
		};
		switch (name) {
			case "max":
				return Math.max(...plain());
			case "min":
				return Math.min(...plain());
			case "scale": {
				const [x, ...steps] = args;
				if (!x || x.at !== undefined || !steps.length || steps.some((s) => s.at === undefined))
					throw new TemplateError("scale(value, threshold:result, …), e.g. scale(level, 1:1, 5:2, 11:3).");
				let out = 0;
				let best = -Infinity;
				for (const s of steps) if (s.at! <= x.v && s.at! >= best) [best, out] = [s.at!, s.v];
				return out;
			}
			default:
				throw new TemplateError(`Unknown function "${name}" — available: max, min, scale.`);
		}
	}
}

function lookupIn(vars: TemplateVars) {
	return (name: string): number => {
		if (name in vars) return vars[name];
		if (SPELL_VARS.has(name)) throw new TemplateError(`"${name}" needs spellcasting.ability in the character block.`);
		if (name.startsWith("custom.")) throw new TemplateError(`This character has no numeric custom field "${name.slice(7)}".`);
		throw new TemplateError(`Unknown variable "${name}".`);
	};
}

/** Liczy wyrażenie (bez nawiasów {{ }}). Wynik zaokrąglony w dół. Rzuca TemplateError. */
export function evaluate(expr: string, vars: TemplateVars): number {
	return Math.floor(new Parser(tokenize(expr), lookupIn(vars)).parse());
}

/** Sprawdza tylko zapis i nazwy (bez postaci). Zwraca opis błędu albo null. */
export function checkFormula(expr: string): string | null {
	try {
		new Parser(tokenize(expr), (name) => {
			if (KNOWN.has(name) || /^custom\.[a-z0-9_]+$/.test(name)) return 1;
			throw new TemplateError(`Unknown variable "${name}".`);
		}).parse();
		return null;
	} catch (e) {
		return e instanceof TemplateError ? e.message : String(e);
	}
}

/* ---------------- tekst z formułami ---------------- */

export interface TemplateHit {
	raw: string; // cały zapis, np. "{{+mod.wis}}"
	expr: string; // samo wyrażenie, np. "mod.wis"
	signed: boolean; // {{+…}} — wynik zawsze ze znakiem
	at?: string; // {{… @Mira}} — nazwa notatki postaci
}

const TPL_RE = /(\\)?\{\{([^{}\n]*)\}\}/g;

export const hasTemplate = (text: string | undefined): boolean => !!text && text.includes("{{");

/** Dzieli tekst na zwykłe fragmenty i formuły. `\{{…}}` zostaje dosłownym tekstem. */
export function splitTemplate(text: string): (string | TemplateHit)[] {
	const out: (string | TemplateHit)[] = [];
	let last = 0;
	for (const m of text.matchAll(TPL_RE)) {
		const idx = m.index ?? 0;
		if (idx > last) out.push(text.slice(last, idx));
		last = idx + m[0].length;
		if (m[1]) {
			out.push(`${LITERAL_OPEN}${m[2]}}}`);
			continue;
		}
		let inner = m[2].trim();
		const signed = inner.startsWith("+");
		if (signed) inner = inner.slice(1).trim();
		let at: string | undefined;
		const a = inner.indexOf("@");
		if (a >= 0) {
			at = inner.slice(a + 1).trim().replace(/^\[\[/, "").replace(/\]\]$/, "").split("|")[0].trim();
			inner = inner.slice(0, a).trim();
		}
		out.push({ raw: m[0], expr: inner, signed, at });
	}
	if (last < text.length) out.push(text.slice(last));
	// Sklej sąsiednie fragmenty tekstu
	return out.reduce<(string | TemplateHit)[]>((acc, p) => {
		if (typeof p === "string" && typeof acc[acc.length - 1] === "string") acc[acc.length - 1] += p;
		else acc.push(p);
		return acc;
	}, []);
}

export const formatValue = (n: number, signed: boolean) => (signed ? fmt(n) : String(n));

export interface RenderOptions {
	/** Opakowanie policzonej wartości (np. w <span> z podpowiedzią). */
	wrap?: (value: string, hit: TemplateHit) => string;
	/** Opakowanie błędu. Domyślnie {{?formuła}}. */
	wrapError?: (hit: TemplateHit, message: string) => string;
}

/**
 * Podmienia formuły na wyniki. Formuły z `@Postać` zostają bez zmian — liczy je
 * przetwarzanie notatek (potrzebuje wczytać inną postać).
 */
export function renderTemplate(text: string, vars: TemplateVars, opts: RenderOptions = {}): { text: string; errors: string[] } {
	if (!text.includes("{{")) return { text, errors: [] };
	const errors: string[] = [];
	const out = splitTemplate(text)
		.map((p) => {
			if (typeof p === "string") return p;
			if (p.at !== undefined) return p.raw;
			try {
				const value = formatValue(evaluate(p.expr, vars), p.signed);
				return opts.wrap ? opts.wrap(value, p) : value;
			} catch (e) {
				const msg = e instanceof TemplateError ? e.message : String(e);
				errors.push(msg);
				return opts.wrapError ? opts.wrapError(p, msg) : `${LITERAL_OPEN}?${p.expr}}}`;
			}
		})
		.join("");
	return { text: out, errors };
}

/**
 * Pole liczbowe, które może być formułą: `uses: 3`, `uses: "{{max(1, mod.cha)}}"`
 * albo `uses: "max(1, mod.cha)"`. Brak wartości → `{}`.
 */
export function templateNumber(raw: unknown, vars: TemplateVars): { value?: number; error?: string } {
	if (raw === undefined || raw === null || raw === "") return {};
	if (typeof raw === "number") return Number.isFinite(raw) ? { value: raw } : { error: "Niepoprawna liczba." };
	if (typeof raw !== "string") return { error: "Expected a number or a formula." };
	const m = /^\s*\{\{\s*\+?([^{}]*)\}\}\s*$/.exec(raw);
	try {
		return { value: evaluate(m ? m[1] : raw, vars) };
	} catch (e) {
		return { error: e instanceof TemplateError ? e.message : String(e) };
	}
}
