import { Editor, EditorPosition, EditorSuggest, EditorSuggestContext, EditorSuggestTriggerInfo, TFile } from "obsidian";
import type CharacterSheetPlugin from "../../main";
import type { MaterialType } from "./common";
import { findCompletion, yamlName } from "./completion";
import type { CompendiumHit } from "./index";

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
		const q = context.query.trim().toLowerCase();
		const names = (h: CompendiumHit) =>
			[h.fm.name, ...(Array.isArray(h.fm.aliases) ? h.fm.aliases : []), h.file.basename].filter((x): x is string => typeof x === "string").map((x) => x.toLowerCase());
		const scored: { h: CompendiumHit; score: number }[] = [];
		for (const h of this.plugin.compendium.list(this.kind)) {
			const n = names(h);
			const score = n.some((x) => x.startsWith(q)) ? 0 : n.some((x) => x.split(/\s+/).some((w) => w.startsWith(q))) ? 1 : n.some((x) => x.includes(q)) ? 2 : -1;
			if (score >= 0) scored.push({ h, score });
		}
		return scored.sort((a, b) => a.score - b.score || a.h.file.basename.localeCompare(b.h.file.basename)).map((x) => x.h);
	}

	renderSuggestion(hit: CompendiumHit, el: HTMLElement) {
		const fm = hit.fm;
		el.addClass("cs-suggest");
		el.createDiv({ text: typeof fm.name === "string" ? fm.name : hit.file.basename, cls: "cs-strong" });
		const meta =
			hit.kind === "spell"
				? [typeof fm.level === "number" ? (fm.level === 0 ? "sztuczka" : `poziom ${fm.level}`) : undefined, fm.school, fm.concentration ? "K" : undefined]
				: [fm.category, fm.rarity, fm.attunement ? "dostrojenie" : undefined];
		const src = [fm.homebrew === true ? "homebrew" : undefined, fm.source_name ?? fm.source];
		el.createDiv({ text: [...meta, ...src].filter((x) => typeof x === "string" && x).join(" · "), cls: "cs-label" });
	}

	selectSuggestion(hit: CompendiumHit, _evt: MouseEvent | KeyboardEvent) {
		const ctx = this.context;
		if (!ctx) return;
		const name = typeof hit.fm.name === "string" ? hit.fm.name : hit.file.basename;
		// Ta sama nazwa w kilku źródłach → link do konkretnej notatki, żeby karta trafiła we właściwą
		const ambiguous = this.plugin.compendium.list(this.kind).filter((h) => h.fm.name === name).length > 1;
		const text = ambiguous ? `"[[${this.plugin.compendium.linkText(hit, ctx.file?.path ?? "")}|${name}]]"` : yamlName(name);
		// Jeśli wpisano już cudzysłów otwierający, nie dublujemy go
		const line = ctx.editor.getLine(ctx.start.line);
		const quoted = /["']$/.test(line.slice(0, ctx.start.ch)) && text.startsWith('"');
		ctx.editor.replaceRange(quoted ? text.slice(1, -1) : text, ctx.start, ctx.end);
		ctx.editor.setCursor({ line: ctx.start.line, ch: ctx.start.ch + (quoted ? text.length - 2 : text.length) });
	}
}
