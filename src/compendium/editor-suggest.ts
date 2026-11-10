import { Editor, EditorPosition, EditorSuggest, EditorSuggestContext, EditorSuggestTriggerInfo, TFile } from "obsidian";
import type CharacterSheetPlugin from "../../main";
import type { MaterialType } from "./common";
import { findCompletion, yamlName } from "./completion";
import type { CompendiumHit } from "./index";

/** Wiersz podpowiedzi: nazwa + poziom/szkoła albo kategoria/rzadkość + źródło. */
export function renderHit(hit: CompendiumHit, el: HTMLElement) {
	const fm = hit.fm;
	el.addClass("cs-suggest");
	el.createDiv({ text: typeof fm.name === "string" ? fm.name : hit.file.basename, cls: "cs-strong" });
	const meta =
		hit.kind === "spell"
			? [typeof fm.level === "number" ? (fm.level === 0 ? "cantrip" : `level ${fm.level}`) : undefined, fm.school, fm.concentration ? "C" : undefined]
			: [fm.category, fm.rarity, fm.attunement ? "attunement" : undefined];
	const src = [fm.homebrew === true ? "homebrew" : undefined, fm.source_name ?? fm.source];
	el.createDiv({ text: [...meta, ...src].filter((x) => typeof x === "string" && x).join(" · "), cls: "cs-label" });
}

/**
 * Podpowiedzi nazw czarów i przedmiotów z kompendium (także homebrew) podczas pisania bloku
 * ```character — wpisana nazwa zawsze trafi w notatkę, więc karta postaci ją zlinkuje.
 */
export class CompendiumEditorSuggest extends EditorSuggest<CompendiumHit> {
	private kind: MaterialType = "spell";

	constructor(private plugin: CharacterSheetPlugin) {
		super(plugin.app);
		this.limit = 30;
	}

	onTrigger(cursor: EditorPosition, editor: Editor, _file: TFile | null): EditorSuggestTriggerInfo | null {
		if (!this.plugin.settings.compendium.autoLink) return null;
		// Tylko okolica kursora — bez kopiowania całej notatki przy każdym naciśnięciu klawisza
		const from = Math.max(0, cursor.line - 500);
		const lines: string[] = [];
		for (let i = from; i <= cursor.line; i++) lines.push(editor.getLine(i));
		const c = findCompletion(lines, cursor.line - from, cursor.ch);
		if (!c || !this.plugin.compendium.count(c.kind)) return null;
		this.kind = c.kind;
		return { start: { line: cursor.line, ch: c.startCh }, end: cursor, query: c.query };
	}

	getSuggestions(context: EditorSuggestContext): CompendiumHit[] {
		return this.plugin.compendium.search(this.kind, context.query);
	}

	renderSuggestion(hit: CompendiumHit, el: HTMLElement) {
		renderHit(hit, el);
	}

	selectSuggestion(hit: CompendiumHit, _evt: MouseEvent | KeyboardEvent) {
		const ctx = this.context;
		if (!ctx) return;
		// Ta sama nazwa w kilku źródłach → link do konkretnej notatki, żeby karta trafiła we właściwą
		const { name, ref, ambiguous } = this.plugin.compendium.entryRef(hit, ctx.file?.path ?? "");
		const text = ambiguous ? `"${ref}"` : yamlName(name);
		// Jeśli wpisano już cudzysłów otwierający, nie dublujemy go
		const line = ctx.editor.getLine(ctx.start.line);
		const quoted = /["']$/.test(line.slice(0, ctx.start.ch)) && text.startsWith('"');
		ctx.editor.replaceRange(quoted ? text.slice(1, -1) : text, ctx.start, ctx.end);
		ctx.editor.setCursor({ line: ctx.start.line, ch: ctx.start.ch + (quoted ? text.length - 2 : text.length) });
	}
}
