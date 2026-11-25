import { CompendiumEntry, EntryKind, MaterialType, OptionType, arr, crToString, isObj, num, str } from "./common";
import { ConvertContext, Fluff, buildFluff, convertFiveTools, fluffKey, magicVariantToItem } from "./fivetools";
import { resolveCopy } from "./fivetools-copy";
import { ClassLookup, classFeatureKey, convertOption, mergeSubrace, optionDetail, subclassFeatureKey } from "./fivetools-options";

/*
 * Biblioteka 5etools: pełny folder `data/` z 5etools (online, ZIP albo folder) → lista książek → notatki.
 * Użytkownik wskazuje źródło raz, potem tylko zaznacza książki, które posiada.
 * Ten sam folder służy też do importu pojedynczych wpisów (`browse` + `plan` z `pick`).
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

/** Wskazanie jednego wpisu (import pojedynczych wpisów). */
export interface EntryPick {
	kind: EntryKind;
	name: string;
	source: string;
}

export interface PlanOptions {
	books: string[];
	kinds: EntryKind[];
	reprints: ReprintMode;
	images: ImageMode;
	imageBase?: string;
	statblocks: boolean;
	/** Tylko te wpisy (zamiast całych książek). Książki z `books` muszą obejmować ich źródła. */
	pick?: EntryPick[];
	/** Podklasy w notatce klasy: z tych książek (zawsze też z książki klasy) albo "all". Domyślnie `books`. */
	subclassBooks?: string[] | "all";
	onProgress: (text: string) => void;
	isCancelled: () => boolean;
}

export interface Plan {
	entries: CompendiumEntry[];
	warnings: string[];
	perBook: Record<string, Partial<Record<EntryKind, number>>>;
	reprintsSkipped: number;
}

/** Wiersz listy wyników przy imporcie pojedynczych wpisów. */
export interface BrowseEntry {
	kind: EntryKind;
	name: string;
	source: string;
	sourceName: string;
	detail: string;
	edition: Edition;
	/** Nowsza wersja istnieje w innej książce (np. PHB → XPHB). */
	reprinted: boolean;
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

/** Pliki opcji postaci: plik danych, klucz tablicy, plik fluff, klucz fluff. */
const OPTION_FILES: Record<Exclude<OptionType, "class">, { file: string; key: string; fluff: string; fluffKey: string }> = {
	background: { file: "backgrounds.json", key: "background", fluff: "fluff-backgrounds.json", fluffKey: "backgroundFluff" },
	species: { file: "races.json", key: "race", fluff: "fluff-races.json", fluffKey: "raceFluff" },
	feat: { file: "feats.json", key: "feat", fluff: "fluff-feats.json", fluffKey: "featFluff" },
};

const SCHOOL_NAMES: Record<string, string> = {
	A: "Abjuration", C: "Conjuration", D: "Divination", E: "Enchantment", V: "Evocation", I: "Illusion", N: "Necromancy", T: "Transmutation", P: "Psionic",
};

type Pools = Record<EntryKind, Map<string, Obj>>;
const emptyPools = (): Pools => ({
	spell: new Map(), item: new Map(), monster: new Map(), background: new Map(), species: new Map(), feat: new Map(), class: new Map(),
});
const key = (name: unknown, source: unknown) => `${name}|${source}`.toLowerCase();

/** Cechy i podklasy wczytane z plików klas. */
interface ClassData {
	features: Map<string, Obj>;
	subFeatures: Map<string, Obj>;
	subclasses: Obj[];
}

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

	/** Pełne nazwy i grupy książek (books.json + adventures.json). */
	private async bookMeta(): Promise<Map<string, { name: string; group: BookGroup; published?: string }>> {
		const [books, adventures] = await Promise.all([this.optional("books.json"), this.optional("adventures.json")]);
		const meta = new Map<string, { name: string; group: BookGroup; published?: string }>();
		for (const b of arr(isObj(books) ? books.book : [])) {
			if (isObj(b) && str(b.id)) meta.set(b.id as string, { name: str(b.name) ?? (b.id as string), group: GROUPS[str(b.group) ?? ""] ?? "other", published: str(b.published) });
		}
		for (const a of arr(isObj(adventures) ? adventures.adventure : [])) {
			if (isObj(a) && str(a.id) && !meta.has(a.id as string)) meta.set(a.id as string, { name: str(a.name) ?? (a.id as string), group: "adventure", published: str(a.published) });
		}
		return meta;
	}

	/** Lista książek z liczbą przedmiotów i rodzajami materiałów. Wymaga tylko kilku plików. */
	async catalog(): Promise<Catalog> {
		const [meta, spellIdx, monsterIdx, changelog] = await Promise.all([
			this.bookMeta(),
			this.index("spells/index.json"),
			this.index("bestiary/index.json"),
			this.optional("changelog.json"),
		]);
		if (!Object.keys(spellIdx).length && !Object.keys(monsterIdx).length) throw new Error("this does not look like a 5etools data/ folder (no spells/index.json or bestiary/index.json)");

		const itemCounts = new Map<string, number>();
		for (const [file, k] of [["items.json", "item"], ["items-base.json", "baseitem"], ["magicvariants.json", "magicvariant"]] as const) {
			const j = await this.optional(file);
			for (const it of arr(isObj(j) ? j[k] : undefined)) {
				if (!isObj(it)) continue;
				const src = str(it.source) ?? (k === "magicvariant" ? str(isObj(it.inherits) ? it.inherits.source : undefined) : undefined);
				if (src) itemCounts.set(src, (itemCounts.get(src) ?? 0) + 1);
			}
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

	/* ---------------- wczytywanie wpisów ---------------- */

	/**
	 * Wczytuje surowe wpisy wybranych rodzajów. `books` = null → wszystkie książki (lista do wyszukiwania).
	 * Czary i potwory leżą w osobnych plikach na książkę (index.json), reszta — we wspólnych plikach.
	 */
	private async loadPools(kinds: EntryKind[], books: Set<string> | null, withFluff: boolean, progress: (t: string) => void, warn: (m: string) => void) {
		const pools = emptyPools();
		const fluffPools = emptyPools();
		const classes: ClassData = { features: new Map(), subFeatures: new Map(), subclasses: [] };
		const add = (pool: Map<string, Obj>, list: unknown, map?: (o: Obj) => Obj) => {
			for (const o of arr(list)) if (isObj(o) && str(o.name)) {
				const obj = map ? map(o) : o;
				pool.set(key(obj.name, obj.source), obj);
			}
		};
		const get = async (f: string, k: string) => {
			const j = await this.optional(f);
			return isObj(j) ? j[k] : undefined;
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
				add(fluff ? fluffPools[kind] : pools[kind], isObj(j) ? j[fluff ? `${kind}Fluff` : kind] : undefined);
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

		for (const kind of ["spell", "monster"] as const) {
			if (!kinds.includes(kind)) continue;
			const dir = kind === "spell" ? "spells" : "bestiary";
			const srcs = books ?? new Set(Object.keys(await this.index(`${dir}/index.json`)));
			for (const src of srcs) {
				await loadIndexed(kind, src, false);
				// Pliki fluff: opisy (lore) zawsze, obrazy według ustawienia
				if (withFluff) await loadIndexed(kind, src, true);
			}
			await loadCopyBases(kind, pools[kind], false);
			if (withFluff) await loadCopyBases(kind, fluffPools[kind], true);
		}

		if (kinds.includes("item")) {
			progress("Reading items…");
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
			if (withFluff) add(fluffPools.item, await get("fluff-items.json", "itemFluff"));
		}

		for (const kind of ["background", "species", "feat"] as const) {
			if (!kinds.includes(kind)) continue;
			const f = OPTION_FILES[kind];
			progress(`Reading ${f.file}…`);
			add(pools[kind], await get(f.file, f.key));
			if (withFluff) add(fluffPools[kind], await get(f.fluff, f.fluffKey));
		}
		if (kinds.includes("species")) {
			// Podrasy jako osobne wpisy „Elf (High)” (podrasy bez nazwy to wariant bazowy rasy)
			const races = pools.species;
			for (const sub of arr(await get("races.json", "subrace"))) {
				if (!isObj(sub) || !str(sub.name)) continue;
				const raw = races.get(key(sub.raceName, sub.raceSource));
				if (!raw) continue;
				try {
					const race = resolveCopy(raw, (n, s) => races.get(key(n, s)), warn);
					const merged = mergeSubrace(race, sub);
					delete merged._copy;
					races.set(key(merged.name, merged.source), merged);
				} catch (e) {
					warn(`${sub.name} (${sub.raceName}): ${(e as Error).message}`);
				}
			}
		}

		if (kinds.includes("class")) {
			const idx = await this.index("class/index.json");
			for (const file of Object.values(idx)) {
				progress(`Reading ${file}…`);
				let j: unknown;
				try {
					j = await this.json(`class/${file}`);
				} catch (e) {
					warn(`${file}: ${(e as Error).message}`);
					continue;
				}
				if (!isObj(j)) continue;
				add(pools.class, j.class);
				for (const f of arr(j.classFeature).filter(isObj)) {
					const cs = str(f.classSource) ?? "PHB";
					classes.features.set(classFeatureKey(str(f.name) ?? "", str(f.className) ?? "", cs, num(f.level) ?? 1, str(f.source) ?? cs), f);
				}
				for (const f of arr(j.subclassFeature).filter(isObj)) {
					const cs = str(f.classSource) ?? "PHB";
					const scs = str(f.subclassSource) ?? "PHB";
					classes.subFeatures.set(
						subclassFeatureKey(str(f.name) ?? "", str(f.className) ?? "", cs, str(f.subclassShortName) ?? "", scs, num(f.level) ?? 1, str(f.source) ?? scs),
						f
					);
				}
				classes.subclasses.push(...arr(j.subclass).filter(isObj));
			}
		}
		return { pools, fluffPools, classes };
	}

	/* ---------------- lista do wyszukiwania ---------------- */

	/** Wszystkie wpisy danego rodzaju ze wszystkich książek — do importu pojedynczych wpisów. */
	async browse(kind: EntryKind, onProgress: (t: string) => void = () => {}): Promise<{ entries: BrowseEntry[]; warnings: string[] }> {
		const warnings: string[] = [];
		const warn = (m: string) => warnings.push(m);
		const [meta, { pools }] = await Promise.all([this.bookMeta(), this.loadPools([kind], null, false, onProgress, warn)]);
		const pool = pools[kind];
		const out: BrowseEntry[] = [];
		for (const raw of pool.values()) {
			const src = str(raw.source);
			if (!src) continue;
			let o = raw;
			try {
				o = resolveCopy(raw, (n, s) => pool.get(key(n, s)), () => {});
			} catch {
				/* opis skrócony — pełna konwersja zgłosi problem przy imporcie */
			}
			const m = meta.get(src);
			out.push({
				kind,
				name: str(o.name) ?? "?",
				source: src,
				sourceName: m?.name ?? src,
				detail: browseDetail(kind, o),
				edition: editionOf(m?.published),
				reprinted: arr(raw.reprintedAs).length > 0,
			});
		}
		out.sort((a, b) => a.name.localeCompare(b.name) || a.sourceName.localeCompare(b.sourceName));
		return { entries: out, warnings: [...new Set(warnings)] };
	}

	/* ---------------- plan importu ---------------- */

	/** Wczytuje wybrane książki (albo wpisy z `pick`) i przygotowuje notatki (bez zapisu). */
	async plan(opts: PlanOptions): Promise<Plan> {
		const books = new Set([...opts.books, ...(opts.pick ?? []).map((p) => p.source)]);
		const picked = opts.pick ? new Set(opts.pick.map((p) => `${p.kind}|${key(p.name, p.source)}`)) : null;
		const kinds = opts.pick ? [...new Set(opts.pick.map((p) => p.kind))] : opts.kinds;
		const warnings: string[] = [];
		const warn = (m: string) => warnings.push(m);
		const progress = opts.onProgress;
		const meta = await this.bookMeta();
		const bookName = (id: string) => meta.get(id)?.name ?? id;

		const { pools, fluffPools, classes } = await this.loadPools(kinds, books, true, progress, warn);

		// Klasy czarów (spells/sources.json) i grupy legendarne (akcje legowiska)
		const spellSources = kinds.includes("spell") ? await this.optional("spells/sources.json") : undefined;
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
		if (kinds.includes("monster")) {
			const lg = await this.optional("bestiary/legendarygroups.json");
			for (const g of arr(isObj(lg) ? lg.legendaryGroup : [])) if (isObj(g)) groups.set(key(g.name, g.source), g);
		}

		const subBooks = opts.subclassBooks ?? opts.books;
		const classLookup: ClassLookup = {
			classFeature: (n, cn, cs, l, s) => classes.features.get(classFeatureKey(n, cn, cs, l, s)),
			subclassFeature: (n, cn, cs, sc, scs, l, s) => classes.subFeatures.get(subclassFeatureKey(n, cn, cs, sc, scs, l, s)),
			subclasses: (cn, cs) =>
				classes.subclasses.filter((sc) => {
					if (str(sc.className) !== cn || (str(sc.classSource) ?? "PHB") !== cs) return false;
					const src = str(sc.source) ?? "";
					return subBooks === "all" || src === cs || subBooks.includes(src);
				}),
			sourceName: bookName,
		};

		const fluffCache = new Map<string, Fluff>();
		const fluff = new Map<string, Fluff>();
		const base = opts.images === "none" ? undefined : resolveImageBase(opts.imageBase, this.source.label);
		const fluffImages = opts.images === "all" || opts.images === "links";
		const ctx: ConvertContext = {
			statblocks: opts.statblocks,
			fluffImages,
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

		for (const kind of kinds) {
			const pool = pools[kind];
			const fpool = fluffPools[kind];
			let done = 0;
			for (const raw of pool.values()) {
				if (opts.isCancelled()) break;
				const src = str(raw.source);
				if (!src || !books.has(src)) continue;
				if (picked && !picked.has(`${kind}|${key(raw.name, src)}`)) continue;
				if (++done % 200 === 0) progress(`Preparing notes… ${entries.length}`);
				try {
					const o = resolveCopy(raw, (n, s) => pool.get(key(n, s)), warn);
					if (!picked && opts.reprints === "newest" && reprintedInSelection(raw)) {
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
					entries.push(
						kind === "spell" || kind === "item" || kind === "monster"
							? convertFiveTools(kind, o, src, bookName(src), ctx)
							: convertOption(kind, o, src, bookName(src), { imageBase: base, fluffImages, lore: fl?.lore, images: fl?.images, classes: classLookup })
					);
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

/** Krótki opis na liście wyników: poziom i szkoła, CR i typ, rzadkość… */
function browseDetail(kind: EntryKind, o: Obj): string {
	if (kind === "spell") {
		const lvl = num(o.level) ?? 0;
		return [lvl === 0 ? "Cantrip" : `Level ${lvl}`, SCHOOL_NAMES[str(o.school) ?? ""] ?? str(o.school)].filter(Boolean).join(" · ");
	}
	if (kind === "monster") {
		const cr = isObj(o.cr) ? str(o.cr.cr) : str(o.cr) ?? crToString(num(o.cr));
		const type = typeof o.type === "string" ? o.type : isObj(o.type) && typeof o.type.type === "string" ? o.type.type : undefined;
		return [cr ? `CR ${cr}` : "", type ?? ""].filter(Boolean).join(" · ");
	}
	if (kind === "item") {
		const rarity = str(o.rarity);
		return rarity && rarity !== "none" ? rarity : "";
	}
	return optionDetail(kind, o);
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
