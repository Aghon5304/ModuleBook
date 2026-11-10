import { fmt, normalizeItem, toggleInventoryFlag } from "../rules";
import type { Attack, Coins, InventoryItem } from "../types";
import type { SheetCtx } from "./context";
import type { SectionDef } from "./types";

/* ---------------- ataki ---------------- */

/** Premia do trafienia. `bonus` może być formułą (np. "{{mod.cha}}" dla broni paktu). */
const toHit = (c: SheetCtx, a: Attack) => {
	const bonus = c.num(a.bonus);
	return { hit: c.mods[a.ability ?? "str"] + (a.proficient === false ? 0 : c.prof) + (bonus.value ?? 0), error: bonus.error };
};

export const attacks: SectionDef = {
	id: "attacks",
	label: "Ataki",
	empty: (c) => !c.data.attacks?.length,
	render(el, c) {
		const list = c.data.attacks ?? [];
		if (!list.length) return void el.createDiv({ text: "Brak ataków.", cls: "cs-empty" });
		const table = el.createEl("table", { cls: "cs-table" });
		const head = table.createEl("tr");
		["Broń", "Trafienie", "Obrażenia"].forEach((h) => head.createEl("th", { text: h }));
		for (const a of list) {
			const tr = table.createEl("tr");
			const name = tr.createEl("td");
			c.markdown(c.linkName(a.name, "item").text, name.createSpan({ cls: "cs-inline-md" }));
			if (a.notes) name.setAttr("title", c.t(a.notes));
			const { hit, error } = toHit(c, a);
			const hitCell = tr.createEl("td", { text: fmt(hit), cls: "cs-strong" });
			if (error) c.numError(hitCell, a.bonus, error);
			c.rollable(hitCell, `${a.name} — trafienie`, hit);
			const dmg = tr.createEl("td");
			if (a.damage) c.dice(dmg, c.t(a.damage), `${a.name} — obrażenia`);
		}
	},
	compact(el, c) {
		const list = c.data.attacks ?? [];
		el.setText(list.length ? list.map((a) => `${a.name} ${fmt(toHit(c, a).hit)}${a.damage ? ` (${c.t(a.damage)})` : ""}`).join(", ") : "—");
	},
};

/* ---------------- ekwipunek ---------------- */

function itemRows(c: SheetCtx) {
	const equippedOnly = c.o.filters.inventory?.equipped_only;
	return (c.data.inventory ?? [])
		.map((raw, index) => ({ index, it: normalizeItem(raw) }))
		.filter((r) => !equippedOnly || r.it.equipped);
}

export const inventory: SectionDef = {
	id: "inventory",
	label: "Ekwipunek",
	empty: (c) => !(c.data.inventory ?? []).length,
	render(el, c) {
		const rows = itemRows(c);
		if (!rows.length) return void el.createDiv({ text: "Brak przedmiotów.", cls: "cs-empty" });
		const table = el.createEl("table", { cls: "cs-table cs-inventory" });
		const head = table.createEl("tr");
		["Założony", "Przedmiot", "Ilość", "Waga", "Dostrojony"].forEach((h) => head.createEl("th", { text: h }));
		let totalWeight = 0;
		let attuned = 0;
		for (const { index, it } of (c.data.inventory ?? []).map((raw, index) => ({ index, it: normalizeItem(raw) }))) {
			// Suma wagi i dostrojeń liczy cały ekwipunek, nawet gdy filtr pokazuje tylko założone
			const { fm } = c.linkName(it.name, "item");
			const unit = it.weight ?? (typeof fm?.weight === "number" ? fm.weight : undefined);
			if (unit) totalWeight += unit * (it.qty ?? 1);
			if (it.attuned) attuned++;
			if (!rows.some((r) => r.index === index)) continue;
			itemRow(table, c, index, it);
		}
		const foot = el.createDiv({ cls: "cs-inv-foot" });
		foot.createSpan({ text: `Łączna waga: ${+totalWeight.toFixed(2)} lb` });
		const att = foot.createSpan({ text: `Dostrojenia: ${attuned}/3` });
		if (attuned > 3) att.addClass("cs-error-text");
	},
	compact(el, c) {
		// Kompaktowo: tylko założone (albo wszystko, jeśli nic nie jest założone)
		const all = (c.data.inventory ?? []).map(normalizeItem);
		const shown = all.some((i) => i.equipped) ? all.filter((i) => i.equipped) : all;
		if (!shown.length) return void el.setText("—");
		shown.forEach((it, i) => {
			if (i) el.appendText(", ");
			const s = el.createSpan({ cls: "cs-inline-md" });
			c.markdown(`${c.linkName(it.name, "item").text}${(it.qty ?? 1) > 1 ? ` ×${it.qty}` : ""}`, s);
		});
	},
};

function itemRow(table: HTMLElement, c: SheetCtx, index: number, it: InventoryItem) {
	const { text, fm } = c.linkName(it.name, "item");
	const qty = it.qty ?? 1;
	const unit = it.weight ?? (typeof fm?.weight === "number" ? fm.weight : undefined);
	const needsAttune = fm?.attunement === true || !!it.attuned;
	const tr = table.createEl("tr");
	if (it.equipped) tr.addClass("is-equipped");
	const flag = (cell: HTMLElement, key: "equipped" | "attuned", checked: boolean) => {
		const cb = cell.createEl("input", { cls: "cs-check" });
		cb.type = "checkbox";
		cb.checked = checked;
		c.on(cb, "change", () => c.updateData((d) => toggleInventoryFlag(d, index, key)));
	};
	flag(tr.createEl("td"), "equipped", !!it.equipped);
	const nameCell = tr.createEl("td");
	c.markdown(text, nameCell.createSpan({ cls: "cs-inline-md" }));
	// Obrażenia z kompendium i notatka mogą mieć formuły (np. przedmiot homebrew „1k6{{+mod.cha}}”)
	const sub = [typeof fm?.rarity === "string" ? fm.rarity : undefined, typeof fm?.damage === "string" ? c.t(fm.damage) : undefined, it.notes && c.t(it.notes)].filter(Boolean).join(" · ");
	if (sub) nameCell.createDiv({ text: sub, cls: "cs-spell-meta" });
	tr.createEl("td", { text: String(qty) });
	tr.createEl("td", { text: unit !== undefined ? `${+(unit * qty).toFixed(2)} lb` : "—" });
	const att = tr.createEl("td");
	if (needsAttune) flag(att, "attuned", !!it.attuned);
}

/* ---------------- monety ---------------- */

const COINS: [keyof Coins, string][] = [["cp", "MM"], ["sp", "SM"], ["ep", "EM"], ["gp", "ZM"], ["pp", "PM"]];
const coins = (c: SheetCtx): Coins => ({ ...(c.data.coins ?? {}), ...(c.state.coins ?? {}) });

export const coinsSection: SectionDef = {
	id: "coins",
	label: "Monety",
	empty: (c) => !c.data.coins && !c.state.coins,
	render(el, c) {
		const wrap = el.createDiv({ cls: "cs-coins" });
		const now = coins(c);
		for (const [key, label] of COINS) {
			const f = wrap.createEl("label", { cls: "cs-coin" });
			f.createSpan({ text: label, cls: "cs-label" });
			c.numberInput(f, now[key], (n) => c.updateState((s) => void (s.coins = { ...coins(c), ...(s.coins ?? {}), [key]: n ?? 0 })), { min: 0, width: "5em", placeholder: "0" });
		}
	},
	compact(el, c) {
		const now = coins(c);
		el.setText(COINS.filter(([k]) => now[k]).map(([k, l]) => `${now[k]} ${l}`).join(" · ") || "—");
	},
};
