import { Notice } from "obsidian";
import { ABILITY_LABELS, fmt, normalizeSpell, spellKey } from "../rules";
import type { Spell } from "../types";
import type { RowAction, SheetCtx } from "./context";
import type { SectionDef } from "./types";

/* ---------------- wspólne ---------------- */

function slotLevels(c: SheetCtx): number[] {
	const slots = c.data.spellcasting?.slots ?? {};
	return Object.keys(slots)
		.map(Number)
		.filter((l) => l >= 1 && l <= 9 && (slots[String(l)] ?? 0) > 0)
		.sort((a, b) => a - b);
}

const slotMax = (c: SheetCtx, lvl: number) => c.data.spellcasting?.slots?.[String(lvl)] ?? 0;
const slotUsed = (c: SheetCtx, lvl: number) => Math.min(slotMax(c, lvl), c.state.slots_used?.[String(lvl)] ?? 0);

/** Przygotowane czary: stan z frontmattera, a gdy go brak — `prepared: true` z bloku. */
function preparedSet(c: SheetCtx): Set<string> {
	if (c.state.prepared) return new Set(c.state.prepared);
	return new Set((c.data.spells ?? []).map(normalizeSpell).filter((s) => s.prepared).map((s) => spellKey(s.name)));
}

interface SpellRow {
	key: string;
	sp: Spell;
	lvl: number;
	prepared: boolean;
}

/** Czary po uzupełnieniu z kompendium, z filtrami widoku. */
function spellRows(c: SheetCtx, ignoreFilters = false): SpellRow[] {
	const prepared = preparedSet(c);
	const f = ignoreFilters ? undefined : c.o.filters.spells;
	return (c.data.spells ?? [])
		.map(normalizeSpell)
		.map((raw) => {
			// Klucz przygotowania z nazwy wpisanej przez użytkownika, dopiero potem link z kompendium
			const key = spellKey(raw.name);
			const sp = c.enrichSpell(raw);
			const lvl = Math.max(0, Math.min(9, sp.level ?? 0));
			return { key, sp, lvl, prepared: lvl === 0 || !!sp.always || prepared.has(key) };
		})
		.filter((r) => (!f?.prepared_only || r.prepared) && (!f?.levels?.length || f.levels.includes(r.lvl)));
}

const byLevel = (rows: SpellRow[]) => {
	const m = new Map<number, SpellRow[]>();
	for (const r of rows) m.set(r.lvl, [...(m.get(r.lvl) ?? []), r]);
	return [...m.entries()].sort((a, b) => a[0] - b[0]);
};

const levelLabel = (lvl: number) => (lvl === 0 ? "Cantrips" : `Level ${lvl}`);

/* ---------------- rzucanie czarów ---------------- */

export const spellcasting: SectionDef = {
	id: "spellcasting",
	label: "Spellcasting",
	empty: (c) => !c.data.spellcasting,
	render(el, c) {
		const sc = c.data.spellcasting;
		if (!sc) return void el.createDiv({ text: "None — add `spellcasting` to the character block.", cls: "cs-empty" });
		if (sc.ability) {
			const mod = c.mods[sc.ability];
			const chips = el.createDiv({ cls: "cs-chips" });
			c.chip(chips, "Ability", ABILITY_LABELS[sc.ability]);
			c.chip(chips, "Save DC", String(8 + c.prof + mod));
			const atk = c.prof + mod;
			c.rollable(c.chip(chips, "Spell attack", fmt(atk)), "Spell attack", atk);
			const prep = spellRows(c, true).filter((r) => r.lvl > 0 && r.prepared).length;
			c.chip(chips, "Prepared", String(prep));
		}
		const levels = slotLevels(c);
		if (!levels.length) return;
		const slots = el.createDiv({ cls: "cs-slots" });
		for (const lvl of levels) {
			const row = slots.createDiv({ cls: "cs-slot-row" });
			row.createSpan({ text: `Lvl ${lvl}`, cls: "cs-slot-label" });
			const max = slotMax(c, lvl);
			const used = slotUsed(c, lvl);
			c.checkboxes(row, max, used, (n) => c.updateState((s) => void (s.slots_used = { ...(s.slots_used ?? {}), [String(lvl)]: n })), `Used level ${lvl} slot`);
			row.createSpan({ text: `${max - used}/${max}`, cls: "cs-slot-count" });
		}
	},
	compact(el, c) {
		const sc = c.data.spellcasting;
		if (!sc) return void el.setText("—");
		const parts: string[] = [];
		if (sc.ability) {
			const mod = c.mods[sc.ability];
			parts.push(ABILITY_LABELS[sc.ability], `DC ${8 + c.prof + mod}`, `attack ${fmt(c.prof + mod)}`);
		}
		const lv = slotLevels(c);
		if (lv.length) parts.push(`slots ${lv.map((l) => `${l}: ${slotMax(c, l) - slotUsed(c, l)}/${slotMax(c, l)}`).join(", ")}`);
		el.setText(parts.join(" · "));
	},
	cell(el, c) {
		const sc = c.data.spellcasting;
		el.setText(sc?.ability ? `DC ${8 + c.prof + c.mods[sc.ability]}` : "—");
	},
};

/* ---------------- czary ---------------- */

async function togglePrepared(c: SheetCtx, key: string) {
	const defaults = preparedSet(c);
	await c.updateState((s) => {
		const set = new Set(s.prepared ?? defaults);
		if (set.has(key)) set.delete(key);
		else set.add(key);
		s.prepared = [...set];
	});
}

/** Zużywa najniższy wolny slot na poziomie czaru lub wyższym (tylko przy włączonych rzutach). */
async function castSpell(c: SheetCtx, r: SpellRow) {
	if (!r.prepared) return void new Notice(`${r.key} is not prepared.`);
	let lvl = 0;
	for (let l = r.lvl; l <= 9; l++)
		if (slotMax(c, l) - slotUsed(c, l) > 0) {
			lvl = l;
			break;
		}
	if (!lvl) return void new Notice(`No free spell slots of level ${r.lvl} or higher.`);
	await c.updateState((s) => void (s.slots_used = { ...(s.slots_used ?? {}), [String(lvl)]: (s.slots_used?.[String(lvl)] ?? 0) + 1 }));
	new Notice(`Cast: ${r.key}${lvl > r.lvl ? ` (upcast to level ${lvl})` : ` (level ${lvl} slot)`}${r.sp.concentration ? " — remember concentration" : ""}`);
}

/** Menu „⋯” przy czarze: zawsze przygotowany, edycja, usunięcie (z „Undo”). */
function spellActions(c: SheetCtx, r: SpellRow): RowAction[] {
	const index = (c.data.spells ?? []).findIndex((s) => spellKey(normalizeSpell(s).name) === r.key);
	const setAlways = (on: boolean) =>
		c.updateData((d) => ({
			...d,
			spells: (d.spells ?? []).map((s, i) => {
				if (i !== index) return s;
				const sp = { ...normalizeSpell(s) };
				if (on) sp.always = true;
				else delete sp.always;
				return Object.keys(sp).length === 1 ? sp.name : sp;
			}),
		}));
	const actions: RowAction[] = [];
	if (r.lvl > 0) actions.push(r.sp.always ? { title: "Not always prepared", icon: "circle", run: () => setAlways(false) } : { title: "Always prepared", icon: "check-circle", run: () => setAlways(true) });
	actions.push({ title: "Edit spells", icon: "pencil", run: () => c.edit() });
	actions.push({
		title: `Remove ${r.key}`,
		icon: "trash-2",
		warning: true,
		run: () => c.changeWithUndo(`Removed spell: ${r.key}.`, (d) => ({ ...d, spells: (d.spells ?? []).filter((_, i) => i !== index) })),
	});
	return actions;
}

export const spells: SectionDef = {
	id: "spells",
	label: "Spells",
	// Postać czarująca (ze `spellcasting`) widzi sekcję także bez czarów — z przyciskiem „Dodaj czar”
	empty: (c) => !(c.data.spells ?? []).length && !c.data.spellcasting,
	render(el, c) {
		const rows = spellRows(c);
		if (!rows.length) {
			el.createDiv({ text: (c.data.spells ?? []).length ? "No spells match the filter." : "No spells.", cls: "cs-empty" });
			return void c.addButton(el, "spell");
		}
		const list = el.createDiv({ cls: "cs-spell-list" });
		if (!c.o.filters.spells?.prepared_only && rows.some((r) => !r.prepared)) {
			const btn = el.createEl("button", { text: "Prepared only", cls: "cs-btn cs-filter" });
			el.insertBefore(btn, list);
			c.on(btn, "click", () => {
				const on = !list.hasClass("cs-only-prepared");
				list.toggleClass("cs-only-prepared", on);
				btn.toggleClass("mod-cta", on);
			});
		}
		for (const [lvl, group] of byLevel(rows)) {
			const g = list.createDiv({ cls: "cs-spell-group" });
			if (!group.some((r) => r.prepared)) g.addClass("is-all-unprepared");
			g.createDiv({ text: levelLabel(lvl), cls: "cs-spell-level" });
			for (const r of group) {
				const row = g.createDiv({ cls: "cs-spell" });
				if (!r.prepared) row.addClass("is-unprepared");
				if (r.sp.notes) row.setAttr("title", r.sp.notes);
				if (r.lvl > 0) {
					const cb = row.createEl("input", { cls: "cs-prep" });
					cb.type = "checkbox";
					cb.checked = r.prepared;
					cb.disabled = !!r.sp.always;
					cb.setAttr("title", r.sp.always ? "Always prepared" : "Prepared");
					c.on(cb, "change", () => togglePrepared(c, r.key));
				} else row.createSpan({ cls: "cs-prep-spacer" });
				const main = row.createDiv({ cls: "cs-spell-main" });
				c.markdown(r.sp.name, main.createSpan({ cls: "cs-inline-md" }));
				if (r.sp.concentration) main.createSpan({ text: "C", cls: "cs-tag", attr: { title: "Concentration" } });
				if (r.sp.ritual) main.createSpan({ text: "R", cls: "cs-tag", attr: { title: "Ritual" } });
				const meta = [r.sp.school, r.sp.time, r.sp.range].filter(Boolean).join(" · ");
				if (meta) main.createDiv({ text: meta, cls: "cs-spell-meta" });
				const right = row.createDiv({ cls: "cs-spell-actions" });
				if (r.sp.damage) c.dice(right.createSpan(), r.sp.damage, `${r.key} — roll`);
				if (c.rolls && r.lvl > 0) {
					const cast = right.createEl("button", { text: "Cast", cls: "cs-btn cs-btn-small" });
					c.on(cast, "click", () => castSpell(c, r));
				}
				c.rowMenu(right, spellActions(c, r), row);
			}
		}
		c.addButton(el.createDiv({ cls: "cs-add-row" }), "spell");
	},
	compact(el, c) {
		const groups = byLevel(spellRows(c));
		if (!groups.length) return void el.setText("—");
		for (const [lvl, group] of groups) {
			const p = el.createDiv({ cls: "cs-compact-line" });
			p.createSpan({ text: `${levelLabel(lvl)}: `, cls: "cs-label" });
			group.forEach((r, i) => {
				if (i) p.appendText(", ");
				const s = p.createSpan({ cls: `cs-inline-md${r.prepared ? "" : " is-unprepared"}` });
				c.markdown(r.sp.name, s);
			});
		}
	},
};
