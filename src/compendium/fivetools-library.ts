import { CompendiumEntry, MaterialType, arr, isObj, str } from "./common";
import { ConvertContext, Fluff, buildFluff, convertFiveTools, fluffKey, magicVariantToItem } from "./fivetools";
import { resolveCopy } from "./fivetools-copy";

/*
 * Biblioteka 5etools: pełny folder `data/` z 5etools (online, ZIP albo folder) → lista książek → notatki.
 * Użytkownik wskazuje źródło raz, potem tylko zaznacza książki, które posiada.
 * Ten moduł NIE importuje „obsidian” — dostęp do plików wstrzykuje `DataSource` (library-sources.ts).
 */

type Obj = Record<string, unknown>;

/** Dostęp do plików wewnątrz folderu `data/` (ścieżki względne, np. "spells/index.json"). */
export interface DataSource {
	label: string;
	read(rel: string): Promise<string>;
}

export type BookGroup = "core" | "supplement" | "setting" | "adventure" | "other";
export type Edition = "2014" | "2024";
export type ReprintMode = "newest" | "all";
export type ImageMode = "none" | "links" | "tokens" | "all";

export const GROUP_LABELS: Record<BookGroup, string> = {
	core: "Core rulebooks",
	supplement: "Supplements",
	setting: "Campaign settings",
	adventure: "Adventures",
	other: "Other",
};
export const GROUP_ORDER: BookGroup[] = ["core", "supplement", "setting", "adventure", "other"];

/** Gotowe zestawy do szybkiego zaznaczenia. */
export const QUICK_PICKS: { label: string; books: string[] }[] = [
	{ label: "Core 2024", books: ["XPHB", "XDMG", "XMM"] },
	{ label: "Core 2014", books: ["PHB", "DMG", "MM"] },
];

export interface BookInfo {
	id: string; // skrót źródła, np. "XPHB"
	name: string;
	group: BookGroup;
	published?: string;
	edition: Edition;
	kinds: MaterialType[]; // co da się z niej zaimportować
	items: number; // liczba przedmiotów (znana od razu; czary i potwory liczymy przy podglądzie)
}

export interface Catalog {
	books: BookInfo[];
	version?: string; // wersja danych 5etools (z changelog.json), do wykrywania aktualizacji
}

export interface PlanOptions {
	books: string[];
	kinds: MaterialType[];
	reprints: ReprintMode;
	images: ImageMode;
	imageBase?: string;
	statblocks: boolean;
	onProgress: (text: string) => void;
	isCancelled: () => boolean;
}

export interface Plan {
	entries: CompendiumEntry[];
	warnings: string[];
	perBook: Record<string, Partial<Record<MaterialType, number>>>;
	reprintsSkipped: number;
}

/* ---------------- położenie folderu data/ ---------------- */

/** Pliki, po których rozpoznajemy folder `data/` 5etools. */
export const DATA_MARKERS = ["spells/index.json", "bestiary/index.json", "items.json"];

/**
 * Z listy ścieżek (np. wpisów ZIP) wybiera prefiks folderu `data/`, np. "plutonium/data/".
 * Zwraca undefined, gdy to nie są dane 5etools.
 */
export function findDataPrefix(paths: string[]): string | undefined {
	const candidates = paths
		.map((p) => p.replace(/\\/g, "/"))
		.filter((p) => p.endsWith("/spells/index.json") || p === "spells/index.json")
		.map((p) => p.slice(0, -"spells/index.json".length))
		// Folder musi mieć też bestiariusz — odrzuca przypadkowe pliki o tej samej nazwie
		.filter((pre) => paths.some((p) => p.replace(/\\/g, "/") === `${pre}bestiary/index.json`))
		.sort((a, b) => a.length - b.length);
	return candidates[0];
}

/* ---------------- katalog ---------------- */

const GROUPS: Record<string, BookGroup> = {
	core: "core", supplement: "supplement", "supplement-alt": "supplement", setting: "setting", "setting-alt": "setting",
};

/** Książki wydane od premiery PHB 2024 traktujemy jako zasady 2024. */
const editionOf = (published?: string): Edition => (published && published >= "2024-09-01" ? "2024" : "2014");

export class FiveToolsLibrary {
	private cache = new Map<string, unknown>();

	constructor(readonly source: DataSource) {}

	private async json(rel: string): Promise<unknown> {
		if (!this.cache.has(rel)) this.cache.set(rel, JSON.parse(await this.source.read(rel)));
		return this.cache.get(rel);
	}

	private async optional(rel: string): Promise<unknown> {
		try {
			return await this.json(rel);
		} catch {
			return undefined;
		}
	}

	private async index(rel: string): Promise<Record<string, string>> {
		const j = await this.optional(rel);
		const out: Record<string, string> = {};
		if (isObj(j)) for (const [k, v] of Object.entries(j)) if (typeof v === "string") out[k] = v;
		return out;
	}

	/** Lista książek z liczbą przedmiotów i rodzajami materiałów. Wymaga tylko kilku plików. */
	async catalog(): Promise<Catalog> {
		const [books, adventures, spellIdx, monsterIdx, changelog] = await Promise.all([
			this.optional("books.json"),
			this.optional("adventures.json"),
			this.index("spells/index.json"),
			this.index("bestiary/index.json"),
			this.optional("changelog.json"),
		]);
		if (!Object.keys(spellIdx).length && !Object.keys(monsterIdx).length) throw new Error("this does not look like a 5etools data/ folder (no spells/index.json or bestiary/index.json)");

		const itemCounts = new Map<string, number>();
		for (const [file, key] of [["items.json", "item"], ["items-base.json", "baseitem"], ["magicvariants.json", "magicvariant"]] as const) {
			const j = await this.optional(file);
			for (const it of arr(isObj(j) ? j[key] : undefined)) {
				if (!isObj(it)) continue;
				const src = str(it.source) ?? (key === "magicvariant" ? str(isObj(it.inherits) ? it.inherits.source : undefined) : undefined);
				if (src) itemCounts.set(src, (itemCounts.get(src) ?? 0) + 1);
			}
		}

		const meta = new Map<string, { name: string; group: BookGroup; published?: string }>();
		for (const b of arr(isObj(books) ? books.book : [])) {
			if (isObj(b) && str(b.id)) meta.set(b.id as string, { name: str(b.name) ?? (b.id as string), group: GROUPS[str(b.group) ?? ""] ?? "other", published: str(b.published) });
		}
		for (const a of arr(isObj(adventures) ? adventures.adventure : [])) {
			if (isObj(a) && str(a.id) && !meta.has(a.id as string)) meta.set(a.id as string, { name: str(a.name) ?? (a.id as string), group: "adventure", published: str(a.published) });
		}

		const ids = new Set([...Object.keys(spellIdx), ...Object.keys(monsterIdx), ...itemCounts.keys()]);
		const out: BookInfo[] = [];
		for (const id of ids) {
			const m = meta.get(id);
			const kinds: MaterialType[] = [];
			if (spellIdx[id]) kinds.push("spell");
			if (itemCounts.get(id)) kinds.push("item");
			if (monsterIdx[id]) kinds.push("monster");
			out.push({ id, name: m?.name ?? id, group: m?.group ?? "other", published: m?.published, edition: editionOf(m?.published), kinds, items: itemCounts.get(id) ?? 0 });
		}
		out.sort((a, b) => a.name.localeCompare(b.name));
		const last = Array.isArray(changelog) ? changelog[changelog.length - 1] : undefined;
		return { books: out, version: isObj(last) ? str(last.ver) : undefined };
	}

	/* ---------------- plan importu ---------------- */

	/** Wczytuje wybrane książki i przygotowuje notatki (bez zapisu). */
	async plan(opts: PlanOptions): Promise<Plan> {
		const books = new Set(opts.books);
		const warnings: string[] = [];
		const warn = (m: string) => warnings.push(m);
		const progress = opts.onProgress;
		const catalog = await this.catalog();
		const bookName = new Map(catalog.books.map((b) => [b.id, b.name]));

		// Wpisy wszystkich wczytanych plików danego rodzaju: klucz „nazwa|źródło” (małe litery)
		const pools: Record<MaterialType, Map<string, Obj>> = { spell: new Map(), item: new Map(), monster: new Map() };
		const fluffPools: Record<MaterialType, Map<string, Obj>> = { spell: new Map(), item: new Map(), monster: new Map() };
		const key = (name: unknown, source: unknown) => `${name}|${source}`.toLowerCase();
		const add = (pool: Map<string, Obj>, list: unknown, map?: (o: Obj) => Obj) => {
			for (const o of arr(list)) if (isObj(o) && str(o.name)) {
				const obj = map ? map(o) : o;
				pool.set(key(obj.name, obj.source), obj);
			}
		};

		// Pliki z indeksu ładujemy po źródłach; kopie (_copy) mogą sięgać do innych książek — doczytujemy je
		const loaded = new Set<string>();
		const loadIndexed = async (kind: "spell" | "monster", src: string, fluff: boolean) => {
			const dir = kind === "spell" ? "spells" : "bestiary";
			const idx = await this.index(`${dir}/${fluff ? "fluff-index" : "index"}.json`);
			const file = idx[src];
			const id = `${dir}/${fluff}/${src}`;
			if (!file || loaded.has(id)) return;
			loaded.add(id);
			progress(`Reading ${file}…`);
			try {
				const j = await this.json(`${dir}/${file}`);
				const arrKey = fluff ? `${kind}Fluff` : kind;
				add(fluff ? fluffPools[kind] : pools[kind], isObj(j) ? j[arrKey] : undefined);
			} catch (e) {
				warn(`${file}: ${(e as Error).message}`);
			}
		};
		/** Doczytuje książki, z których kopiują wpisy (łańcuchy do kilku poziomów). */
		const loadCopyBases = async (kind: "spell" | "monster", pool: Map<string, Obj>, fluff: boolean) => {
			for (let round = 0; round < 5; round++) {
				const missing = new Set<string>();
				for (const o of pool.values()) {
					const c = o._copy;
					if (isObj(c) && !pool.has(key(c.name, c.source)) && str(c.source)) missing.add(c.source as string);
				}
				const before = loaded.size;
				for (const src of missing) await loadIndexed(kind, src, fluff);
				if (loaded.size === before) return;
			}
		};

		const wantSpells = opts.kinds.includes("spell");
		const wantItems = opts.kinds.includes("item");
		const wantMonsters = opts.kinds.includes("monster");

		for (const src of books) {
			if (opts.isCancelled()) break;
			if (wantSpells) await loadIndexed("spell", src, false);
			if (wantMonsters) await loadIndexed("monster", src, false);
			// Pliki fluff: opisy (lore) zawsze, obrazy według ustawienia
			if (wantSpells) await loadIndexed("spell", src, true);
			if (wantMonsters) await loadIndexed("monster", src, true);
		}
		if (wantSpells) await loadCopyBases("spell", pools.spell, false);
		if (wantMonsters) await loadCopyBases("monster", pools.monster, false);
		if (wantSpells) await loadCopyBases("spell", fluffPools.spell, true);
		if (wantMonsters) await loadCopyBases("monster", fluffPools.monster, true);

		if (wantItems) {
			progress("Reading items…");
			const get = async (f: string, k: string) => {
				const j = await this.optional(f);
				return isObj(j) ? j[k] : undefined;
			};
			add(pools.item, await get("items-base.json", "baseitem"));
			add(pools.item, await get("items.json", "item"));
			// Warianty: kopie (_copy) zmieniają pola surowego wpisu (np. inherits.entries), więc
			// rozwiązujemy je przed zamianą na zwykły przedmiot
			const variants = new Map<string, Obj>();
			add(variants, await get("magicvariants.json", "magicvariant"), (v) => ({ ...v, source: str(v.source) ?? str(isObj(v.inherits) ? v.inherits.source : undefined) }));
			for (const v of variants.values()) {
				try {
					pools.item.set(key(v.name, v.source), magicVariantToItem(resolveCopy(v, (n, s) => variants.get(key(n, s)), warn)));
				} catch (e) {
					warn(`${v.name}: ${(e as Error).message}`);
				}
			}
			add(fluffPools.item, await get("fluff-items.json", "itemFluff"));
		}

		// Klasy czarów (spells/sources.json) i grupy legendarne (akcje legowiska)
		const spellSources = wantSpells ? await this.optional("spells/sources.json") : undefined;
		const spellClasses = (name: string, source: string): string[] | undefined => {
			const bySrc = isObj(spellSources) ? spellSources[source] : undefined;
			const entry = isObj(bySrc) ? bySrc[name] : undefined;
			if (!isObj(entry)) return undefined;
			// Klasy z podręczników gracza albo z zaznaczonych książek (pomijamy klasy z cudzych dodatków)
			const ok = (src: string | undefined) => !src || src === "PHB" || src === "XPHB" || books.has(src);
			const names = arr(entry.class).filter(isObj).filter((c) => ok(str(c.source))).map((c) => str(c.name));
			return [...new Set(names.filter((x): x is string => !!x))];
		};
		const groups = new Map<string, Obj>();
		if (wantMonsters) {
			const lg = await this.optional("bestiary/legendarygroups.json");
			for (const g of arr(isObj(lg) ? lg.legendaryGroup : [])) if (isObj(g)) groups.set(key(g.name, g.source), g);
		}

		const fluffCache = new Map<string, Fluff>();
		const fluff = new Map<string, Fluff>();
		const base = opts.images === "none" ? undefined : resolveImageBase(opts.imageBase, this.source.label);
		const ctx: ConvertContext = {
			statblocks: opts.statblocks,
			fluffImages: opts.images === "all" || opts.images === "links",
			tokens: opts.images !== "none",
			imageBase: base,
			fluff,
			spellClasses,
			legendaryGroup: (n, s) => {
				const g = groups.get(key(n, s));
				return g ? resolveCopy(g, (bn, bs) => groups.get(key(bn, bs)), warn) : undefined;
			},
		};

		const entries: CompendiumEntry[] = [];
		const perBook: Plan["perBook"] = {};
		let reprintsSkipped = 0;
		const reprintedInSelection = (o: Obj) =>
			arr(o.reprintedAs).some((r) => {
				const uid = isObj(r) ? str(r.uid) : str(r);
				const src = uid?.split("|")[1];
				return !!src && [...books].some((b) => b.toLowerCase() === src.toLowerCase());
			});

		for (const kind of opts.kinds) {
			const pool = pools[kind];
			const fpool = fluffPools[kind];
			let done = 0;
			for (const raw of pool.values()) {
				if (opts.isCancelled()) break;
				const src = str(raw.source);
				if (!src || !books.has(src)) continue;
				if (++done % 200 === 0) progress(`Preparing notes… ${entries.length}`);
				try {
					const o = resolveCopy(raw, (n, s) => pool.get(key(n, s)), warn);
					if (opts.reprints === "newest" && reprintedInSelection(raw)) {
						reprintsSkipped++;
						continue;
					}
					const name = str(o.name) ?? "?";
					const fk = fluffKey(kind, name, src);
					if (!fluffCache.has(fk)) {
						const f = fpool.get(key(name, src));
						if (f) {
							try {
								fluffCache.set(fk, buildFluff(resolveCopy(f, (n, s) => fpool.get(key(n, s)), () => {}), base));
							} catch {
								/* brak bazowego fluffu — to tylko opis */
							}
						}
					}
					const fl = fluffCache.get(fk);
					if (fl) fluff.set(fk, fl);
					entries.push(convertFiveTools(kind, o, src, bookName.get(src) ?? src, ctx));
					const pb = (perBook[src] ??= {});
					pb[kind] = (pb[kind] ?? 0) + 1;
				} catch (e) {
					warn(`${raw.name} (${src}): ${(e as Error).message}`);
				}
			}
		}
		progress(`Prepared ${entries.length} notes`);
		return { entries, warnings: [...new Set(warnings)], perBook, reprintsSkipped };
	}
}

/**
 * Adres obrazów 5etools. Ścieżki w danych (np. "spells/XPHB/Fireball.webp") są liczone od folderu `img/`, więc:
 *  - główny adres strony ("https://5e.tools/") → dopisujemy "img/",
 *  - puste pole przy źródle online → `<strona>/img/` (dane leżą w `<strona>/data/`),
 *  - adres lub folder wskazujący już na img/ (albo jego kopię) zostaje bez zmian.
 */
export function resolveImageBase(imageBase: string | undefined, dataLabel?: string): string | undefined {
	let b = imageBase?.trim();
	if (!b && dataLabel && /^https?:\/\//i.test(dataLabel)) b = dataLabel.replace(/\/+$/, "").replace(/\/data$/, "") + "/img/";
	if (!b) return undefined;
	const site = b.match(/^(https?:\/\/[^/]+)\/?$/i);
	if (site) b = `${site[1]}/img/`;
	return b.replace(/\/*$/, "/");
}

/** Szacowany rozmiar obrazów do pobrania — tokeny ok. 40 KB, ilustracje ok. 250 KB. */
export function estimateImages(entries: CompendiumEntry[]): { count: number; mb: number } {
	let count = 0;
	let kb = 0;
	for (const e of entries)
		for (const url of e.images.slice(0, 4)) {
			count++;
			kb += /\/tokens\//.test(url) ? 40 : 250;
		}
	return { count, mb: Math.max(1, Math.round(kb / 1024)) };
}
