import { EditorSuggest } from "obsidian";
import type { Editor, EditorPosition, EditorSuggestContext, EditorSuggestTriggerInfo, TFile } from "obsidian";
import type CharacterSheetPlugin from "../main";
import { FUNCTIONS, VARIABLES, templateVars } from "./template";
import type { TemplateVars } from "./template";

interface Item {
	name: string;
	desc: string;
	value?: number;
	fn?: boolean;
}

/**
 * Podpowiedzi po wpisaniu `{{`: zmienne i funkcje szablonów. W notatce postaci
 * pokazuje też wartość dla tej postaci (np. „spell_dc = 13”).
 */
export class TemplateSuggest extends EditorSuggest<Item> {
	constructor(private plugin: CharacterSheetPlugin) {
		super(plugin.app);
	}

	onTrigger(cursor: EditorPosition, editor: Editor, _file: TFile | null): EditorSuggestTriggerInfo | null {
		const line = editor.getLine(cursor.line).slice(0, cursor.ch);
		const open = line.lastIndexOf("{{");
		if (open < 0 || line.indexOf("}}", open) >= 0 || line[open - 1] === "\\") return null;
		const inner = line.slice(open + 2);
		if (inner.includes("@")) return null; // po @ wpisuje się nazwę notatki postaci
		const name = /[a-z_][a-z0-9_.]*$/i.exec(inner)?.[0] ?? "";
		const before = inner.slice(0, inner.length - name.length);
		// Podpowiadaj na początku formuły albo po działaniu, nawiasie, przecinku
		if (before.trim() && !/[+\-*/(,:\s]$/.test(before)) return null;
		return { start: { line: cursor.line, ch: cursor.ch - name.length }, end: cursor, query: name };
	}

	async getSuggestions(ctx: EditorSuggestContext): Promise<Item[]> {
		let vars: TemplateVars | null = null;
		const custom: Item[] = [];
		if (ctx.file) {
			const loaded = await this.plugin.store.load(ctx.file).catch(() => null);
			if (loaded) {
				vars = templateVars(loaded.data, loaded.state);
				for (const f of loaded.data.custom ?? []) custom.push({ name: `custom.${f.id.toLowerCase()}`, desc: `custom field: ${f.name}` });
			}
		}
		const all: Item[] = [
			...VARIABLES.map((v) => ({ ...v, value: vars?.[v.name] })),
			...custom.map((c) => ({ ...c, value: vars?.[c.name] })),
			...FUNCTIONS.map((f) => ({ ...f, fn: true })),
		];
		const q = ctx.query.toLowerCase();
		const starts = all.filter((i) => i.name.startsWith(q));
		const contains = all.filter((i) => !i.name.startsWith(q) && (i.name.includes(q) || i.desc.toLowerCase().includes(q)));
		return [...starts, ...contains].slice(0, 40);
	}

	renderSuggestion(item: Item, el: HTMLElement) {
		el.addClass("cs-suggest");
		el.createDiv({ text: `${item.fn ? `${item.name}(…)` : item.name}${item.value !== undefined ? ` = ${item.value}` : ""}` });
		el.createDiv({ text: item.desc, cls: "cs-label" });
	}

	selectSuggestion(item: Item) {
		const ctx = this.context;
		if (!ctx) return;
		const { editor, start, end } = ctx;
		const line = editor.getLine(start.line);
		const inner = line.slice(line.lastIndexOf("{{", start.ch) + 2, start.ch);
		const insert = item.fn ? `${item.name}(` : item.name;
		// Domknij }} tylko przy samej zmiennej na początku formuły, gdy dalej nie ma już zamknięcia
		const close = !item.fn && !inner.trim() && !line.slice(end.ch).includes("}}") ? "}}" : "";
		editor.replaceRange(insert + close, start, end);
		editor.setCursor({ line: start.line, ch: start.ch + insert.length + close.length });
	}
}
