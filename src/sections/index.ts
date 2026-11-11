import { SECTION_LABELS } from "../view-config";
import { SheetCtx, SheetOptions } from "./context";
import { abilities, ac, combat, conditions, header, hp, passive, saves, skills } from "./core";
import { attacks, coinsSection, inventory } from "./gear";
import { spellcasting, spells } from "./magic";
import { customAll, customOne, features, feats, notes, personality, proficiencies } from "./text";
import { EDITORS } from "./edit";
import type { SectionDef } from "./types";

export { HOVER_SOURCE, SheetCtx, keepFocus, noticeWithUndo } from "./context";
export type { SheetOptions } from "./context";
export { EVENT_ROLL_MODE } from "./core";

/** Rejestr sekcji: id → definicja. Kolejność na karcie wynika z konfiguracji, nie z tego obiektu. */
export const SECTIONS: Record<string, SectionDef> = Object.fromEntries(
	[header, combat, hp, ac, passive, conditions, abilities, saves, skills, attacks, spellcasting, spells, inventory, coinsSection, features, feats, proficiencies, personality, notes, customAll].map((s) => [s.id, s])
);

export function getSection(id: string): SectionDef | undefined {
	return id.startsWith("custom.") ? customOne(id.slice(7)) : SECTIONS[id];
}

const sectionTitle = (def: SectionDef, c: SheetCtx) => {
	if (def.id.startsWith("custom.")) return (c.data.custom ?? []).find((f) => `custom.${f.id}` === def.id)?.name ?? def.id;
	return SECTION_LABELS[def.id] ?? def.label;
};

/** Link do notatki postaci z jej imieniem jako tekstem. */
const characterLink = (c: SheetCtx) => `[[${c.app.metadataCache.fileToLinktext(c.file, c.file.path, true)}|${c.name}]]`;

/**
 * Rysuje kartę z podanych sekcji. `skipEmpty` — pomija sekcje bez treści (dla domyślnego zestawu);
 * sekcja wpisana wprost w `show` pokazuje się zawsze, z informacją, że jest pusta.
 */
export function renderSheet(container: HTMLElement, opts: SheetOptions, ids: string[], skipEmpty: boolean): void {
	// Trwa edycja tej postaci → karta pokazuje szkic i formularz (pełny układ, także puste sekcje)
	const draft = opts.plugin.drafts.get(opts.file.path);
	const o: SheetOptions = draft ? { ...opts, data: draft, editing: true, layout: "full" } : opts;
	const c = new SheetCtx(o);
	const root = container.createDiv({ cls: "cs-sheet" });
	if (o.inView) root.addClass("cs-in-view");
	if (c.compact) root.addClass("is-compact");
	if (c.editing) root.addClass("is-editing");
	c.linkHandling(root);
	if (c.editing) editBar(root, c);
	else if (looksBlank(c) && !c.compact) blankHint(root, c);
	// Bez sekcji header nie byłoby widać, czyja to karta (np. blok cs z inną postacią) — podpis z imieniem.
	// Panel boczny ma imię we własnym pasku, więc tam podpisu nie ma.
	if (o.showTitle && !o.inView && !ids.includes("header")) c.markdown(characterLink(c), root.createDiv({ cls: "cs-caption cs-inline-md" }));
	for (const id of ids) {
		const def = getSection(id);
		if (!def || (skipEmpty && !c.editing && def.empty?.(c))) continue;
		// W trybie edycji sekcja z edytorem pokazuje formularz (nagłówek rysuje własny moduł)
		const editor = c.editing ? EDITORS[id] : undefined;
		const body = def.bare ? root.createDiv({ cls: `cs-section-${id}` }) : c.module(root, sectionTitle(def, c), id);
		(editor ?? (c.compact ? def.compact ?? def.render : def.render))(body, c);
	}
}

/** Pasek trybu edycji: zapis i anulowanie (do pliku trafia wszystko naraz). */
function editBar(root: HTMLElement, c: SheetCtx) {
	const bar = root.createDiv({ cls: "cs-edit-bar" });
	bar.createSpan({ text: `Editing ${c.name} — changes are saved when you click Save.`, cls: "cs-edit-bar-text" });
	const cancel = bar.createEl("button", { text: "Cancel", cls: "cs-btn" });
	const save = bar.createEl("button", { text: "Save", cls: "cs-btn mod-cta" });
	c.on(cancel, "click", () => c.plugin.cancelEdit(c.file));
	c.on(save, "click", () => c.plugin.saveEdit(c.file));
}

/** Karta „pusta” (świeżo utworzona): bez cech, czarów, ekwipunku i ataków. */
function looksBlank(c: SheetCtx): boolean {
	const d = c.data;
	const stats = Array.isArray(d.stats) ? d.stats : Object.values(d.stats ?? {});
	const allTen = !stats.length || stats.every((s) => s === 10);
	return allTen && !d.spells?.length && !d.inventory?.length && !d.attacks?.length && !d.features?.length;
}

function blankHint(root: HTMLElement, c: SheetCtx) {
	const hint = root.createDiv({ cls: "cs-blank-hint" });
	hint.createSpan({ text: "This sheet is still empty — fill in ability scores, AC, HP, attacks and features without touching YAML." });
	const btn = hint.createEl("button", { text: "Edit character", cls: "cs-btn mod-cta" });
	c.on(btn, "click", () => c.edit());
}

/** Tabela drużyny: wiersz na postać, kolumny z sekcji. */
export function renderParty(container: HTMLElement, rows: SheetOptions[], ids: string[]): void {
	const table = container.createDiv({ cls: "cs-sheet cs-party" }).createEl("table", { cls: "cs-table" });
	const head = table.createEl("tr");
	head.createEl("th", { text: "Character" });
	const defs = ids.map(getSection).filter((d): d is SectionDef => !!d);
	for (const def of defs) head.createEl("th", { text: def.id === "header" ? "Class" : def.id.startsWith("custom.") ? def.id.slice(7) : SECTION_LABELS[def.id] ?? def.label });
	for (const o of rows) {
		const c = new SheetCtx({ ...o, layout: "compact" });
		const tr = table.createEl("tr");
		c.linkHandling(tr);
		const name = tr.createEl("td", { cls: "cs-strong" });
		c.markdown(characterLink(c), name.createSpan({ cls: "cs-inline-md" }));
		for (const def of defs) {
			const td = tr.createEl("td");
			(def.cell ?? def.compact ?? def.render)(td, c);
		}
	}
}
