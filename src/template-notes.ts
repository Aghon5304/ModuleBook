import { MarkdownRenderChild, TFile } from "obsidian";
import type { MarkdownPostProcessorContext } from "obsidian";
import type CharacterSheetPlugin from "../main";
import type { LoadedCharacter } from "./store";
import { FUNCTIONS, TemplateError, VARIABLES, checkFormula, evaluate, formatValue, splitTemplate, templateVars } from "./template";

/**
 * Formuły {{ }} w zwykłych notatkach (tryb czytania i podgląd po najechaniu).
 *
 * Czyja postać:
 *  - `{{passive @Mira}}` — wskazana wprost, w każdej notatce;
 *  - podgląd notatki otwarty z karty (najechanie na link) — postać z tej karty;
 *  - notatka samej postaci (z blokiem character) — ta postać;
 *  - w każdej innej notatce (np. czar homebrew otwarty zwyczajnie) formuła zostaje formułą.
 */

/** Jak długo po najechaniu na link na karcie podgląd liczy formuły dla tej postaci. */
const HOVER_MS = 4000;
/** Gdzie nie szukamy formuł: kod, karta (liczy je sama), już przetworzone miejsca. */
const SKIP = "code, pre, .cs-sheet, .cs-tpl, .cs-tpl-formula, .cs-tpl-error, .math, .frontmatter";

interface Spot {
	el: HTMLElement;
	expr: string;
	signed: boolean;
	at?: string;
}

/** Zamienia formuły w węzłach tekstu na spany do policzenia. `\{{…}}` zostaje dosłowne. */
export function collect(root: HTMLElement): Spot[] {
	const nodes: Text[] = [];
	const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
	for (let n = walker.nextNode(); n; n = walker.nextNode()) {
		const parent = n.parentElement;
		if (n.nodeValue?.includes("{{") && parent && !parent.closest(SKIP)) nodes.push(n as Text);
	}
	const spots: Spot[] = [];
	for (const node of nodes) {
		const parts = splitTemplate(node.nodeValue ?? "");
		const frag = document.createDocumentFragment();
		for (const p of parts) {
			if (typeof p === "string") {
				frag.appendChild(document.createTextNode(p));
				continue;
			}
			const el = createSpan({ text: p.raw, cls: "cs-tpl-pending" });
			frag.appendChild(el);
			spots.push({ el, expr: p.expr, signed: p.signed, at: p.at });
		}
		node.replaceWith(frag);
	}
	return spots;
}

export class TemplateNotes {
	private hover: { target: string; character: string; at: number } | null = null;

	constructor(private plugin: CharacterSheetPlugin) {}

	/** Karta zapamiętuje, z której postaci pochodzi podgląd linku (`target` = ścieżka notatki). */
	noteHover(target: string, character: string) {
		this.hover = { target, character, at: Date.now() };
	}

	/** Kliknięcie otwiera notatkę zwyczajnie — wtedy formuły nie mają liczyć się dla karty. */
	clearHover() {
		this.hover = null;
	}

	hoverCharacter(sourcePath: string): string | null {
		const h = this.hover;
		return h && h.target === sourcePath && Date.now() - h.at < HOVER_MS ? h.character : null;
	}

	/** Post-processor Markdown: szuka {{ }} w wyrenderowanym tekście notatki. */
	process(el: HTMLElement, ctx: MarkdownPostProcessorContext) {
		const spots = collect(el);
		if (!spots.length) return;
		ctx.addChild(new TemplateSpots(el, this.plugin, ctx.sourcePath, spots, this.hoverCharacter(ctx.sourcePath)));
	}
}

/** Liczy formuły jednego fragmentu notatki i przelicza je, gdy zmieni się któraś z postaci. */
class TemplateSpots extends MarkdownRenderChild {
	private watched = new Set<string>();

	constructor(el: HTMLElement, private plugin: CharacterSheetPlugin, private sourcePath: string, private spots: Spot[], private hoverChar: string | null) {
		super(el);
	}

	onload() {
		void this.fill();
		this.registerEvent(
			this.plugin.app.metadataCache.on("changed", (f) => {
				if (this.watched.has(f.path)) void this.fill();
			})
		);
	}

	private fileFor(s: Spot): TFile | null {
		const app = this.plugin.app;
		if (s.at !== undefined) return s.at ? app.metadataCache.getFirstLinkpathDest(s.at, this.sourcePath) : null;
		const f = app.vault.getAbstractFileByPath(this.hoverChar ?? this.sourcePath);
		return f instanceof TFile ? f : null;
	}

	private async fill() {
		const cache = new Map<string, LoadedCharacter | null>();
		const load = async (file: TFile) => {
			if (!cache.has(file.path)) cache.set(file.path, await this.plugin.store.load(file).catch(() => null));
			return cache.get(file.path) ?? null;
		};
		this.watched.clear();
		for (const s of this.spots) {
			const file = this.fileFor(s);
			const ch = file ? await load(file) : null;
			if (file && (s.at !== undefined || ch)) this.watched.add(file.path);
			if (s.at !== undefined && !ch) {
				showError(s, file ? `"${s.at}" has no character block.` : `Character note "${s.at}" not found.`);
				continue;
			}
			if (!ch) {
				showFormula(s);
				continue;
			}
			try {
				const value = evaluate(s.expr, templateVars(ch.data, ch.state));
				s.el.className = "cs-tpl";
				s.el.setText(formatValue(value, s.signed));
				s.el.setAttr("title", `${ch.data.name ?? ch.file.basename}: ${s.expr}`);
			} catch (e) {
				showError(s, e instanceof TemplateError ? e.message : String(e));
			}
		}
	}
}

const formulaText = (s: Spot) => `{{${s.signed ? "+" : ""}${s.expr}${s.at !== undefined ? ` @${s.at}` : ""}}}`;

/** Bez postaci: formuła zostaje formułą (po sprawdzeniu zapisu). */
function showFormula(s: Spot) {
	const err = checkFormula(s.expr);
	if (err) return showError(s, err);
	s.el.className = "cs-tpl-formula";
	s.el.setText(formulaText(s));
	s.el.setAttr("title", "Formula — evaluated on a character sheet, in a preview from a sheet, or with @Character");
}

function showError(s: Spot, message: string) {
	s.el.className = "cs-tpl-error";
	s.el.setText(`{{?${s.expr}${s.at !== undefined ? ` @${s.at}` : ""}}}`);
	s.el.setAttr("title", message);
}

/* ---------------- ściąga (kreator homebrew) ---------------- */

const EXAMPLES: [string, string][] = [
	["DC {{spell_dc}}", "the character's spell save DC"],
	["1d8{{+mod.spell}}", "die + spellcasting modifier, with sign (1d8+3, 1d8-1)"],
	["{{scale(level, 1:1, 5:2, 11:3, 17:4)}}d10", "number of dice growing with level"],
	["{{max(1, mod.cha)}}", "at least 1"],
	["{{5 * prof}} feet", "operators: + − * / (division rounds down)"],
	["{{passive @Mira}}", "a named character — works in any note"],
	["\\{{text}}", "literally {{text}}, not evaluated"],
];

/** Zwijana ściąga formuł {{ }} — w kreatorze homebrew pod opisem. */
export function renderCheatSheet(parent: HTMLElement) {
	const d = parent.createEl("details", { cls: "cs-tpl-help" });
	d.createEl("summary", { text: "{{ }} formulas in the description — cheat sheet" });
	d.createDiv({
		cls: "cs-settings-info",
		text: "A formula is evaluated for the character whose sheet shows this entry (also in a hover preview from the sheet). A compendium note opened on its own shows the formula itself.",
	});
	const table = d.createEl("table", { cls: "cs-table" });
	for (const [code, desc] of EXAMPLES) {
		const tr = table.createEl("tr");
		tr.createEl("td").createEl("code", { text: code });
		tr.createEl("td", { text: desc });
	}
	const vars = VARIABLES.filter((v) => !v.name.startsWith("skill.") && !/^(mod|save)\.(dex|con|int|wis|cha)$/.test(v.name) && !/^(dex|con|int|wis|cha)$/.test(v.name));
	const list = d.createDiv({ cls: "cs-settings-info" });
	list.createEl("strong", { text: "Variables: " });
	list.appendText(
		[
			...vars.map((v) => (v.name === "mod.str" ? "mod.str … mod.cha" : v.name === "save.str" ? "save.str … save.cha" : v.name === "str" ? "str … cha" : v.name)),
			"skill.<key> (e.g. skill.perception)",
			"custom.<id>",
		].join(", ")
	);
	list.createEl("br");
	list.createEl("strong", { text: "Functions: " });
	list.appendText(FUNCTIONS.map((f) => f.desc).join("; "));
}
