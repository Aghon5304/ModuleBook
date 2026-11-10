import { Notice } from "obsidian";
import { fmt, normalizeItem, spellKey, toggleInventoryFlag, weaponAttack } from "../rules";
import type { Attack, CharacterData, Coins, InventoryItem } from "../types";
import type { RowAction, SheetCtx } from "./context";
import type { SectionDef } from "./types";

/* ---------------- ataki ---------------- */

/** Premia do trafienia. `bonus` może być formułą (np. "{{mod.cha}}" dla broni paktu). */
const toHit = (c: SheetCtx, a: Attack) => {
	const bonus = c.num(a.bonus);
	return { hit: c.mods[a.ability ?? "str"] + (a.proficient === false ? 0 : c.prof) + (bonus.value ?? 0), error: bonus.error };
};

export const attacks: SectionDef = {
	id: "attacks",
	label: "Attacks",
	empty: (c) => !c.data.attacks?.length,
	render(el, c) {
		const list = c.data.attacks ?? [];
		if (!list.length) {
			el.createDiv({ text: "No attacks.", cls: "cs-empty" });
			const add = el.createEl("button", { text: "+ Add attack", cls: "cs-btn cs-add" });
			return void c.on(add, "click", () => c.edit((d) => ({ ...d, attacks: [...(d.attacks ?? []), { name: "" }] })));
		}
		const table = el.createEl("table", { cls: "cs-table" });
		const head = table.createEl("tr");
		["Weapon", "To hit", "Damage", ""].forEach((h) => head.createEl("th", { text: h }));
		for (const [index, a] of list.entries()) {
			const tr = table.createEl("tr");
			const name = tr.createEl("td");
			c.markdown(c.linkName(a.name, "item").text, name.createSpan({ cls: "cs-inline-md" }));
			if (a.notes) name.setAttr("title", c.t(a.notes));
			const { hit, error } = toHit(c, a);
			const hitCell = tr.createEl("td", { text: fmt(hit), cls: "cs-strong" });
			if (error) c.numError(hitCell, a.bonus, error);
			c.rollable(hitCell, `${a.name} — to hit`, hit);
			const dmg = tr.createEl("td");
			if (a.damage) c.dice(dmg, c.t(a.damage), `${a.name} — damage`);
			c.rowMenu(tr.createEl("td", { cls: "cs-row-menu-cell" }), [
				{ title: "Edit attacks", icon: "pencil", run: () => c.edit() },
				{ title: `Remove ${a.name}`, icon: "trash-2", warning: true, run: () => c.changeWithUndo(`Removed attack: ${a.name}.`, (d) => ({ ...d, attacks: (d.attacks ?? []).filter((_, i) => i !== index) })) },
			], tr);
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
	label: "Inventory",
	// Ekwipunek pokazujemy zawsze — przy pustym jest przycisk „Dodaj przedmiot”
	render(el, c) {
		const rows = itemRows(c);
		if (!rows.length) {
			el.createDiv({ text: (c.data.inventory ?? []).length ? "No equipped items." : "No items.", cls: "cs-empty" });
			return void c.addButton(el, "item");
		}
		const table = el.createEl("table", { cls: "cs-table cs-inventory" });
		const head = table.createEl("tr");
		["Equipped", "Item", "Qty", "Weight", "Attuned", ""].forEach((h) => head.createEl("th", { text: h }));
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
		foot.createSpan({ text: `Total weight: ${+totalWeight.toFixed(2)} lb` });
		const att = foot.createSpan({ text: `Attuned: ${attuned}/3` });
		if (attuned > 3) att.addClass("cs-error-text");
		c.addButton(foot, "item");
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

	// Menu „⋯”: ilość, atak z broni, usunięcie (z „Undo”)
	const label = spellKey(it.name);
	const actions: RowAction[] = [
		{ title: "Quantity +1", icon: "plus", run: () => c.updateData((d) => setQty(d, index, qty + 1)) },
	];
	if (qty > 1) actions.push({ title: "Quantity −1", icon: "minus", run: () => c.updateData((d) => setQty(d, index, qty - 1)) });
	if (typeof fm?.damage === "string")
		actions.push({
			title: "Add as attack",
			icon: "swords",
			run: () =>
				c.updateData((d) => {
					new Notice(`Attack added: ${label}`);
					return { ...d, attacks: [...(d.attacks ?? []), weaponAttack(label, fm, c.mods)] };
				}),
		});
	actions.push({ title: "Edit inventory", icon: "pencil", run: () => c.edit() });
	actions.push({
		title: `Remove ${label}`,
		icon: "trash-2",
		warning: true,
		run: () => c.changeWithUndo(`Removed from inventory: ${label}.`, (d) => ({ ...d, inventory: (d.inventory ?? []).filter((_, i) => i !== index) })),
	});
	c.rowMenu(tr.createEl("td", { cls: "cs-row-menu-cell" }), actions, tr);
}

/** Ustawia ilość przedmiotu o danym indeksie (1 = bez pola qty). */
function setQty(d: CharacterData, index: number, qty: number): CharacterData {
	const inventory = (d.inventory ?? []).map((raw, i) => {
		if (i !== index) return raw;
		const item = { ...normalizeItem(raw) };
		if (qty <= 1) delete item.qty;
		else item.qty = qty;
		return Object.keys(item).length === 1 && typeof raw === "string" ? item.name : item;
	});
	return { ...d, inventory };
}

/* ---------------- monety ---------------- */

const COINS: [keyof Coins, string][] = [["cp", "CP"], ["sp", "SP"], ["ep", "EP"], ["gp", "GP"], ["pp", "PP"]];
const coins = (c: SheetCtx): Coins => ({ ...(c.data.coins ?? {}), ...(c.state.coins ?? {}) });

export const coinsSection: SectionDef = {
	id: "coins",
	label: "Coins",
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
