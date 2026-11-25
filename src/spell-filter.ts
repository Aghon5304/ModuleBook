/*
 * Filtry przeglądarki czarów — czysta logika (bez Obsidiana), testowana w Node.
 * Dane czaru pochodzą z frontmattera notatki kompendium (kontrakt `compendium: spell`).
 */

export type TriState = "any" | "yes" | "no";
export type CastTime = "action" | "bonus" | "reaction" | "longer";

export interface SpellFacts {
	name: string;
	level: number;
	school?: string;
	classes: string[];
	ritual: boolean;
	concentration: boolean;
	time?: string;
	range?: string;
	components?: string;
	duration?: string;
	source?: string;
	sourceName?: string;
	homebrew: boolean;
}

export interface SpellFilter {
	query: string;
	/** Szukać też w treści notatki (opisie czaru). */
	text: boolean;
	levels: number[];
	schools: string[];
	/** Klasy do dopasowania; `useCharacter` — klasy wybranej postaci. */
	classes: string[];
	useCharacter: boolean;
	ritual: TriState;
	concentration: TriState;
	material: TriState; // komponent M
	times: CastTime[];
	sources: string[];
	/** Tylko poziomy, które postać może rzucić (sloty), cantripy zawsze. */
	castable: boolean;
	/** Czy czar jest na liście postaci. */
	onList: TriState;
}

export const EMPTY_FILTER: SpellFilter = {
	query: "",
	text: false,
	levels: [],
	schools: [],
	classes: [],
	useCharacter: false,
	ritual: "any",
	concentration: "any",
	material: "any",
	times: [],
	sources: [],
	castable: false,
	onList: "any",
};

export const CAST_TIME_LABELS: Record<CastTime, string> = { action: "Action", bonus: "Bonus action", reaction: "Reaction", longer: "1 minute or longer" };

const s = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : undefined);

/** Dane czaru z frontmattera notatki kompendium. */
export function spellFacts(fm: Record<string, unknown>, fallbackName = "?"): SpellFacts {
	const level = typeof fm.level === "number" ? fm.level : parseInt(String(fm.level ?? "0"), 10) || 0;
	return {
		name: s(fm.name) ?? fallbackName,
		level: Math.max(0, Math.min(9, level)),
		school: s(fm.school),
		classes: (Array.isArray(fm.classes) ? fm.classes : typeof fm.classes === "string" ? fm.classes.split(",") : []).map((c) => String(c).trim()).filter(Boolean),
		ritual: fm.ritual === true,
		concentration: fm.concentration === true,
		time: s(fm.casting_time),
		range: s(fm.range),
		components: s(fm.components),
		duration: s(fm.duration),
		source: s(fm.source),
		sourceName: s(fm.source_name) ?? s(fm.source),
		homebrew: fm.homebrew === true,
	};
}

/** "1 bonus action" → bonus, "1 reaction, which you take…" → reaction, "10 minutes" → longer. */
export function castTimeBucket(time: string | undefined): CastTime | undefined {
	const t = (time ?? "").toLowerCase();
	if (!t) return undefined;
	if (t.includes("bonus")) return "bonus";
	if (t.includes("reaction")) return "reaction";
	if (/minute|hour|day/.test(t)) return "longer";
	if (t.includes("action")) return "action";
	return undefined;
}

/**
 * Klasy z pola `class` postaci: "Cleric", "Fighter 3 / Wizard 2", "[[Cleric]]", "Cleric (Life Domain)",
 * "Wizard, Rogue" → ["Cleric"], ["Fighter", "Wizard"], …
 */
export function characterClasses(cls: string | undefined): string[] {
	if (!cls) return [];
	return [
		...new Set(
			cls
				.replace(/\[\[([^\]|]+)(?:\|[^\]]+)?\]\]/g, "$1")
				.replace(/\([^)]*\)/g, " ")
				.split(/[/,;&+]|\band\b/i)
				.map((p) => p.replace(/\d+/g, "").replace(/\s+/g, " ").trim())
				.filter(Boolean)
		),
	];
}

/** Najwyższy poziom slotu postaci (0 — brak slotów). */
export function maxSlotLevel(slots: Record<string, number> | undefined): number {
	let max = 0;
	for (const [k, v] of Object.entries(slots ?? {})) if ((v ?? 0) > 0) max = Math.max(max, Number(k) || 0);
	return max;
}

export interface MatchContext {
	/** Klasy wybranej postaci (do `useCharacter`). */
	characterClasses: string[];
	/** Najwyższy poziom slotu postaci (do `castable`). */
	maxLevel: number;
	onList: boolean;
	/** Tekst notatki (małymi literami) — gdy `filter.text`. */
	text?: string;
}

const norm = (x: string) => x.trim().toLowerCase();

export function matchSpell(f: SpellFacts, filter: SpellFilter, ctx: MatchContext): boolean {
	const q = norm(filter.query);
	if (q && !norm(f.name).includes(q) && !(filter.text && ctx.text?.includes(q))) return false;
	if (filter.levels.length && !filter.levels.includes(f.level)) return false;
	if (filter.schools.length && !filter.schools.some((x) => norm(x) === norm(f.school ?? ""))) return false;
	const wanted = [...filter.classes, ...(filter.useCharacter ? ctx.characterClasses : [])].map(norm);
	if (wanted.length && !f.classes.some((c) => wanted.includes(norm(c)))) return false;
	const tri = (t: TriState, v: boolean) => t === "any" || (t === "yes") === v;
	if (!tri(filter.ritual, f.ritual) || !tri(filter.concentration, f.concentration)) return false;
	if (!tri(filter.material, /\bM\b/.test(f.components ?? ""))) return false;
	if (filter.times.length) {
		const b = castTimeBucket(f.time);
		if (!b || !filter.times.includes(b)) return false;
	}
	if (filter.sources.length && !filter.sources.includes(f.source ?? "")) return false;
	if (filter.castable && f.level > 0 && f.level > ctx.maxLevel) return false;
	if (!tri(filter.onList, ctx.onList)) return false;
	return true;
}

/** Ile filtrów (poza wyszukiwaniem) jest włączonych — do etykiety „Filters (3)”. */
export function activeFilters(filter: SpellFilter): number {
	return [
		filter.levels.length,
		filter.schools.length,
		filter.classes.length || filter.useCharacter,
		filter.ritual !== "any",
		filter.concentration !== "any",
		filter.material !== "any",
		filter.times.length,
		filter.sources.length,
		filter.castable,
		filter.onList !== "any",
	].filter(Boolean).length;
}
