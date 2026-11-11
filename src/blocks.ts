import { Component, MarkdownRenderChild, TFile, debounce, parseYaml } from "obsidian";
import type CharacterSheetPlugin from "../main";
import { keepFocus, renderParty, renderSheet } from "./sections";
import type { SheetOptions } from "./sections";
import type { LoadedCharacter } from "./store";
import type { CharacterData, CharacterState } from "./types";
import { resolveView, toList } from "./view-config";

const PARTY_FALLBACK = ["header", "ac", "hp", "passive", "conditions"];

function showErrors(el: HTMLElement, errors: string[]) {
	if (!errors.length) return;
	const box = el.createDiv({ cls: "cs-error" });
	for (const e of errors) box.createDiv({ text: e });
}

/** Imię różni się od nazwy notatki (wtedy warto je pokazać, bo tytuł notatki go nie zawiera). */
const nameDiffersFromNote = (data: CharacterData, file: TFile) =>
	!!data.name && data.name.trim().toLowerCase() !== file.basename.trim().toLowerCase();

/**
 * Blok danych ```character — trzyma dane postaci i (domyślnie) pokazuje pełną kartę.
 * Pole `sheet` wybiera sekcje: `sheet: { show: [...], hide: [...], layout: compact, title: true }`; `show: []` = nic nie pokazuj.
 */
export class CharacterBlock extends MarkdownRenderChild {
	private inner: Component | null = null;
	private stateJson = "";

	constructor(el: HTMLElement, private plugin: CharacterSheetPlugin, private data: CharacterData, private sourcePath: string) {
		super(el);
	}

	onload() {
		this.render();
		this.registerEvent(
			this.plugin.app.metadataCache.on("changed", (f) => {
				if (f.path === this.sourcePath) this.render();
			})
		);
		this.registerEvent(this.plugin.compendium.on("changed", () => this.render(true)));
	}

	render(force = false) {
		const file = this.plugin.app.vault.getAbstractFileByPath(this.sourcePath);
		if (!(file instanceof TFile)) return;
		const state = this.plugin.store.getState(file);
		const json = JSON.stringify(state);
		if (!force && this.inner && json === this.stateJson) return; // zmiana w innej części notatki
		this.stateJson = json;
		keepFocus(this.containerEl, () => this.draw(file, state));
	}

	private draw(file: TFile, state: CharacterState) {
		if (this.inner) this.removeChild(this.inner);
		this.inner = this.addChild(new Component());
		const el = this.containerEl;
		el.empty();

		const s = this.plugin.settings.sheet;
		const view = resolveView(this.data.sheet, s.defaultSections, s.presets, s.layout);
		showErrors(el, view.errors);
		if (!view.ids.length) {
			el.createDiv({ cls: "cs-data-only", text: `Character data: ${this.data.name ?? file.basename} — the sheet is shown in cs blocks.` });
			return;
		}
		// Blok stoi w notatce postaci, której tytuł to zwykle imię — bez powtarzania go w karcie.
		// Imię pokazuje się, gdy różni się od nazwy notatki; `sheet.title` wymusza (true) albo ukrywa (false).
		const title = this.data.sheet?.title;
		const showTitle = typeof title === "boolean" ? title : nameDiffersFromNote(this.data, file);
		renderSheet(
			el,
			{ plugin: this.plugin, component: this.inner, file, data: this.data, state, inView: false, layout: view.layout, filters: view.filters, showTitle },
			view.ids,
			this.data.sheet?.show === undefined
		);
	}
}

/**
 * Blok widoku ```cs — pokazuje wybrane sekcje postaci:
 *  - bez `character`: postać z bieżącej notatki (do rozkładania sekcji między własnymi nagłówkami),
 *  - `character: "[[Mira]]"`: inna postać (np. w notatce sesji),
 *  - `party: true` / `characters: [...]`: tabela drużyny.
 */
export class CsViewBlock extends MarkdownRenderChild {
	private inner: Component | null = null;
	private token = 0;
	private watched = new Set<string>();
	private cfg: Record<string, unknown> = {};
	private parseError: string | null = null;
	private readonly renderSoon = debounce(() => void this.render(), 150, true);

	constructor(el: HTMLElement, private plugin: CharacterSheetPlugin, source: string, private sourcePath: string) {
		super(el);
		try {
			const parsed: unknown = parseYaml(source);
			if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) this.cfg = parsed as Record<string, unknown>;
			else if (parsed !== null && parsed !== undefined) this.parseError = "A cs block must contain key: value fields.";
		} catch (e) {
			this.parseError = `YAML error in cs block: ${(e as Error).message}`;
		}
	}

	onload() {
		void this.render();
		this.registerEvent(
			this.plugin.app.metadataCache.on("changed", (f, data) => {
				// Nasłuch pliku postaci (a przy drużynie — każdego pliku z kartą), nie tylko notatki z blokiem
				if (this.watched.has(f.path) || (this.cfg.party === true && data.includes("```character"))) this.renderSoon();
			})
		);
		this.registerEvent(this.plugin.compendium.on("changed", () => this.renderSoon()));
	}

	private resolveLink(raw: string): TFile | null {
		const link = raw.trim().replace(/^\[\[|\]\]$/g, "").split("|")[0].split("#")[0].trim();
		return link ? this.plugin.app.metadataCache.getFirstLinkpathDest(link, this.sourcePath) : null;
	}

	private async targets(): Promise<{ files: TFile[]; errors: string[]; multi: boolean }> {
		const errors: string[] = [];
		const c = this.cfg;
		if (c.party === true) {
			const files: TFile[] = [];
			for (const f of await this.plugin.store.findCharacters()) {
				const l = await this.plugin.store.load(f).catch(() => null);
				if (l?.data.party) files.push(f);
			}
			if (!files.length) errors.push("No character has `party: true` in its character block.");
			return { files, errors, multi: true };
		}
		if (c.characters !== undefined) {
			const files: TFile[] = [];
			for (const raw of toList(c.characters)) {
				const f = this.resolveLink(raw);
				if (f) files.push(f);
				else errors.push(`Note "${raw}" not found.`);
			}
			return { files, errors, multi: true };
		}
		if (typeof c.character === "string") {
			const f = this.resolveLink(c.character);
			if (!f) errors.push(`Note "${c.character}" not found.`);
			return { files: f ? [f] : [], errors, multi: false };
		}
		const self = this.plugin.app.vault.getAbstractFileByPath(this.sourcePath);
		return { files: self instanceof TFile ? [self] : [], errors, multi: false };
	}

	private async render() {
		const token = ++this.token;
		const { files, errors, multi } = await this.targets();
		const loaded: LoadedCharacter[] = [];
		for (const f of files) {
			try {
				const l = await this.plugin.store.load(f);
				if (l) loaded.push(l);
				else errors.push(`"${f.basename}" has no character block.`);
			} catch (e) {
				errors.push(`Error in the sheet "${f.basename}": ${(e as Error).message}`);
			}
		}
		if (token !== this.token) return; // w międzyczasie zaczęło się nowsze rysowanie

		this.watched = new Set(files.map((f) => f.path));
		keepFocus(this.containerEl, () => this.draw(loaded, errors, multi));
	}

	private draw(loaded: LoadedCharacter[], errors: string[], multi: boolean) {
		if (this.inner) this.removeChild(this.inner);
		this.inner = this.addChild(new Component());
		const el = this.containerEl;
		el.empty();
		if (this.parseError) return void showErrors(el, [this.parseError]);

		const s = this.plugin.settings.sheet;
		const defaults = multi ? s.presets["party"] ?? PARTY_FALLBACK : s.defaultSections;
		const view = resolveView(this.cfg, defaults, s.presets, s.layout);
		showErrors(el, [...errors, ...view.errors]);
		if (!loaded.length || !view.ids.length) return;

		const opts = (l: LoadedCharacter): SheetOptions => ({
			plugin: this.plugin,
			component: this.inner!,
			file: l.file,
			data: l.data,
			state: l.state,
			inView: false,
			layout: view.layout,
			filters: view.filters,
			// Inna postać → imię widoczne (nagłówek albo podpis); ta sama notatka → bez imienia, chyba że `title: true`
			showTitle: typeof this.cfg.title === "boolean" ? this.cfg.title : l.file.path !== this.sourcePath,
		});
		if (multi) renderParty(el, loaded.map(opts), view.ids);
		else renderSheet(el, opts(loaded[0]), view.ids, this.cfg.show === undefined);
	}
}
