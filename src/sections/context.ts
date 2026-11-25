import { Component, HoverParent, Keymap, MarkdownRenderer, Menu, Notice, TFile, setIcon } from "obsidian";
import type CharacterSheetPlugin from "../../main";
import { CompendiumPickModal } from "../compendium/pick-modal";
import { abilityMods, addItem, addSpell, fmt, proficiencyBonus, rollFormula, spellKey } from "../rules";
import { LITERAL_OPEN, renderTemplate, templateNumber, templateVars } from "../template";
import type { TemplateVars } from "../template";
import type { Ability, CharacterData, CharacterState, Spell } from "../types";
import type { Layout, ViewFilters } from "../view-config";
import type { EntryKind } from "../compendium/common";

export const HOVER_SOURCE = "dnd-character-sheet";

const escapeHtml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Komunikat z przyciskiem „Undo” (usunięcie pozycji, długi odpoczynek…). */
export function noticeWithUndo(message: string, undo: () => unknown, ms = 8000) {
	const notice = new Notice(
		createFragment((f) => {
			f.appendText(`${message} `);
			const btn = f.createEl("button", { text: "Undo", cls: "cs-btn cs-btn-small" });
			btn.addEventListener("click", () => {
				void undo();
				notice.hide();
			});
		}),
		ms
	);
	return notice;
}

const FOCUSABLE = "input, textarea, select";

/**
 * Przerysowanie karty bez gubienia miejsca pisania: zapis jednego pola (np. PW) przerysowuje całą
 * kartę, a użytkownik zwykle jest już w następnym polu. Zapamiętujemy aktywne pole (kolejność
 * wśród pól karty), wpisany w nim tekst i zaznaczenie, a po narysowaniu przywracamy je.
 */
export function keepFocus(el: HTMLElement, draw: () => void) {
	const active = el.ownerDocument.activeElement;
	const fields = Array.from(el.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>(FOCUSABLE));
	const index = active ? fields.indexOf(active as HTMLInputElement) : -1;
	const old = index === -1 ? null : fields[index];
	draw();
	if (!old) return;
	const next = el.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>(FOCUSABLE)[index];
	if (!next || next.tagName !== old.tagName || next.type !== old.type || next.className !== old.className) return;
	next.focus({ preventScroll: true });
	if (next.type === "checkbox" || next instanceof HTMLSelectElement) return;
	if (next.value !== old.value) {
		// Tekst wpisany, ale jeszcze niezapisany: wraca do pola, a wyjście z pola go zapisuje
		// (przeglądarka nie zgłasza „change” dla wartości ustawionej z kodu)
		next.value = old.value;
		next.addEventListener("blur", () => next.dispatchEvent(new Event("change", { bubbles: true })), { once: true });
		next.dispatchEvent(new Event("input", { bubbles: true }));
	}
	try {
		const o = old as HTMLInputElement;
		(next as HTMLInputElement).setSelectionRange(o.selectionStart, o.selectionEnd);
	} catch {
		// pola liczbowe nie mają zaznaczenia
	}
}

export interface SheetOptions {
	plugin: CharacterSheetPlugin;
	component: Component; // właściciel zdarzeń — po jego unload wszystko się sprząta
	file: TFile; // notatka postaci (tam są dane i stan)
	data: CharacterData;
	state: CharacterState;
	inView: boolean; // panel boczny
	layout: Layout;
	filters: ViewFilters;
	showTitle: boolean; // imię postaci w nagłówku
	editing?: boolean; // tryb edycji: `data` to szkic z plugin.drafts (zapis dopiero po „Save”)
}

/** Pozycja menu „⋯” przy elemencie listy. */
export interface RowAction {
	title: string;
	icon: string;
	run: () => unknown;
	warning?: boolean;
}

/** Kontekst dla sekcji: dane postaci, wyliczenia i klocki UI. */
export class SheetCtx {
	readonly prof: number;
	readonly mods: Record<Ability, number>;
	readonly hoverParent: HoverParent = { hoverPopover: null };
	private varsCache: TemplateVars | null = null;

	constructor(readonly o: SheetOptions) {
		this.prof = proficiencyBonus(o.data.level ?? 1);
		this.mods = abilityMods(o.data);
	}

	get plugin() {
		return this.o.plugin;
	}
	get app() {
		return this.o.plugin.app;
	}
	get data() {
		return this.o.data;
	}
	get state() {
		return this.o.state;
	}
	get file() {
		return this.o.file;
	}
	get compact() {
		return this.o.layout === "compact";
	}
	get rolls() {
		return this.o.plugin.settings.sheet.rolls;
	}
	get name() {
		return this.o.data.name ?? this.o.file.basename;
	}

	/* ---------- szablony {{ }} ---------- */

	/** Zmienne szablonów tej postaci (liczone raz na rysowanie karty). */
	get vars(): TemplateVars {
		return (this.varsCache ??= templateVars(this.o.data, this.o.state));
	}

	/** Zwykły tekst z policzonymi formułami (do setText, title, kości). */
	t(text: string): string {
		return renderTemplate(text, this.vars).text;
	}

	/** Markdown z policzonymi formułami: wynik podkreślony, w podpowiedzi formuła; błąd na czerwono. */
	md(text: string): string {
		return renderTemplate(text, this.vars, {
			wrap: (value, hit) => `<span class="cs-tpl" title="${escapeHtml(`${this.name}: ${hit.expr}`)}">${value}</span>`,
			wrapError: (hit, msg) => `<span class="cs-tpl-error" title="${escapeHtml(msg)}">${escapeHtml(`${LITERAL_OPEN}?${hit.expr}}}`)}</span>`,
		}).text;
	}

	/** Pole liczbowe, które może być formułą (`uses`, `max`, `bonus`). */
	num(raw: unknown): { value?: number; error?: string } {
		return templateNumber(raw, this.vars);
	}

	/** Pokazuje błąd formuły pola liczbowego obok kontrolki. */
	numError(parent: HTMLElement, raw: unknown, error: string) {
		parent.createSpan({ text: ` ${LITERAL_OPEN}?${String(raw).replace(/^\s*\{\{|\}\}\s*$/g, "")}}}`, cls: "cs-tpl-error", attr: { title: error } });
	}

	on<K extends keyof HTMLElementEventMap>(el: HTMLElement, type: K, cb: (ev: HTMLElementEventMap[K]) => unknown) {
		this.o.component.registerDomEvent(el, type, cb);
	}

	/** Zapis stanu (frontmatter `cs`) i danych (blok character). */
	updateState(fn: (s: CharacterState) => void) {
		return this.plugin.store.updateState(this.file, fn);
	}
	/** Przycisk „+ Dodaj czar / przedmiot”: wybór z kompendium i dopisanie do bloku postaci. */
	addButton(el: HTMLElement, kind: "spell" | "item") {
		const btn = el.createEl("button", { text: kind === "spell" ? "+ Add spell" : "+ Add item", cls: "cs-btn cs-add" });
		this.on(btn, "click", () =>
			new CompendiumPickModal(this.plugin, kind, this.file.path, (ref, name) => {
				void this.updateData((d) => {
					if (kind === "spell") {
						const r = addSpell(d, ref);
						new Notice(r.added ? `Spell added: ${name}` : `${name} is already on your spell list.`);
						return r.data;
					}
					const r = addItem(d, ref);
					new Notice(r.qty > 1 ? `${name}: now ×${r.qty}` : `Added to inventory: ${name}`);
					return r.data;
				});
			}).open()
		);
		// Czary: także przeglądarka z filtrami (poziom, szkoła, klasa postaci…)
		if (kind === "spell") {
			const browse = el.createEl("button", { text: "Browse spells", cls: "cs-btn cs-add" });
			this.on(browse, "click", () => void this.plugin.openSpellBrowser(this.file));
		}
		return btn;
	}

	/**
	 * Zmiana danych postaci (blok character). W trybie edycji trafia do szkicu i przerysowuje kartę,
	 * poza nim — od razu do pliku (bez psucia formatowania bloku).
	 */
	updateData(fn: (d: CharacterData) => CharacterData) {
		if (this.editing) return Promise.resolve(this.plugin.editDraft(this.file, fn));
		return this.plugin.store.updateData(this.file, fn);
	}

	get editing() {
		return !!this.o.editing;
	}

	/** Wejście w tryb edycji (np. z przycisku „+ Add attack” przy pustej sekcji) i opcjonalna zmiana szkicu. */
	edit(fn?: (d: CharacterData) => CharacterData) {
		if (!this.editing) this.plugin.startEdit(this.file, this.data);
		if (fn) this.plugin.editDraft(this.file, fn);
	}

	/**
	 * Zmiana z komunikatem „Undo” (np. usunięcie przedmiotu). W trybie edycji wystarczy „Cancel”,
	 * więc komunikatu nie ma.
	 */
	async changeWithUndo(message: string, fn: (d: CharacterData) => CharacterData) {
		if (this.editing) return void this.plugin.editDraft(this.file, fn);
		let before: CharacterData | null = null;
		await this.plugin.store.updateData(this.file, (d) => {
			before = JSON.parse(JSON.stringify(d));
			return fn(d);
		});
		noticeWithUndo(message, () => {
			if (before) void this.plugin.store.updateData(this.file, () => before!);
		});
	}

	/** Przycisk „⋯” z menu akcji (także pod prawym przyciskiem myszy na całym wierszu). */
	rowMenu(parent: HTMLElement, actions: RowAction[], row?: HTMLElement) {
		const btn = parent.createEl("button", { cls: "clickable-icon cs-row-menu", attr: { "aria-label": "More actions" } });
		setIcon(btn, "more-horizontal");
		const show = (evt: MouseEvent) => {
			evt.preventDefault();
			evt.stopPropagation();
			const menu = new Menu();
			for (const a of actions)
				menu.addItem((i) => {
					i.setTitle(a.title).setIcon(a.icon).onClick(() => void a.run());
					if (a.warning) i.setWarning(true);
				});
			menu.showAtMouseEvent(evt);
		};
		this.on(btn, "click", show);
		if (row) this.on(row, "contextmenu", show);
		return btn;
	}

	/** Kliknięcie rzuca k20 — tylko gdy rzuty są włączone w ustawieniach. */
	rollable(el: HTMLElement, label: string, bonus: number) {
		if (!this.rolls) return;
		el.addClass("cs-clickable");
		el.setAttr("title", "Click to roll");
		this.on(el, "click", () => this.plugin.roll(label, bonus));
	}

	/** Markdown na karcie — formuły {{ }} liczą się dla tej postaci. */
	markdown(text: string, el: HTMLElement) {
		MarkdownRenderer.render(this.app, this.md(text), el, this.file.path, this.o.component);
	}

	/** Moduł karty: tytuł + zawartość. W układzie kompaktowym tytuł jest w linii. */
	module(parent: HTMLElement, title: string, id: string): HTMLElement {
		const el = parent.createDiv({ cls: `cs-module cs-section-${id.replace(/\./g, "-")}` });
		if (this.compact) el.addClass("is-compact");
		if (title) el.createDiv({ text: title, cls: "cs-module-title" });
		return el.createDiv({ cls: "cs-module-body" });
	}

	box(parent: HTMLElement, label: string, value: string) {
		const el = parent.createDiv({ cls: "cs-box" });
		el.createDiv({ text: value, cls: "cs-box-value" });
		el.createDiv({ text: label, cls: "cs-label" });
		return el;
	}

	chip(parent: HTMLElement, label: string, value: string) {
		const el = parent.createSpan({ cls: "cs-chip" });
		el.createSpan({ text: label, cls: "cs-label" });
		el.createSpan({ text: value, cls: "cs-strong" });
		return el;
	}

	/** Pole liczbowe zapisywane do stanu (np. PW, monety). */
	numberInput(parent: HTMLElement, value: number | undefined, onSave: (n: number | undefined) => void, opts: { min?: number; max?: number; placeholder?: string; width?: string } = {}) {
		const input = parent.createEl("input", { cls: "cs-num" });
		input.type = "number";
		if (opts.min !== undefined) input.min = String(opts.min);
		if (opts.max !== undefined) input.max = String(opts.max);
		input.placeholder = opts.placeholder ?? "";
		input.value = value === undefined ? "" : String(value);
		if (opts.width) input.style.width = opts.width;
		this.on(input, "change", () => {
			let n = parseInt(input.value, 10);
			if (Number.isNaN(n)) return void onSave(undefined);
			if (opts.min !== undefined) n = Math.max(opts.min, n);
			if (opts.max !== undefined) n = Math.min(opts.max, n);
			if (String(n) !== input.value) input.value = String(n);
			onSave(n);
		});
		return input;
	}

	/** Rząd checkboxów (sloty, użycia, rzuty przeciw śmierci…): zaznaczone = `used`. */
	checkboxes(parent: HTMLElement, max: number, used: number, onSave: (n: number) => void, title = "") {
		const wrap = parent.createSpan({ cls: "cs-checks" });
		const boxes: HTMLInputElement[] = [];
		let now = used;
		for (let i = 0; i < max; i++) {
			const cb = wrap.createEl("input", { cls: "cs-check" });
			cb.type = "checkbox";
			cb.checked = i < used;
			if (title) cb.setAttr("aria-label", `${title} ${i + 1}`);
			boxes.push(cb);
			// Klik zaznacza do tej kratki włącznie albo odznacza od niej (jak ołówkiem na papierze).
			// Kratki zmieniają się od razu — zapis do pliku i przerysowanie karty przychodzą chwilę później.
			this.on(cb, "change", () => {
				now = i < now ? i : i + 1;
				boxes.forEach((b, k) => (b.checked = k < now));
				onSave(now);
			});
		}
		return wrap;
	}

	/** Wiersz z kropką biegłości: kropka zmienia biegłość, a przy włączonych rzutach wiersz rzuca k20. */
	profRow(parent: HTMLElement, label: string, bonus: number, level: number, onToggle: () => unknown, rollLabel: string) {
		const el = parent.createDiv({ cls: "cs-row" });
		const dot = el.createSpan({ text: level === 2 ? "◆" : level === 1 ? "●" : "○", cls: "cs-dot" });
		dot.setAttr("title", "Click to change proficiency");
		el.createSpan({ text: fmt(bonus), cls: "cs-row-bonus" });
		el.createSpan({ text: label });
		this.on(dot, "click", (evt) => {
			evt.stopPropagation();
			onToggle();
		});
		this.rollable(el, rollLabel, bonus);
		return el;
	}

	/** Formuła kości: przy włączonych rzutach — Dice Roller albo wbudowany rzut; inaczej zwykły tekst. */
	dice(cell: HTMLElement, formula: string, label: string) {
		if (!this.rolls) {
			cell.createSpan({ text: formula, cls: "cs-formula-plain" });
			return;
		}
		if (this.plugin.diceRollerEnabled()) {
			MarkdownRenderer.render(this.app, `\`dice: ${formula}\``, cell, this.file.path, this.o.component);
			cell.addClass("cs-dice");
			return;
		}
		const span = cell.createSpan({ text: formula, cls: "cs-clickable cs-formula" });
		this.on(span, "click", () => {
			const r = rollFormula(formula);
			new Notice(r ? `${label}: ${r.total}  ${r.detail}` : `Cannot parse the formula: ${formula}`);
		});
	}

	/* ---------- kompendium ---------- */

	/** Nazwa jako link do notatki kompendium (gdy nie jest już linkiem). */
	linkName(name: string, kind: EntryKind): { text: string; fm?: Record<string, unknown> } {
		if (!this.plugin.settings.compendium.autoLink) return { text: name };
		const hit = this.plugin.compendium.find(spellKey(name), kind);
		if (!hit) return { text: name };
		if (/^\[\[/.test(name.trim())) return { text: name, fm: hit.fm };
		return { text: `[[${this.plugin.compendium.linkText(hit, this.file.path)}|${name}]]`, fm: hit.fm };
	}

	/**
	 * Uzupełnia brakujące pola czaru danymi z kompendium. Pola wpisane w karcie mają pierwszeństwo.
	 * Formuły {{ }} w polach tekstowych (np. `damage: 1k8{{+mod.spell}}` w czarze homebrew) liczą się dla tej postaci.
	 */
	enrichSpell(raw: Spell): Spell {
		const { text, fm } = this.linkName(raw.name, "spell");
		const s = (k: string) => (fm && typeof fm[k] === "string" ? (fm[k] as string) : undefined);
		const n = (k: string) => (fm && typeof fm[k] === "number" ? (fm[k] as number) : undefined);
		const sp: Spell = fm
			? {
					...raw,
					name: text,
					level: raw.level ?? n("level"),
					school: raw.school ?? s("school"),
					time: raw.time ?? s("casting_time"),
					range: raw.range ?? s("range"),
					concentration: raw.concentration ?? fm.concentration === true,
					ritual: raw.ritual ?? fm.ritual === true,
					damage: raw.damage ?? s("damage"),
				}
			: raw;
		const tt = (v: string | undefined) => (v === undefined ? v : this.t(v));
		return { ...sp, time: tt(sp.time), range: tt(sp.range), damage: tt(sp.damage), notes: tt(sp.notes) };
	}

	/**
	 * Linki [[...]]: kliknięcie otwiera notatkę, w panelu dochodzi podgląd po najechaniu.
	 * Najechanie zapamiętuje też, z której karty pochodzi podgląd — formuły w podglądzie
	 * notatki (np. opisu czaru homebrew) liczą się wtedy dla tej postaci.
	 */
	linkHandling(root: HTMLElement) {
		const linkOf = (evt: Event) => (evt.target as HTMLElement | null)?.closest<HTMLAnchorElement>("a.internal-link") ?? null;
		const hrefOf = (a: HTMLAnchorElement) => a.getAttribute("data-href") ?? a.getAttribute("href") ?? "";
		this.on(root, "click", (evt) => {
			const a = linkOf(evt);
			if (!a) return;
			evt.preventDefault();
			evt.stopPropagation();
			this.plugin.templates.clearHover();
			this.app.workspace.openLinkText(hrefOf(a), this.file.path, Keymap.isModEvent(evt));
		});
		this.on(root, "mouseover", (evt) => {
			const a = linkOf(evt);
			if (!a) return;
			const target = this.app.metadataCache.getFirstLinkpathDest(hrefOf(a).split("#")[0], this.file.path);
			if (target) this.plugin.templates.noteHover(target.path, this.file.path);
			if (!this.o.inView) return; // w notatce podgląd robi sam Obsidian
			this.app.workspace.trigger("hover-link", {
				event: evt,
				source: HOVER_SOURCE,
				hoverParent: this.hoverParent,
				targetEl: a,
				linktext: hrefOf(a),
				sourcePath: this.file.path,
			});
		});
	}
}
