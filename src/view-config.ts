/*
 * Konfiguracja widoku karty: które sekcje, w jakiej kolejności, w jakim układzie i z jakimi filtrami.
 * Bez zależności od Obsidiana — testowalne w Node.
 */

export const SECTION_LABELS: Record<string, string> = {
	header: "Nagłówek",
	combat: "Walka",
	hp: "Punkty wytrzymałości",
	ac: "KP",
	passive: "Pasywna percepcja",
	conditions: "Stany",
	abilities: "Cechy",
	saves: "Rzuty obronne",
	skills: "Umiejętności",
	attacks: "Ataki",
	spellcasting: "Rzucanie czarów",
	spells: "Czary",
	inventory: "Ekwipunek",
	coins: "Monety",
	features: "Zdolności",
	feats: "Atuty",
	proficiencies: "Biegłości",
	personality: "Osobowość",
	notes: "Notatki",
	custom: "Własne pola",
};

export const SECTION_IDS = Object.keys(SECTION_LABELS);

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
		const presetKey = Object.keys(presets).find((k) => k.toLowerCase() === t.toLowerCase());
		if (presetKey && depth < 3) out.push(...expand(presets[presetKey], presets, errors, depth + 1));
		else if (SECTION_LABELS[t.toLowerCase()]) out.push(t.toLowerCase());
		else if (/^custom\.[\w-]+$/i.test(t)) out.push(`custom.${t.slice(7)}`);
		else errors.push(`Nieznana sekcja lub zestaw „${t}”.`);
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
	if (c.layout !== undefined && c.layout !== "compact" && c.layout !== "full") errors.push(`Nieznany układ „${String(c.layout)}” — dostępne: full, compact.`);

	const filters: ViewFilters = {};
	if (c.skills !== undefined) filters.skills = toList(c.skills).map((s) => s.toLowerCase());
	if (isObj(c.spells))
		filters.spells = {
			prepared_only: c.spells.prepared_only === true,
			levels: Array.isArray(c.spells.levels) ? c.spells.levels.filter((x): x is number => typeof x === "number") : undefined,
		};
	if (isObj(c.inventory)) filters.inventory = { equipped_only: c.inventory.equipped_only === true };

	if (errors.length) errors.push(`Dostępne sekcje: ${SECTION_IDS.join(", ")}${Object.keys(presets).length ? `; zestawy: ${Object.keys(presets).join(", ")}` : ""}; własne pola: custom.<id>.`);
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
