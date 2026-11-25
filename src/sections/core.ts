import { ABILITIES, ABILITY_LABELS, ROLL_MODE_LABELS, SKILLS, currentHp, cycleSkill, fmt, hitDiceTotal, hitDieType, initiativeBonus, maxHp, toggleSave } from "../rules";
import type { SheetCtx } from "./context";
import type { SectionDef } from "./types";

export const EVENT_ROLL_MODE = "dnd-cs:roll-mode";

export const skillBonus = (c: SheetCtx, key: string) => {
	const s = SKILLS[key];
	const level = (c.data.expertise ?? []).includes(key) ? 2 : (c.data.skills ?? []).includes(key) ? 1 : 0;
	return { level, bonus: c.mods[s.ability] + c.prof * level };
};
export const passivePerception = (c: SheetCtx) => 10 + skillBonus(c, "perception").bonus;

const line = (el: HTMLElement, parts: (string | undefined | false)[]) => el.createSpan({ text: parts.filter(Boolean).join(" · "), cls: "cs-line" });

/* ---------------- nagłówek ---------------- */

const subtitle = (c: SheetCtx) =>
	[c.data.race, c.data.class && `${c.data.class} ${c.data.level ?? 1}`, c.data.background, c.data.alignment, c.data.xp !== undefined ? `${c.data.xp} XP` : undefined].filter(Boolean).join(" · ");

/** Podtytuł z linkami do notatek kompendium (rasa, klasa, pochodzenie), gdy takie notatki są. */
const subtitleLinks = (c: SheetCtx) =>
	[
		c.data.race && c.linkName(c.data.race, "species").text,
		c.data.class && `${c.linkName(c.data.class, "class").text} ${c.data.level ?? 1}`,
		c.data.background && c.linkName(c.data.background, "background").text,
		c.data.alignment,
		c.data.xp !== undefined ? `${c.data.xp} XP` : undefined,
	]
		.filter(Boolean)
		.join(" · ");

export const header: SectionDef = {
	id: "header",
	label: "Header",
	bare: true,
	render(el, c) {
		const head = el.createDiv({ cls: "cs-header" });
		const titles = head.createDiv({ cls: "cs-titles" });
		if (c.o.showTitle) titles.createDiv({ text: c.name, cls: "cs-name" });
		if (subtitle(c)) c.markdown(subtitleLinks(c), titles.createDiv({ cls: "cs-subtitle cs-inline-md" }));
		const actions = head.createDiv({ cls: "cs-actions" });
		if (c.rolls) {
			const modeBtn = actions.createEl("button", { cls: "cs-btn" });
			const update = () => {
				const mode = c.plugin.settings.rollMode;
				modeBtn.setText(ROLL_MODE_LABELS[mode]);
				modeBtn.toggleClass("mod-cta", mode !== "normal");
			};
			update();
			c.on(modeBtn, "click", () => c.plugin.cycleRollMode());
			c.o.component.registerEvent(c.app.workspace.on(EVENT_ROLL_MODE as "quit", update));
		}
		// Jedno menu „⋯” zamiast rzędu przycisków — karta ma wyglądać jak kartka, nie jak pasek narzędzi
		const menu = c.rowMenu(actions, [
			{ title: "Edit character", icon: "pencil", run: () => c.edit() },
			{ title: "Short rest", icon: "coffee", run: () => c.plugin.shortRest(c.file) },
			{ title: "Long rest", icon: "moon", run: () => c.plugin.longRest(c.file) },
			{ title: "Add to combat", icon: "swords", run: () => c.plugin.encounter.addCharacter(c.file) },
		]);
		menu.setAttr("aria-label", "Character actions: edit, rest, combat");
	},
	compact(el, c) {
		if (c.o.showTitle) el.createSpan({ text: c.name, cls: "cs-strong" });
		if (subtitle(c)) {
			const sub = el.createSpan({ cls: "cs-subtitle cs-inline-md" });
			c.markdown(`${c.o.showTitle ? "— " : ""}${subtitleLinks(c)}`, sub);
		}
	},
	cell(el, c) {
		el.setText([c.data.class && `${c.data.class} ${c.data.level ?? 1}`, c.data.race].filter(Boolean).join(", ") || "—");
	},
};

/* ---------------- PW ---------------- */

/** Maksimum PW jako tekst; przy tymczasowej zmianie z podpowiedzią „24 +5 tymczasowo”. */
function maxLabel(parent: HTMLElement, c: SheetCtx) {
	const base = maxHp(c.data);
	const max = maxHp(c.data, c.state);
	const el = parent.createSpan({ text: `/ ${max}`, cls: "cs-label" });
	if (max !== base) {
		el.addClass("cs-hp-mod");
		el.setAttr("title", `Maximum ${base} ${fmt(max - base)} temporarily — resets on a long rest`);
	}
	return el;
}

function hpEditor(el: HTMLElement, c: SheetCtx, withBar: boolean) {
	const max = maxHp(c.data, c.state);
	const cur = currentHp(c.data, c.state);
	const wrap = el.createDiv({ cls: "cs-hp-edit" });
	c.numberInput(wrap, cur, (n) => c.updateState((s) => void (s.hp = n === undefined ? undefined : Math.max(0, Math.min(maxHp(c.data, s), n)))), { min: 0, max, width: "4em" });
	maxLabel(wrap, c);
	wrap.createSpan({ text: "temp", cls: "cs-label cs-gap" });
	c.numberInput(wrap, c.state.temp_hp, (n) => c.updateState((s) => (n ? (s.temp_hp = n) : delete s.temp_hp)), { min: 0, width: "3.5em", placeholder: "0" });
	if (withBar) {
		const fill = el.createDiv({ cls: "cs-hp-bar" }).createDiv({ cls: "cs-hp-fill" });
		fill.style.width = `${max ? Math.round((cur / max) * 100) : 0}%`;
	}
}

/**
 * Tymczasowa zmiana maksimum PW (np. +5 z Aid, −7 z wyssania życia). Obniżenie maksimum
 * przycina bieżące PW, a długi odpoczynek kończy zmianę.
 */
function maxModField(parent: HTMLElement, c: SheetCtx) {
	const f = parent.createDiv({ cls: "cs-inline-field" });
	f.createSpan({ text: "Temp. max HP", cls: "cs-label" });
	const input = c.numberInput(
		f,
		c.state.temp_max_hp,
		(n) =>
			c.updateState((s) => {
				if (n) s.temp_max_hp = n;
				else delete s.temp_max_hp;
				const m = maxHp(c.data, s);
				if (s.hp !== undefined && s.hp > m) s.hp = m;
			}),
		{ width: "4em", placeholder: "±0" }
	);
	input.setAttr("aria-label", "Temporary change to max HP");
	input.setAttr("title", "e.g. 5 from Aid or -7 from life drain; resets on a long rest");
}

const hpText = (c: SheetCtx) => `${currentHp(c.data, c.state)}/${maxHp(c.data, c.state)}${c.state.temp_hp ? ` (+${c.state.temp_hp})` : ""}`;

export const hp: SectionDef = {
	id: "hp",
	label: "Hit points",
	render(el, c) {
		hpEditor(el, c, true);
		maxModField(el.createDiv({ cls: "cs-combat-extra" }), c);
	},
	compact(el, c) {
		el.createSpan({ text: "HP ", cls: "cs-label" });
		hpEditor(el, c, false);
		if (c.state.temp_max_hp) maxModField(el, c); // kompaktowo tylko, gdy zmiana jest aktywna
	},
	cell(el, c) {
		el.setText(hpText(c));
	},
};

/* ---------------- walka ---------------- */

export const combat: SectionDef = {
	id: "combat",
	label: "Combat",
	render(el, c) {
		const d = c.data;
		const grid = el.createDiv({ cls: "cs-combat" });
		c.box(grid, "AC", String(d.ac ?? 10));
		const hpBox = grid.createDiv({ cls: "cs-box cs-hp" });
		hpEditor(hpBox, c, true);
		hpBox.createDiv({ text: "HP", cls: "cs-label" });
		c.box(grid, "Speed", String(d.speed ?? "30 ft."));
		const init = initiativeBonus(d);
		c.rollable(c.box(grid, "Initiative", fmt(init)), "Initiative", init);
		c.box(grid, "Proficiency", fmt(c.prof));
		c.box(grid, "Passive Perception", String(passivePerception(c)));

		const extra = el.createDiv({ cls: "cs-combat-extra" });
		maxModField(extra, c);
		const total = hitDiceTotal(d);
		const die = hitDieType(d);
		const hd = extra.createDiv({ cls: "cs-inline-field" });
		hd.createSpan({ text: `Hit Dice${die ? ` (d${die})` : ""}`, cls: "cs-label" });
		c.checkboxes(hd, Math.min(total, 20), c.state.hit_dice_used ?? 0, (n) => c.updateState((s) => void (s.hit_dice_used = n)), "Spent die");
		const death = extra.createDiv({ cls: "cs-inline-field" });
		death.createSpan({ text: "Death saves — successes", cls: "cs-label" });
		c.checkboxes(death, 3, c.state.death?.success ?? 0, (n) => c.updateState((s) => void (s.death = { ...s.death, success: n })), "Success");
		death.createSpan({ text: "failures", cls: "cs-label" });
		c.checkboxes(death, 3, c.state.death?.fail ?? 0, (n) => c.updateState((s) => void (s.death = { ...s.death, fail: n })), "Failure");
		const insp = extra.createEl("label", { cls: "cs-inline-field" });
		const cb = insp.createEl("input", { cls: "cs-check" });
		cb.type = "checkbox";
		cb.checked = !!c.state.inspiration;
		c.on(cb, "change", () => c.updateState((s) => (cb.checked ? (s.inspiration = true) : delete s.inspiration)));
		insp.createSpan({ text: "Inspiration", cls: "cs-label" });
	},
	compact(el, c) {
		const d = c.data;
		line(el, [`AC ${d.ac ?? 10}`, `HP ${hpText(c)}`, `Speed ${d.speed ?? "30 ft."}`, `Initiative ${fmt(initiativeBonus(d))}`, `Proficiency ${fmt(c.prof)}`, `PP ${passivePerception(c)}`, c.state.inspiration && "Inspiration"]);
	},
};

export const ac: SectionDef = {
	id: "ac",
	label: "AC",
	render(el, c) {
		c.box(el, "AC", String(c.data.ac ?? 10));
	},
	compact(el, c) {
		el.setText(`AC ${c.data.ac ?? 10}`);
	},
	cell(el, c) {
		el.setText(String(c.data.ac ?? 10));
	},
};

export const passive: SectionDef = {
	id: "passive",
	label: "Passive Perception",
	render(el, c) {
		c.box(el, "Passive Perception", String(passivePerception(c)));
	},
	compact(el, c) {
		el.setText(`Passive Perception ${passivePerception(c)}`);
	},
	cell(el, c) {
		el.setText(String(passivePerception(c)));
	},
};

/* ---------------- stany ---------------- */

export const conditions: SectionDef = {
	id: "conditions",
	label: "Conditions",
	render(el, c) {
		const input = el.createEl("input", { cls: "cs-text", attr: { type: "text", placeholder: "e.g. poisoned, prone" } });
		input.value = (c.state.conditions ?? []).join(", ");
		c.on(input, "change", () =>
			c.updateState((s) => {
				const list = input.value.split(",").map((x) => x.trim()).filter(Boolean);
				if (list.length) s.conditions = list;
				else delete s.conditions;
			})
		);
	},
	compact(el, c) {
		el.setText(`Conditions: ${(c.state.conditions ?? []).join(", ") || "—"}`);
	},
	cell(el, c) {
		el.setText((c.state.conditions ?? []).join(", ") || "—");
	},
};

/* ---------------- cechy, rzuty obronne, umiejętności ---------------- */

export const abilities: SectionDef = {
	id: "abilities",
	label: "Abilities",
	render(el, c) {
		const grid = el.createDiv({ cls: "cs-abilities" });
		const saves = new Set(c.data.saves ?? []);
		const scores = c.data.stats;
		for (const a of ABILITIES) {
			const cell = grid.createDiv({ cls: "cs-ability" });
			cell.createDiv({ text: ABILITY_LABELS[a], cls: "cs-label" });
			const modEl = cell.createDiv({ text: fmt(c.mods[a]), cls: "cs-mod" });
			c.rollable(modEl, `${ABILITY_LABELS[a]} check`, c.mods[a]);
			const score = Array.isArray(scores) ? scores[ABILITIES.indexOf(a)] : scores?.[a];
			cell.createDiv({ text: String(score ?? 10), cls: "cs-score" });
			const save = c.mods[a] + (saves.has(a) ? c.prof : 0);
			const saveEl = cell.createDiv({ cls: "cs-save" });
			const dot = saveEl.createSpan({ text: saves.has(a) ? "●" : "○", cls: "cs-dot" });
			dot.setAttr("title", "Saving throw proficiency — click to change");
			c.on(dot, "click", () => c.updateData((d) => toggleSave(d, a)));
			const sv = saveEl.createSpan({ text: ` save ${fmt(save)}` });
			c.rollable(sv, `${ABILITY_LABELS[a]} save`, save);
		}
	},
	compact(el, c) {
		line(el, ABILITIES.map((a) => `${ABILITY_LABELS[a]} ${fmt(c.mods[a])}`));
	},
	cell(el, c) {
		el.setText(ABILITIES.map((a) => `${ABILITY_LABELS[a][0]}${fmt(c.mods[a])}`).join(" "));
	},
};

export const saves: SectionDef = {
	id: "saves",
	label: "Saving throws",
	render(el, c) {
		const saves = new Set(c.data.saves ?? []);
		for (const a of ABILITIES) {
			const bonus = c.mods[a] + (saves.has(a) ? c.prof : 0);
			c.profRow(el, ABILITY_LABELS[a], bonus, saves.has(a) ? 1 : 0, () => c.updateData((d) => toggleSave(d, a)), `${ABILITY_LABELS[a]} save`);
		}
	},
	compact(el, c) {
		const saves = new Set(c.data.saves ?? []);
		ABILITIES.forEach((a, i) => {
			if (i) el.appendText(", ");
			el.createSpan({ text: `${ABILITY_LABELS[a]} ${fmt(c.mods[a] + (saves.has(a) ? c.prof : 0))}`, cls: saves.has(a) ? "cs-strong" : "" });
		});
	},
};

const skillList = (c: SheetCtx, compactDefault: boolean) => {
	const filter = c.o.filters.skills;
	const all = Object.entries(SKILLS).sort((x, y) => x[1].label.localeCompare(y[1].label, "en"));
	if (filter?.length) return all.filter(([k, s]) => filter.includes(k) || filter.includes(s.label.toLowerCase()));
	// Kompaktowo bez filtra: tylko umiejętności z biegłością
	return compactDefault ? all.filter(([k]) => skillBonus(c, k).level > 0) : all;
};

export const skills: SectionDef = {
	id: "skills",
	label: "Skills",
	render(el, c) {
		const list = el.createDiv({ cls: "cs-skill-list" });
		for (const [key, s] of skillList(c, false)) {
			const { level, bonus } = skillBonus(c, key);
			c.profRow(list, `${s.label} (${ABILITY_LABELS[s.ability]})`, bonus, level, () => c.updateData((d) => cycleSkill(d, key)), s.label);
		}
	},
	compact(el, c) {
		const list = skillList(c, true);
		if (!list.length) return void el.setText("—");
		list.forEach(([key, s], i) => {
			if (i) el.appendText(", ");
			const { level, bonus } = skillBonus(c, key);
			el.createSpan({ text: `${s.label} ${fmt(bonus)}${level === 2 ? "◆" : ""}`, cls: level ? "cs-strong" : "" });
		});
	},
};
