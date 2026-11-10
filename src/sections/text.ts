import type { CustomField, Feature, RestKind } from "../types";
import type { SheetCtx } from "./context";
import type { SectionDef } from "./types";

/** Dopisek „(krótki odp.)” / „(długi odp.)” przy liczniku, który odnawia odpoczynek. */
function rechargeNote(parent: HTMLElement, recharge: RestKind | undefined) {
	if (recharge) parent.createSpan({ text: recharge === "short" ? " (short rest)" : " (long rest)", cls: "cs-label" });
}

/* ---------------- zdolności i atuty (z licznikami użyć) ---------------- */

const featName = (f: Feature) => (typeof f === "string" ? f : f.name);

function featureList(el: HTMLElement, c: SheetCtx, key: "features" | "feats", compact: boolean) {
	const list: Feature[] = c.data[key] ?? [];
	const noun = key === "features" ? "feature" : "feat";
	if (!list.length) {
		if (compact) return void el.setText("—");
		el.createDiv({ text: key === "features" ? "No features." : "No feats.", cls: "cs-empty" });
		const add = el.createEl("button", { text: `+ Add ${noun}`, cls: "cs-btn cs-add" });
		return void c.on(add, "click", () => c.edit((d) => ({ ...d, [key]: [...(d[key] ?? []), { name: "" }] })));
	}
	if (compact) return void el.setText(list.map(featName).join(", "));
	const ul = el.createEl("ul", { cls: "cs-features" });
	for (const [index, f] of list.entries()) {
		const li = ul.createEl("li");
		// Menu „⋯”: edycja i usunięcie (z „Undo”)
		const menu = () =>
			c.rowMenu(li, [
				{ title: `Edit ${key}`, icon: "pencil", run: () => c.edit() },
				{ title: `Remove ${featName(f)}`, icon: "trash-2", warning: true, run: () => c.changeWithUndo(`Removed ${noun}: ${featName(f)}.`, (d) => ({ ...d, [key]: (d[key] ?? []).filter((_, i) => i !== index) })) },
			], li);
		if (typeof f === "string") {
			c.markdown(f, li.createSpan({ cls: "cs-inline-md" }));
			menu();
			continue;
		}
		li.createEl("strong", { text: f.name });
		// `uses` może być formułą, np. "{{max(1, mod.cha)}}" — liczba kratek rośnie z postacią
		const uses = c.num(f.uses);
		if (uses.error) c.numError(li, f.uses, uses.error);
		else if (uses.value && uses.value > 0) {
			const max = Math.min(uses.value, 20);
			const used = Math.min(max, c.state.uses?.[f.name] ?? 0);
			li.appendText(" ");
			c.checkboxes(li, max, used, (n) => c.updateState((s) => void (s.uses = { ...(s.uses ?? {}), [f.name]: n })), `${f.name} — use`);
			rechargeNote(li, f.recharge);
		}
		if (f.desc) {
			li.appendText(" — ");
			c.markdown(f.desc, li.createSpan({ cls: "cs-inline-md" }));
		}
		menu();
	}
}

export const features: SectionDef = {
	id: "features",
	label: "Features",
	empty: (c) => !c.data.features?.length,
	render: (el, c) => featureList(el, c, "features", false),
	compact: (el, c) => featureList(el, c, "features", true),
};

export const feats: SectionDef = {
	id: "feats",
	label: "Feats",
	empty: (c) => !c.data.feats?.length,
	render: (el, c) => featureList(el, c, "feats", false),
	compact: (el, c) => featureList(el, c, "feats", true),
};

/* ---------------- biegłości i osobowość ---------------- */

const asText = (v: string | string[] | undefined) => (Array.isArray(v) ? v.join(", ") : v ?? "");
const PROFS: [string, string][] = [["armor", "Armor"], ["weapons", "Weapons"], ["tools", "Tools"], ["languages", "Languages"]];

export const proficiencies: SectionDef = {
	id: "proficiencies",
	label: "Proficiencies",
	empty: (c) => !c.data.proficiencies,
	render(el, c) {
		const p = c.data.proficiencies ?? {};
		const dl = el.createDiv({ cls: "cs-deflist" });
		for (const [k, label] of PROFS) {
			const v = asText(p[k as keyof typeof p]);
			if (!v) continue;
			const row = dl.createDiv();
			row.createSpan({ text: `${label}: `, cls: "cs-label" });
			row.appendText(v);
		}
		if (!dl.childElementCount) dl.setText("—");
	},
	compact(el, c) {
		const p = c.data.proficiencies ?? {};
		el.setText(PROFS.map(([k, l]) => (asText(p[k as keyof typeof p]) ? `${l}: ${asText(p[k as keyof typeof p])}` : "")).filter(Boolean).join(" · ") || "—");
	},
};

const PERSONALITY: [string, string][] = [["traits", "Personality traits"], ["ideals", "Ideals"], ["bonds", "Bonds"], ["flaws", "Flaws"]];

export const personality: SectionDef = {
	id: "personality",
	label: "Personality",
	empty: (c) => !c.data.personality,
	render(el, c) {
		const p = (c.data.personality ?? {}) as Record<string, string | undefined>;
		for (const [k, label] of PERSONALITY) {
			if (!p[k]) continue;
			const row = el.createDiv({ cls: "cs-deflist" });
			row.createDiv({ text: label, cls: "cs-label" });
			c.markdown(p[k]!, row.createDiv());
		}
	},
};

export const notes: SectionDef = {
	id: "notes",
	label: "Notes",
	empty: (c) => !c.data.notes,
	render(el, c) {
		if (c.data.notes) c.markdown(c.data.notes, el.createDiv({ cls: "cs-notes" }));
	},
};

/* ---------------- własne pola ---------------- */

export function customValue(c: SheetCtx, f: CustomField): unknown {
	return c.state.custom?.[f.id] ?? f.default;
}

function saveCustom(c: SheetCtx, id: string, value: unknown) {
	return c.updateState((s) => {
		const custom = { ...(s.custom ?? {}) };
		if (value === undefined || value === "" || (Array.isArray(value) && !value.length)) delete custom[id];
		else custom[id] = value;
		if (Object.keys(custom).length) s.custom = custom;
		else delete s.custom;
	});
}

/**
 * Jedno własne pole. `withLabel: false` — bez nazwy pola przed kontrolką
 * (sekcja custom.<id> ma już nazwę pola w tytule modułu).
 */
export function renderCustomField(el: HTMLElement, c: SheetCtx, f: CustomField, compact: boolean, withLabel = true) {
	const row = el.createDiv({ cls: compact ? "cs-inline-field" : "cs-custom-row" });
	if (withLabel) row.createSpan({ text: f.name, cls: "cs-label" });
	const v = customValue(c, f);
	switch (f.type) {
		case "counter": {
			const m = c.num(f.max);
			if (m.error) c.numError(row, f.max, m.error);
			const max = Math.max(1, Math.min(m.value ?? 1, 30));
			const used = typeof v === "number" ? Math.min(max, v) : 0;
			c.checkboxes(row, max, used, (n) => saveCustom(c, f.id, n), f.name);
			rechargeNote(row, f.recharge);
			break;
		}
		case "check": {
			const cb = row.createEl("input", { cls: "cs-check" });
			cb.type = "checkbox";
			cb.checked = v === true;
			cb.setAttr("aria-label", f.name);
			c.on(cb, "change", () => saveCustom(c, f.id, cb.checked || undefined));
			break;
		}
		case "number": {
			const input = c.numberInput(row, typeof v === "number" ? v : undefined, (n) => saveCustom(c, f.id, n), { width: "5em", max: c.num(f.max).value });
			input.setAttr("aria-label", f.name);
			break;
		}
		case "list":
		case "text":
		default: {
			const input = row.createEl("input", { cls: "cs-text", attr: { type: "text", "aria-label": f.name } });
			input.value = Array.isArray(v) ? v.join(", ") : typeof v === "string" ? v : "";
			if (f.type === "list") input.placeholder = "comma-separated";
			c.on(input, "change", () =>
				saveCustom(c, f.id, f.type === "list" ? input.value.split(",").map((x) => x.trim()).filter(Boolean) : input.value.trim())
			);
		}
	}
}

export const customAll: SectionDef = {
	id: "custom",
	label: "Custom fields",
	empty: (c) => !c.data.custom?.length,
	render(el, c) {
		for (const f of c.data.custom ?? []) renderCustomField(el, c, f, false);
	},
	compact(el, c) {
		for (const f of c.data.custom ?? []) renderCustomField(el, c, f, true);
	},
};

/** Sekcja jednego własnego pola: custom.<id>. Nazwa pola jest w tytule modułu, więc kontrolka bez etykiety. */
export function customOne(id: string): SectionDef {
	const find = (c: SheetCtx) => (c.data.custom ?? []).find((f) => f.id === id);
	return {
		id: `custom.${id}`,
		label: id,
		empty: (c) => !find(c),
		render(el, c) {
			const f = find(c);
			if (f) renderCustomField(el, c, f, false, false);
			else el.createDiv({ text: `This character has no field "${id}" (add it under custom in the character block).`, cls: "cs-empty" });
		},
		compact(el, c) {
			const f = find(c);
			if (f) renderCustomField(el, c, f, true, false);
		},
		cell(el, c) {
			const f = find(c);
			if (!f) return void el.setText("—");
			const v = customValue(c, f);
			el.setText(f.type === "counter" ? `${typeof v === "number" ? v : 0}/${c.num(f.max).value ?? 1}` : f.type === "check" ? (v === true ? "✓" : "—") : Array.isArray(v) ? v.join(", ") : v === undefined ? "—" : String(v));
		},
	};
}
