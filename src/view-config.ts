/*
 * Konfiguracja widoku karty: które sekcje, w jakiej kolejności, w jakim układzie i z jakimi filtrami.
 * Bez zależności od Obsidiana — testowalne w Node.
 */

export const SECTION_LABELS: Record<string, string> = {
	header: "Header",
	combat: "Combat",
	hp: "Hit points",
	ac: "AC",
	passive: "Passive Perception",
	conditions: "Conditions",
	abilities: "Abilities",
	saves: "Saving throws",
	skills: "Skills",
	attacks: "Attacks",
	spellcasting: "Spellcasting",
	spells: "Spells",
	inventory: "Inventory",
	coins: "Coins",
	features: "Features",
	feats: "Feats",
	proficiencies: "Proficiencies",
	personality: "Personality",
	notes: "Notes",
	custom: "Custom fields",
};

export const SECTION_IDS = Object.keys(SECTION_LABELS);

/** Dawne nazwy domyślnych zestawów → obecne. */
export const LEGACY_PRESETS: Record<string, string> = { walka: "fight", statystyki: "stats", czary: "magic", "drużyna": "party" };

/**
 * Migracja zapisanych zestawów: dawny zestaw o polskiej nazwie zastępuje nowy domyślny
 * (zachowuje zmiany użytkownika), a polska nazwa dalej działa jako alias w `show`.
 */
export function migratePresets(saved: Record<string, string[]>, defaults: Record<string, string[]>): Record<string, string[]> {
	const out: Record<string, string[]> = { ...defaults };
	for (const [k, v] of Object.entries(saved)) {
		const renamed = LEGACY_PRESETS[k.toLowerCase()];
		if (renamed) out[renamed] = v;
		else out[k] = v;
	}
	return out;
}

export type Layout = "full" | "compact";

export interface ViewFilters {
	skills?: string[];
	spells?: { prepared_only?: boolean; levels?: number[] };
	inventory?: { equipped_only?: boolean };
}

export interface ResolvedView {
	ids: string[]; // id sekcji, w tym "custom.<id>"
	layout: Layout;
	filters: ViewFilters;
	errors: string[];
}

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);

/** "a, b" / ["a", "b"] / "a" → lista */
export function toList(v: unknown): string[] {
	if (Array.isArray(v)) return v.flatMap((x) => toList(x));
	if (typeof v === "string") return v.split(",").map((s) => s.trim()).filter(Boolean);
	return [];
}

/** Rozwija zestawy i sprawdza id. `custom.<id>` jest zawsze dozwolone (pole może istnieć u innej postaci). */
function expand(tokens: string[], presets: Record<string, string[]>, errors: string[], depth = 0): string[] {
	const out: string[] = [];
	for (const raw of tokens) {
		const t = raw.trim();
		// Stare (polskie) nazwy zestawów z notatek sprzed tłumaczenia działają dalej
		const wanted = LEGACY_PRESETS[t.toLowerCase()] && !presets[t] ? LEGACY_PRESETS[t.toLowerCase()] : t;
		const presetKey = Object.keys(presets).find((k) => k.toLowerCase() === wanted.toLowerCase());
		if (presetKey && depth < 3) out.push(...expand(presets[presetKey], presets, errors, depth + 1));
		else if (SECTION_LABELS[t.toLowerCase()]) out.push(t.toLowerCase());
		else if (/^custom\.[\w-]+$/i.test(t)) out.push(`custom.${t.slice(7)}`);
		else errors.push(`Unknown section or preset "${t}".`);
	}
	return out;
}

export function resolveView(
	cfg: unknown,
	defaults: string[],
	presets: Record<string, string[]>,
	defaultLayout: Layout = "full"
): ResolvedView {
	const c = isObj(cfg) ? cfg : {};
	const errors: string[] = [];
	const show = c.show === undefined ? defaults : toList(c.show);
	const ids = expand(show, presets, errors);
	const hidden = new Set(expand(toList(c.hide), presets, errors));
	const unique = [...new Set(ids)].filter((id) => !hidden.has(id));

	const layout: Layout = c.layout === "compact" || c.layout === "full" ? c.layout : defaultLayout;
	if (c.layout !== undefined && c.layout !== "compact" && c.layout !== "full") errors.push(`Unknown layout "${String(c.layout)}" — available: full, compact.`);

	const filters: ViewFilters = {};
	if (c.skills !== undefined) filters.skills = toList(c.skills).map((s) => s.toLowerCase());
	if (isObj(c.spells))
		filters.spells = {
			prepared_only: c.spells.prepared_only === true,
			levels: Array.isArray(c.spells.levels) ? c.spells.levels.filter((x): x is number => typeof x === "number") : undefined,
		};
	if (isObj(c.inventory)) filters.inventory = { equipped_only: c.inventory.equipped_only === true };

	if (errors.length) errors.push(`Available sections: ${SECTION_IDS.join(", ")}${Object.keys(presets).length ? `; presets: ${Object.keys(presets).join(", ")}` : ""}; custom fields: custom.<id>.`);
	return { ids: unique, layout, filters, errors };
}

/** "nazwa: a, b" w liniach ↔ zestawy (do pola w ustawieniach). */
export function parsePresets(text: string): Record<string, string[]> {
	const out: Record<string, string[]> = {};
	for (const line of text.split(/\r?\n/)) {
		const m = line.match(/^\s*([^:#]+?)\s*:\s*(.+)$/);
		if (m) out[m[1]] = toList(m[2]);
	}
	return out;
}

export const formatPresets = (p: Record<string, string[]>) =>
	Object.entries(p)
		.map(([k, v]) => `${k}: ${v.join(", ")}`)
		.join("\n");
