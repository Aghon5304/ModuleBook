import { ABILITIES, ABILITY_LABELS, fmt, modifier, normalizeItem, normalizeSpell, slugId } from "../rules";
import type { Ability, Attack, CharacterData, CustomField, Feature, RestKind } from "../types";
import type { SheetCtx } from "./context";

/*
 * Tryb edycji karty: sekcje zamieniają się w formularz. Pola zmieniają szkic (c.data — ten sam
 * obiekt co plugin.drafts) bez przerysowania, więc kursor zostaje w polu. Dodanie albo usunięcie
 * wiersza przerysowuje kartę (c.updateData). Do pliku trafia wszystko naraz po „Save”.
 */

type Editor = (el: HTMLElement, c: SheetCtx) => void;

/* ---------------- klocki formularza ---------------- */

function field(parent: HTMLElement, label: string, cls = "") {
	const f = parent.createEl("label", { cls: `cs-edit-field ${cls}`.trim() });
	f.createSpan({ text: label, cls: "cs-label" });
	return f;
}

function text(parent: HTMLElement, c: SheetCtx, label: string, value: string | undefined, set: (v: string | undefined) => void, opts: { placeholder?: string; cls?: string } = {}) {
	const input = field(parent, label, opts.cls).createEl("input", { cls: "cs-text", attr: { type: "text", placeholder: opts.placeholder ?? "" } });
	input.value = value ?? "";
	c.on(input, "input", () => set(input.value.trim() === "" ? undefined : input.value));
	return input;
}

function area(parent: HTMLElement, c: SheetCtx, label: string, value: string | undefined, set: (v: string | undefined) => void, rows = 3) {
	const ta = field(parent, label, "is-wide").createEl("textarea", { cls: "cs-edit-area" });
	ta.rows = rows;
	ta.value = value ?? "";
	c.on(ta, "input", () => set(ta.value.trim() === "" ? undefined : ta.value));
	return ta;
}

/** Liczba albo formuła {{ }} (np. `uses`, `max`, `bonus`). */
function numOrFormula(v: string): number | string | undefined {
	const t = v.trim();
	if (!t) return undefined;
	return /^-?\d+$/.test(t) ? parseInt(t, 10) : t;
}

function number(parent: HTMLElement, c: SheetCtx, label: string, value: number | undefined, set: (v: number | undefined) => void, opts: { min?: number; max?: number; width?: string; stepper?: boolean } = {}) {
	// Nie <label>: przyciski −/+ są w środku, a klik w podpis <label> uruchamiałby pierwszy z nich (−1)
	const f = parent.createDiv({ cls: "cs-edit-field is-number" });
	f.createSpan({ text: label, cls: "cs-label" });
	const wrap = f.createSpan({ cls: "cs-stepper" });
	const input = wrap.createEl("input", { cls: "cs-num", attr: { type: "number", "aria-label": label } });
	if (opts.min !== undefined) input.min = String(opts.min);
	if (opts.max !== undefined) input.max = String(opts.max);
	if (opts.width) input.style.width = opts.width;
	input.value = value === undefined ? "" : String(value);
	const commit = () => {
		const n = parseInt(input.value, 10);
		set(Number.isNaN(n) ? undefined : n);
	};
	c.on(input, "input", commit);
	if (opts.stepper) {
		const step = (d: number) => {
			const n = (parseInt(input.value, 10) || 0) + d;
			input.value = String(Math.max(opts.min ?? -Infinity, Math.min(opts.max ?? Infinity, n)));
			commit();
		};
		const minus = wrap.createEl("button", { text: "−", cls: "cs-step", attr: { "aria-label": `${label} −1` } });
		const plus = wrap.createEl("button", { text: "+", cls: "cs-step", attr: { "aria-label": `${label} +1` } });
		wrap.prepend(minus);
		c.on(minus, "click", (e) => (e.preventDefault(), step(-1)));
		c.on(plus, "click", (e) => (e.preventDefault(), step(1)));
	}
	return input;
}

function select<T extends string>(parent: HTMLElement, c: SheetCtx, label: string, value: T | undefined, options: [T | "", string][], set: (v: T | undefined) => void) {
	const sel = field(parent, label).createEl("select", { cls: "dropdown" });
	for (const [v, l] of options) sel.createEl("option", { value: v, text: l });
	sel.value = value ?? "";
	c.on(sel, "change", () => set((sel.value || undefined) as T | undefined));
	return sel;
}

function check(parent: HTMLElement, c: SheetCtx, label: string, value: boolean, set: (v: boolean) => void) {
	const f = parent.createEl("label", { cls: "cs-edit-check" });
	const cb = f.createEl("input", { attr: { type: "checkbox" } });
	cb.checked = value;
	f.createSpan({ text: label });
	c.on(cb, "change", () => set(cb.checked));
	return cb;
}

/** Ustawia albo usuwa pole szkicu (puste = usunięte). */
function put<K extends keyof CharacterData>(c: SheetCtx, key: K, value: CharacterData[K] | undefined) {
	if (value === undefined) delete c.data[key];
	else c.data[key] = value;
}

const grid = (el: HTMLElement) => el.createDiv({ cls: "cs-edit-grid" });

/** Przycisk „+ Add …” dodający wiersz do listy szkicu. */
function addRow(el: HTMLElement, c: SheetCtx, label: string, fn: (d: CharacterData) => CharacterData) {
	const btn = el.createEl("button", { text: label, cls: "cs-btn cs-add" });
	c.on(btn, "click", () => c.updateData(fn));
	return btn;
}

/** Przycisk usunięcia wiersza listy. */
function removeBtn(parent: HTMLElement, c: SheetCtx, title: string, fn: (d: CharacterData) => CharacterData) {
	const b = parent.createEl("button", { text: "×", cls: "cs-btn cs-btn-small cs-edit-remove", attr: { "aria-label": title, title } });
	c.on(b, "click", () => c.updateData(fn));
}

const without = <T>(list: T[] | undefined, i: number) => (list ?? []).filter((_, k) => k !== i);
const RECHARGE: [RestKind | "", string][] = [["", "—"], ["short", "Short rest"], ["long", "Long rest"]];
const ABILITY_OPTIONS: [Ability, string][] = ABILITIES.map((a) => [a, ABILITY_LABELS[a]]);

/* ---------------- edytory sekcji ---------------- */

const header: Editor = (el, c) => {
	const g = grid(el.createDiv({ cls: "cs-module cs-edit-header" }).createDiv({ cls: "cs-module-body" }));
	text(g, c, "Name", c.data.name, (v) => put(c, "name", v), { cls: "is-wide" });
	text(g, c, "Species", c.data.race, (v) => put(c, "race", v), { placeholder: "e.g. Half-Elf" });
	text(g, c, "Class", c.data.class, (v) => put(c, "class", v), { placeholder: "e.g. Cleric" });
	number(g, c, "Level", c.data.level, (v) => put(c, "level", v), { min: 1, max: 20, width: "3.5em", stepper: true });
	text(g, c, "Background", c.data.background, (v) => put(c, "background", v));
	text(g, c, "Alignment", c.data.alignment, (v) => put(c, "alignment", v));
	number(g, c, "XP", c.data.xp, (v) => put(c, "xp", v), { min: 0, width: "6em" });
	check(g, c, "Party member", c.data.party === true, (v) => put(c, "party", v || undefined));
};

const combatFields: Editor = (el, c) => {
	const g = grid(el);
	number(g, c, "AC", c.data.ac, (v) => put(c, "ac", v), { min: 0, width: "3.5em", stepper: true });
	number(g, c, "Max HP", c.data.hp_max ?? c.data.hp, (v) => put(c, "hp_max", v), { min: 0, width: "4.5em" });
	text(g, c, "Speed", c.data.speed === undefined ? undefined : String(c.data.speed), (v) => put(c, "speed", v), { placeholder: "30 ft." });
	text(g, c, "Hit Dice", c.data.hit_dice, (v) => put(c, "hit_dice", v), { placeholder: "3d8" });
	number(g, c, "Initiative bonus", c.data.initiative_bonus, (v) => put(c, "initiative_bonus", v), { width: "3.5em" });
};

/** Cechy: liczba z przyciskami −/+, modyfikator liczy się na bieżąco. */
const abilities: Editor = (el, c) => {
	const g = el.createDiv({ cls: "cs-abilities cs-edit-abilities" });
	const raw = c.data.stats;
	// Zawsze zapisujemy jako mapę { str: …, dex: … } — czytelniejszą niż lista
	const stats: Partial<Record<Ability, number>> = Array.isArray(raw) ? Object.fromEntries(ABILITIES.map((a, i) => [a, raw[i] ?? 10])) : { ...(raw ?? {}) };
	for (const a of ABILITIES) {
		const cell = g.createDiv({ cls: "cs-ability" });
		const modEl = createDiv();
		number(cell, c, ABILITY_LABELS[a], stats[a] ?? 10, (v) => {
			stats[a] = v ?? 10;
			c.data.stats = { ...stats };
			modEl.setText(fmt(modifier(v ?? 10)));
		}, { min: 1, max: 30, width: "3em", stepper: true });
		modEl.addClass("cs-mod");
		modEl.setText(fmt(modifier(stats[a] ?? 10)));
		cell.appendChild(modEl);
	}
	el.createDiv({ cls: "cs-label", text: "Saving throw proficiencies: click the dots in the Saving throws section, or below." });
	const saves = el.createDiv({ cls: "cs-edit-grid" });
	for (const a of ABILITIES)
		check(saves, c, `${ABILITY_LABELS[a]} save`, (c.data.saves ?? []).includes(a), (v) => {
			const set = new Set(c.data.saves ?? []);
			if (v) set.add(a);
			else set.delete(a);
			put(c, "saves", ABILITIES.filter((x) => set.has(x)));
		});
};

const attacks: Editor = (el, c) => {
	const list = c.data.attacks ?? [];
	list.forEach((a, i) => {
		const row = el.createDiv({ cls: "cs-edit-row" });
		const set = <K extends keyof Attack>(k: K, v: Attack[K] | undefined) => {
			if (v === undefined) delete a[k];
			else a[k] = v;
		};
		text(row, c, "Name", a.name, (v) => (a.name = v ?? ""), { placeholder: "Longsword" });
		select(row, c, "Ability", a.ability, ABILITY_OPTIONS, (v) => set("ability", v));
		text(row, c, "Bonus", a.bonus === undefined ? undefined : String(a.bonus), (v) => set("bonus", v === undefined ? undefined : numOrFormula(v)), { placeholder: "+1 or {{mod.cha}}" });
		text(row, c, "Damage", a.damage, (v) => set("damage", v), { placeholder: "1d8{{+mod.str}} slashing" });
		text(row, c, "Notes", a.notes, (v) => set("notes", v), { cls: "is-wide" });
		check(row, c, "Proficient", a.proficient !== false, (v) => set("proficient", v ? undefined : false));
		removeBtn(row, c, `Remove ${a.name || "attack"}`, (d) => ({ ...d, attacks: without(d.attacks, i) }));
	});
	addRow(el, c, "+ Add attack", (d) => ({ ...d, attacks: [...(d.attacks ?? []), { name: "" }] }));
};

const spellcasting: Editor = (el, c) => {
	const sc = c.data.spellcasting;
	if (!sc) {
		el.createDiv({ cls: "cs-empty", text: "This character doesn't cast spells." });
		return void addRow(el, c, "+ Add spellcasting", (d) => ({ ...d, spellcasting: { ability: "int", slots: {} } }));
	}
	const g = grid(el);
	select(g, c, "Spellcasting ability", sc.ability, ABILITY_OPTIONS, (v) => (v ? (sc.ability = v) : delete sc.ability));
	check(g, c, "Slots recharge on a short rest (warlock)", sc.recharge === "short", (v) => (v ? (sc.recharge = "short") : delete sc.recharge));
	const slots = el.createDiv({ cls: "cs-edit-grid cs-edit-slots" });
	for (let lvl = 1; lvl <= 9; lvl++)
		number(slots, c, `Level ${lvl} slots`, sc.slots?.[String(lvl)], (v) => {
			const s = { ...(sc.slots ?? {}) };
			if (v) s[String(lvl)] = v;
			else delete s[String(lvl)];
			sc.slots = s;
		}, { min: 0, max: 9, width: "3em" });
	removeBtn(el.createDiv({ cls: "cs-edit-row-end" }), c, "Remove spellcasting", (d) => {
		const next = { ...d };
		delete next.spellcasting;
		return next;
	});
};

/**
 * Pozycja listy jako obiekt do zmiany. Wpis zapisany samą nazwą („- Bless”) zamieniamy na obiekt
 * dopiero przy pierwszej zmianie — nietknięte wpisy zostają w bloku tak, jak były.
 */
function entry<T extends { name: string }>(list: (T | string)[], i: number): T {
	const v = list[i];
	if (typeof v === "string") list[i] = { name: v } as T;
	return list[i] as T;
}

/** Zmiana nazwy: wpis „samą nazwą” zostaje samą nazwą. */
function rename<T extends { name: string }>(list: (T | string)[], i: number, name: string) {
	if (typeof list[i] === "string") list[i] = name;
	else (list[i] as T).name = name;
}

const spells: Editor = (el, c) => {
	const list = c.data.spells ?? [];
	list.forEach((raw, i) => {
		const s = normalizeSpell(raw);
		const row = el.createDiv({ cls: "cs-edit-row" });
		const o = () => entry(list, i);
		text(row, c, "Spell", s.name, (v) => rename(list, i, v ?? ""), { cls: "is-wide" });
		number(row, c, "Level", s.level, (v) => (v === undefined ? delete o().level : (o().level = v)), { min: 0, max: 9, width: "3em" });
		check(row, c, "Always prepared", !!s.always, (v) => (v ? (o().always = true) : delete o().always));
		text(row, c, "Notes", s.notes, (v) => (v === undefined ? delete o().notes : (o().notes = v)));
		removeBtn(row, c, `Remove ${s.name}`, (d) => ({ ...d, spells: without(d.spells, i) }));
	});
	c.addButton(el.createDiv({ cls: "cs-add-row" }), "spell");
};

const inventory: Editor = (el, c) => {
	const list = c.data.inventory ?? [];
	list.forEach((raw, i) => {
		const it = normalizeItem(raw);
		const row = el.createDiv({ cls: "cs-edit-row" });
		const o = () => entry(list, i);
		text(row, c, "Item", it.name, (v) => rename(list, i, v ?? ""), { cls: "is-wide" });
		number(row, c, "Qty", it.qty ?? 1, (v) => (v === undefined || v === 1 ? delete o().qty : (o().qty = v)), { min: 0, width: "3.5em", stepper: true });
		number(row, c, "Weight (lb)", it.weight, (v) => (v === undefined ? delete o().weight : (o().weight = v)), { min: 0, width: "4em" });
		text(row, c, "Notes", it.notes, (v) => (v === undefined ? delete o().notes : (o().notes = v)));
		removeBtn(row, c, `Remove ${it.name}`, (d) => ({ ...d, inventory: without(d.inventory, i) }));
	});
	c.addButton(el.createDiv({ cls: "cs-add-row" }), "item");
};

function featureEditor(key: "features" | "feats", noun: string): Editor {
	return (el, c) => {
		const list = (c.data[key] ?? []) as (Exclude<Feature, string> | string)[];
		list.forEach((raw, i) => {
			const f = typeof raw === "string" ? { name: raw } : raw;
			const o = () => entry(list, i);
			const row = el.createDiv({ cls: "cs-edit-row" });
			text(row, c, "Name", f.name, (v) => rename(list, i, v ?? ""), { cls: "is-wide" });
			text(row, c, "Uses", f.uses === undefined ? undefined : String(f.uses), (v) => (v === undefined ? delete o().uses : (o().uses = numOrFormula(v))), { placeholder: "e.g. 3 or {{prof}}" });
			select(row, c, "Recharge", f.recharge, RECHARGE, (v) => (v ? (o().recharge = v) : delete o().recharge));
			area(row, c, "Description", f.desc, (v) => (v === undefined ? delete o().desc : (o().desc = v)), 2);
			removeBtn(row, c, `Remove ${f.name || noun}`, (d) => ({ ...d, [key]: without(d[key], i) }));
		});
		addRow(el, c, `+ Add ${noun}`, (d) => ({ ...d, [key]: [...(d[key] ?? []), { name: "" }] }));
	};
}

const PROFS: [keyof NonNullable<CharacterData["proficiencies"]>, string, string][] = [
	["armor", "Armor", "light, medium, shields"],
	["weapons", "Weapons", "simple, martial"],
	["tools", "Tools", "thieves' tools"],
	["languages", "Languages", "Common, Elvish"],
];

const proficiencies: Editor = (el, c) => {
	const p = (c.data.proficiencies ??= {});
	const g = grid(el);
	for (const [k, label, ph] of PROFS) {
		const v = p[k];
		text(g, c, label, Array.isArray(v) ? v.join(", ") : v, (val) => {
			const list = (val ?? "").split(",").map((x) => x.trim()).filter(Boolean);
			if (list.length) p[k] = list;
			else delete p[k];
		}, { placeholder: ph, cls: "is-wide" });
	}
};

const PERSONALITY: [keyof NonNullable<CharacterData["personality"]>, string][] = [["traits", "Personality traits"], ["ideals", "Ideals"], ["bonds", "Bonds"], ["flaws", "Flaws"]];

const personality: Editor = (el, c) => {
	const p = (c.data.personality ??= {});
	for (const [k, label] of PERSONALITY) area(el, c, label, p[k], (v) => (v === undefined ? delete p[k] : (p[k] = v)), 2);
};

const notes: Editor = (el, c) => {
	area(el, c, "Notes", c.data.notes, (v) => put(c, "notes", v), 5);
};

const CUSTOM_TYPES: [CustomField["type"], string][] = [["counter", "Counter (checkboxes)"], ["number", "Number"], ["text", "Text"], ["list", "List"], ["check", "Checkbox"]];

const custom: Editor = (el, c) => {
	const list = c.data.custom ?? [];
	list.forEach((f, i) => {
		const row = el.createDiv({ cls: "cs-edit-row" });
		const isNew = !f.id;
		text(row, c, "Name", f.name, (v) => {
			f.name = v ?? "";
			if (isNew) f.id = slugId(f.name); // id nowego pola z nazwy; istniejące zostaje (stan jest pod nim zapisany)
		}, { cls: "is-wide" });
		select(row, c, "Type", f.type, CUSTOM_TYPES, (v) => (f.type = v ?? "text"));
		text(row, c, "Max (counters)", f.max === undefined ? undefined : String(f.max), (v) => (v === undefined ? delete f.max : (f.max = numOrFormula(v))), { placeholder: "3" });
		select(row, c, "Recharge", f.recharge, RECHARGE, (v) => (v ? (f.recharge = v) : delete f.recharge));
		removeBtn(row, c, `Remove ${f.name || "field"}`, (d) => ({ ...d, custom: without(d.custom, i) }));
	});
	addRow(el, c, "+ Add custom field", (d) => ({ ...d, custom: [...(d.custom ?? []), { id: "", name: "", type: "counter", max: 1 }] }));
};

/** Edytory według id sekcji. Sekcje bez edytora (np. monety, stany) wyglądają w trybie edycji jak zwykle. */
export const EDITORS: Record<string, Editor> = {
	header,
	combat: combatFields,
	hp: combatFields,
	ac: combatFields,
	abilities,
	attacks,
	spellcasting,
	spells,
	inventory,
	features: featureEditor("features", "feature"),
	feats: featureEditor("feats", "feat"),
	proficiencies,
	personality,
	notes,
	custom,
};
