import { Component, ItemView, Keymap, MarkdownRenderer, Notice, TFile, ViewStateResult, WorkspaceLeaf, setIcon } from "obsidian";
import type CharacterSheetPlugin from "../../main";
import { findGenerated } from "../compendium/common";
import { HOVER_SOURCE } from "../sections";
import type { CompendiumHit } from "../compendium/index";
import { SingleImportModal } from "../compendium/single-import-modal";
import { addSpell, normalizeSpell, spellKey } from "../rules";
import {
	CAST_TIME_LABELS,
	CastTime,
	EMPTY_FILTER,
	SpellFacts,
	SpellFilter,
	TriState,
	activeFilters,
	characterClasses,
	matchSpell,
	maxSlotLevel,
	spellFacts,
} from "../spell-filter";
import type { CharacterData } from "../types";

export const VIEW_SPELLS = "dnd-spell-browser";

const MAX_ROWS = 300;
const levelLabel = (l: number) => (l === 0 ? "Cantrips" : `Level ${l}`);

interface Row {
	hit: CompendiumHit;
	facts: SpellFacts;
}

interface BrowserState {
	filter: SpellFilter;
	character: string | null; // ścieżka postaci; null = przypięta albo ostatnio otwarta
}

/**
 * Przeglądarka czarów z kompendium: wyszukiwanie (także w opisach) i filtry — poziom, szkoła,
 * klasa (również klasy wybranej postaci), rytuał, koncentracja, komponent M, czas rzucania, źródło,
 * „tylko poziomy, które postać może rzucić” i „na liście postaci / spoza niej”.
 * Kliknięcie rozwija opis czaru, „+” dopisuje czar do listy postaci.
 */
export class SpellBrowserView extends ItemView {
	private filter: SpellFilter = structuredClone(EMPTY_FILTER);
	private characterPath: string | null = null;
	private character: { file: TFile; data: CharacterData } | null = null;
	private characters: TFile[] = [];
	private expanded = new Set<string>();
	private texts = new Map<string, string>(); // ścieżka → treść notatki (małymi literami), do szukania w opisach
	private textsLoading: Promise<void> | null = null;
	private inner: Component | null = null;
	private listEl: HTMLElement | null = null;
	private countEl: HTMLElement | null = null;
	private filtersOpen = false;

	constructor(leaf: WorkspaceLeaf, private plugin: CharacterSheetPlugin) {
		super(leaf);
	}

	getViewType() {
		return VIEW_SPELLS;
	}
	getDisplayText() {
		return "Spell browser";
	}
	getIcon() {
		return "book-open";
	}

	getState(): Record<string, unknown> {
		return { filter: this.filter, character: this.characterPath } satisfies BrowserState as unknown as Record<string, unknown>;
	}

	async setState(state: unknown, result: ViewStateResult) {
		const s = state as Partial<BrowserState> | undefined;
		if (s?.filter) this.filter = { ...structuredClone(EMPTY_FILTER), ...s.filter };
		if (s && "character" in s) this.characterPath = s.character ?? null;
		await super.setState(state, result);
		await this.refresh();
	}

	async onOpen() {
		this.registerEvent(this.plugin.compendium.on("changed", () => {
			this.texts.clear();
			void this.refresh();
		}));
		// Otwarcie innej notatki zmienia postać tylko bez wyboru z listy — i tylko wtedy przerysowujemy
		this.registerEvent(this.app.workspace.on("file-open", async () => {
			if (this.characterPath) return;
			const next = await this.pickCharacter();
			if (next?.path !== this.character?.file.path) await this.refresh();
		}));
		this.registerEvent(
			this.app.metadataCache.on("changed", (f) => {
				if (f.path === this.character?.file.path) void this.refresh();
			})
		);
		await this.refresh();
	}

	async onClose() {
		this.contentEl.empty();
	}

	/** Pokaż czary dla tej postaci (np. przycisk „Browse spells” na karcie). */
	async showFor(file: TFile | null) {
		this.characterPath = file?.path ?? null;
		await this.refresh();
	}

	/* ---------------- dane ---------------- */

	private async pickCharacter(): Promise<TFile | null> {
		const byPath = (p: string | null) => {
			const f = p ? this.app.vault.getAbstractFileByPath(p) : null;
			return f instanceof TFile ? f : null;
		};
		if (this.characterPath) return byPath(this.characterPath);
		const pinned = byPath(this.plugin.settings.pinnedCharacter);
		if (pinned) return pinned;
		const active = this.app.workspace.getActiveFile();
		if (active && (await this.plugin.store.hasCharacter(active))) return active;
		return this.character && byPath(this.character.file.path) ? this.character.file : null;
	}

	async refresh() {
		this.characters = await this.plugin.store.findCharacters();
		const file = await this.pickCharacter();
		this.character = null;
		if (file) {
			try {
				const loaded = await this.plugin.store.load(file);
				if (loaded) this.character = { file, data: this.plugin.drafts.get(file.path) ?? loaded.data };
			} catch {
				/* błąd YAML — przeglądarka działa bez postaci */
			}
		}
		this.draw();
	}

	/** Klucze czarów z listy postaci (nazwa albo cel linku, małymi literami). */
	private onListKeys(): Set<string> {
		const out = new Set<string>();
		for (const s of this.character?.data.spells ?? []) {
			const k = spellKey(normalizeSpell(s).name).toLowerCase();
			out.add(k);
			out.add(k.split("/").pop()!);
		}
		return out;
	}

	private isOnList(r: Row, keys: Set<string>): boolean {
		const names = [r.facts.name, r.hit.file.basename, ...(Array.isArray(r.hit.fm.aliases) ? r.hit.fm.aliases : [])];
		return names.some((n) => typeof n === "string" && keys.has(n.toLowerCase()));
	}

	private rows(): Row[] {
		return this.plugin.compendium.list("spell").map((hit) => ({ hit, facts: spellFacts(hit.fm, hit.file.basename) }));
	}

	/** Treść notatek do szukania w opisach — wczytywana raz, po włączeniu opcji. */
	private loadTexts(rows: Row[]): Promise<void> {
		if (this.texts.size || this.textsLoading) return this.textsLoading ?? Promise.resolve();
		this.textsLoading = (async () => {
			for (const r of rows) {
				try {
					this.texts.set(r.hit.file.path, (await this.app.vault.cachedRead(r.hit.file)).toLowerCase());
				} catch {
					/* pomijamy nieczytelną notatkę */
				}
			}
		})().finally(() => (this.textsLoading = null));
		return this.textsLoading;
	}

	private saveState() {
		// Zapis stanu widoku (filtry zostają po ponownym uruchomieniu Obsidiana)
		this.app.workspace.requestSaveLayout();
	}

	/* ---------------- widok ---------------- */

	private draw() {
		if (this.inner) this.removeChild(this.inner);
		this.inner = this.addChild(new Component());
		const el = this.contentEl;
		el.empty();
		el.addClass("cs-view", "cs-spells-view");

		const all = this.rows();
		this.drawCharacterBar(el);
		if (!all.length) {
			el.createDiv({ cls: "cs-empty", text: "No spells in the compendium yet. Import some first — whole books, or just the spells you need." });
			const b = el.createEl("button", { text: "Import spells…", cls: "cs-btn mod-cta cs-add-row" });
			this.inner.registerDomEvent(b, "click", () => new SingleImportModal(this.plugin, "spell").open());
			return;
		}
		this.drawSearch(el);
		this.drawFilters(el, all);
		this.countEl = el.createDiv({ cls: "cs-label cs-spells-count" });
		this.listEl = el.createDiv({ cls: "cs-spells-list" });
		this.drawList();
	}

	private drawCharacterBar(el: HTMLElement) {
		const bar = el.createDiv({ cls: "cs-view-bar" });
		const sel = bar.createEl("select", { cls: "dropdown cs-spells-character", attr: { "aria-label": "Character" } });
		sel.createEl("option", { value: "", text: this.characterPath ? "Pinned / open character" : this.character ? `${this.character.file.basename} (pinned / open)` : "No character" });
		for (const f of this.characters) sel.createEl("option", { value: f.path, text: f.basename });
		sel.value = this.characterPath ?? "";
		this.inner!.registerDomEvent(sel, "change", () => {
			this.characterPath = sel.value || null;
			this.saveState();
			void this.refresh();
		});
		const imp = bar.createEl("button", { cls: "clickable-icon", attr: { "aria-label": "Import single spells" } });
		setIcon(imp, "download");
		this.inner!.registerDomEvent(imp, "click", () => new SingleImportModal(this.plugin, "spell").open());

		if (this.character) {
			const d = this.character.data;
			const classes = characterClasses(d.class);
			const max = maxSlotLevel(d.spellcasting?.slots);
			el.createDiv({
				cls: "cs-label cs-spells-who",
				text: [classes.join(" / ") || "no class", d.level ? `level ${d.level}` : "", max ? `slots up to level ${max}` : "no spell slots", `${(d.spells ?? []).length} spells on the list`]
					.filter(Boolean)
					.join(" · "),
			});
		}
	}

	private drawSearch(el: HTMLElement) {
		const row = el.createDiv({ cls: "cs-spells-search" });
		const input = row.createEl("input", { attr: { type: "search", placeholder: this.filter.text ? "Search names and descriptions…" : "Search spells…" } });
		input.value = this.filter.query;
		this.inner!.registerDomEvent(input, "input", () => {
			this.filter.query = input.value;
			this.drawList();
		});
		const l = row.createEl("label", { cls: "cs-single-toggle", attr: { title: "Also search the spell descriptions" } });
		const cb = l.createEl("input", { attr: { type: "checkbox" } });
		cb.checked = this.filter.text;
		l.appendText(" text");
		this.inner!.registerDomEvent(cb, "change", () => {
			this.filter.text = cb.checked;
			input.placeholder = cb.checked ? "Search names and descriptions…" : "Search spells…";
			this.saveState();
			this.drawList();
		});
	}

	private drawFilters(el: HTMLElement, all: Row[]) {
		const f = this.filter;
		const det = el.createEl("details", { cls: "cs-spells-filters" });
		det.open = this.filtersOpen;
		const n = activeFilters(f);
		const summary = det.createEl("summary", { text: n ? `Filters (${n})` : "Filters" });
		this.inner!.registerDomEvent(det, "toggle", () => (this.filtersOpen = det.open));
		const changed = (redraw = false) => {
			this.saveState();
			const k = activeFilters(f);
			summary.setText(k ? `Filters (${k})` : "Filters");
			if (redraw) this.draw();
			else this.drawList();
		};

		// Poziomy: przyciski C, 1–9
		const lv = det.createDiv({ cls: "cs-spells-chips" });
		lv.createSpan({ cls: "cs-label", text: "Level" });
		const present = new Set(all.map((r) => r.facts.level));
		for (let l = 0; l <= 9; l++) {
			if (!present.has(l)) continue;
			const b = lv.createEl("button", { text: l === 0 ? "C" : String(l), cls: "cs-btn cs-btn-small", attr: { "aria-label": levelLabel(l) } });
			b.toggleClass("mod-cta", f.levels.includes(l));
			this.inner!.registerDomEvent(b, "click", () => {
				f.levels = f.levels.includes(l) ? f.levels.filter((x) => x !== l) : [...f.levels, l];
				b.toggleClass("mod-cta", f.levels.includes(l));
				changed();
			});
		}

		const grid = det.createDiv({ cls: "cs-spells-grid" });
		const select = (label: string, options: [string, string][], value: string, set: (v: string) => void) => {
			const wrap = grid.createEl("label", { cls: "cs-spells-field" });
			wrap.createSpan({ cls: "cs-label", text: label });
			const s = wrap.createEl("select", { cls: "dropdown" });
			for (const [v, t] of options) s.createEl("option", { value: v, text: t });
			s.value = value;
			this.inner!.registerDomEvent(s, "change", () => {
				set(s.value);
				changed();
			});
		};
		const uniqSorted = (xs: (string | undefined)[]) => [...new Set(xs.filter((x): x is string => !!x))].sort((a, b) => a.localeCompare(b));

		// Klasa: dowolna, klasy postaci albo konkretna
		const classes = uniqSorted(all.flatMap((r) => r.facts.classes));
		const charClasses = characterClasses(this.character?.data.class);
		const classValue = f.useCharacter ? "@character" : f.classes[0] ?? "";
		select(
			"Class",
			[["", "Any class"], ...(charClasses.length ? ([["@character", `Character: ${charClasses.join(" / ")}`]] as [string, string][]) : []), ...classes.map((c): [string, string] => [c, c])],
			classValue,
			(v) => {
				f.useCharacter = v === "@character";
				f.classes = v && v !== "@character" ? [v] : [];
			}
		);
		const schools = uniqSorted(all.map((r) => r.facts.school));
		select("School", [["", "Any school"], ...schools.map((x): [string, string] => [x, x])], f.schools[0] ?? "", (v) => (f.schools = v ? [v] : []));
		select(
			"Casting time",
			[["", "Any time"], ...(Object.keys(CAST_TIME_LABELS) as CastTime[]).map((k): [string, string] => [k, CAST_TIME_LABELS[k]])],
			f.times[0] ?? "",
			(v) => (f.times = v ? [v as CastTime] : [])
		);
		const tri = (label: string, yes: string, no: string, value: TriState, set: (v: TriState) => void) =>
			select(label, [["any", "Any"], ["yes", yes], ["no", no]], value, (v) => set(v as TriState));
		tri("Ritual", "Rituals only", "Not rituals", f.ritual, (v) => (f.ritual = v));
		tri("Concentration", "Concentration only", "No concentration", f.concentration, (v) => (f.concentration = v));
		tri("Material", "With material (M)", "No material", f.material, (v) => (f.material = v));
		const sources = new Map<string, string>();
		for (const r of all) if (r.facts.source) sources.set(r.facts.source, r.facts.sourceName ?? r.facts.source);
		select(
			"Source",
			[["", "Any source"], ...[...sources].sort((a, b) => a[1].localeCompare(b[1])).map(([k, v]): [string, string] => [k, v])],
			f.sources[0] ?? "",
			(v) => (f.sources = v ? [v] : [])
		);
		if (this.character) {
			tri("Spell list", "On the list", "Not on the list", f.onList, (v) => (f.onList = v));
			const l = grid.createEl("label", { cls: "cs-spells-field cs-single-toggle" });
			const cb = l.createEl("input", { attr: { type: "checkbox" } });
			cb.checked = f.castable;
			l.appendText(" Only levels I can cast");
			this.inner!.registerDomEvent(cb, "change", () => {
				f.castable = cb.checked;
				changed();
			});
		}

		const reset = det.createEl("button", { text: "Reset filters", cls: "cs-btn cs-btn-small" });
		this.inner!.registerDomEvent(reset, "click", () => {
			this.filter = { ...structuredClone(EMPTY_FILTER), query: f.query, text: f.text };
			this.filtersOpen = true;
			changed(true);
		});
	}

	private async drawList() {
		const el = this.listEl;
		if (!el) return;
		const all = this.rows();
		if (this.filter.text && this.filter.query.trim() && !this.texts.size) {
			el.empty();
			el.createDiv({ cls: "cs-label", text: "Reading spell descriptions…" });
			await this.loadTexts(all);
			if (el !== this.listEl) return;
		}
		el.empty();
		const keys = this.onListKeys();
		const d = this.character?.data;
		const ctx = {
			characterClasses: characterClasses(d?.class),
			maxLevel: maxSlotLevel(d?.spellcasting?.slots),
		};
		const rows = all
			.map((r) => ({ ...r, onList: this.isOnList(r, keys) }))
			.filter((r) => matchSpell(r.facts, this.filter, { ...ctx, onList: r.onList, text: this.texts.get(r.hit.file.path) }))
			.sort((a, b) => a.facts.level - b.facts.level || a.facts.name.localeCompare(b.facts.name));
		this.countEl?.setText(`${rows.length} of ${all.length} spells`);
		if (!rows.length) return void el.createDiv({ cls: "cs-empty", text: "No spells match." });

		let lastLevel = -1;
		for (const r of rows.slice(0, MAX_ROWS)) {
			if (r.facts.level !== lastLevel) {
				lastLevel = r.facts.level;
				el.createDiv({ cls: "cs-spell-level", text: levelLabel(lastLevel) });
			}
			this.drawRow(el, r, r.onList);
		}
		if (rows.length > MAX_ROWS) el.createDiv({ cls: "cs-label", text: `…and ${rows.length - MAX_ROWS} more — narrow the search.` });
	}

	private drawRow(parent: HTMLElement, r: Row, onList: boolean) {
		const c = this.inner!;
		const f = r.facts;
		const wrap = parent.createDiv({ cls: "cs-spells-item" });
		const row = wrap.createDiv({ cls: "cs-spell cs-spells-row" });
		const main = row.createDiv({ cls: "cs-spell-main cs-clickable" });
		const name = main.createSpan({ cls: "cs-strong", text: f.name });
		if (f.concentration) main.createSpan({ text: "C", cls: "cs-tag", attr: { title: "Concentration" } });
		if (f.ritual) main.createSpan({ text: "R", cls: "cs-tag", attr: { title: "Ritual" } });
		const meta = [f.school, f.time, f.range, f.sourceName].filter(Boolean).join(" · ");
		if (meta) main.createDiv({ text: meta, cls: "cs-spell-meta" });
		c.registerDomEvent(main, "click", (evt) => {
			if (Keymap.isModEvent(evt)) return void this.app.workspace.openLinkText(r.hit.file.path, "", Keymap.isModEvent(evt));
			if (this.expanded.has(r.hit.file.path)) this.expanded.delete(r.hit.file.path);
			else this.expanded.add(r.hit.file.path);
			void this.drawDetails(wrap, r);
		});
		c.registerDomEvent(name, "mouseover", (evt) =>
			this.app.workspace.trigger("hover-link", { event: evt, source: HOVER_SOURCE, hoverParent: this, targetEl: name, linktext: r.hit.file.path, sourcePath: "" })
		);

		const actions = row.createDiv({ cls: "cs-spell-actions" });
		const open = actions.createEl("button", { cls: "clickable-icon", attr: { "aria-label": "Open note" } });
		setIcon(open, "file-text");
		c.registerDomEvent(open, "click", (evt) => void this.app.workspace.openLinkText(r.hit.file.path, "", Keymap.isModEvent(evt) || "tab"));
		if (this.character) {
			const add = actions.createEl("button", { cls: "clickable-icon", attr: { "aria-label": onList ? `On ${this.character.file.basename}'s spell list` : `Add to ${this.character.file.basename}` } });
			setIcon(add, onList ? "check" : "plus");
			add.toggleClass("is-active", onList);
			add.disabled = onList;
			c.registerDomEvent(add, "click", () => void this.addToCharacter(r));
		}
		if (this.expanded.has(r.hit.file.path)) void this.drawDetails(wrap, r);
	}

	/** Opis czaru pod wierszem (część generowana notatki, bez tytułu). */
	private async drawDetails(wrap: HTMLElement, r: Row) {
		wrap.querySelector(".cs-spells-details")?.remove();
		if (!this.expanded.has(r.hit.file.path)) return;
		const box = wrap.createDiv({ cls: "cs-spells-details markdown-rendered" });
		const text = await this.app.vault.cachedRead(r.hit.file);
		const g = findGenerated(text);
		const body = (g ? text.slice(g.bodyStart, g.bodyEnd) : text.replace(/^---\n[\s\S]*?\n---\n/, "")).replace(/^\s*# .*\n/m, "").trim();
		await MarkdownRenderer.render(this.app, body, box, r.hit.file.path, this.inner!);
	}

	private async addToCharacter(r: Row) {
		const ch = this.character;
		if (!ch) return;
		const { ref, name } = this.plugin.compendium.entryRef(r.hit, ch.file.path);
		const fn = (d: CharacterData) => {
			const res = addSpell(d, ref);
			new Notice(res.added ? `${name} added to ${ch.file.basename}.` : `${name} is already on the list.`);
			return res.data;
		};
		// Karta w trybie edycji: zmiana trafia do szkicu (zapis po „Save”), inaczej — od razu do bloku
		if (this.plugin.drafts.has(ch.file.path)) this.plugin.editDraft(ch.file, fn);
		else await this.plugin.store.updateData(ch.file, fn);
		await this.refresh();
	}
}
