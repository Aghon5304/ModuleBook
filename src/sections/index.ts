import { SECTION_LABELS } from "../view-config";
import { SheetCtx, SheetOptions } from "./context";
import { abilities, ac, combat, conditions, header, hp, passive, saves, skills } from "./core";
import { attacks, coinsSection, inventory } from "./gear";
import { spellcasting, spells } from "./magic";
import { customAll, customOne, features, feats, notes, personality, proficiencies } from "./text";
import type { SectionDef } from "./types";

export { HOVER_SOURCE, SheetCtx } from "./context";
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
export function renderSheet(container: HTMLElement, o: SheetOptions, ids: string[], skipEmpty: boolean): void {
	const c = new SheetCtx(o);
	const root = container.createDiv({ cls: "cs-sheet" });
	if (o.inView) root.addClass("cs-in-view");
	if (c.compact) root.addClass("is-compact");
	c.linkHandling(root);
	// Bez sekcji header nie byłoby widać, czyja to karta (np. blok cs z inną postacią) — podpis z imieniem.
	// Panel boczny ma imię we własnym pasku, więc tam podpisu nie ma.
	if (o.showTitle && !o.inView && !ids.includes("header")) c.markdown(characterLink(c), root.createDiv({ cls: "cs-caption cs-inline-md" }));
	for (const id of ids) {
		const def = getSection(id);
		if (!def || (skipEmpty && def.empty?.(c))) continue;
		const body = def.bare ? root.createDiv({ cls: `cs-section-${id}` }) : c.module(root, sectionTitle(def, c), id);
		(c.compact ? def.compact ?? def.render : def.render)(body, c);
	}
}

/** Tabela drużyny: wiersz na postać, kolumny z sekcji. */
export function renderParty(container: HTMLElement, rows: SheetOptions[], ids: string[]): void {
	const table = container.createDiv({ cls: "cs-sheet cs-party" }).createEl("table", { cls: "cs-table" });
	const head = table.createEl("tr");
	head.createEl("th", { text: "Postać" });
	const defs = ids.map(getSection).filter((d): d is SectionDef => !!d);
	for (const def of defs) head.createEl("th", { text: def.id === "header" ? "Klasa" : def.id.startsWith("custom.") ? def.id.slice(7) : SECTION_LABELS[def.id] ?? def.label });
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
