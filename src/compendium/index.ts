import { App, Events, TFile, debounce } from "obsidian";
import type { MaterialType } from "./common";

export interface CompendiumHit {
	file: TFile;
	kind: MaterialType;
	fm: Record<string, unknown>;
}

/**
 * Indeks notatek kompendium (frontmatter `compendium: spell|item|monster`) w wybranym folderze.
 * Klucze: nazwa, aliasy i nazwa pliku — małymi literami.
 */
export class CompendiumIndex extends Events {
	private byKey = new Map<string, CompendiumHit[]>();
	private files: CompendiumHit[] = [];
	readonly rebuildSoon = debounce(() => this.rebuild(), 500, true);

	constructor(private app: App, private getFolder: () => string) {
		super();
	}

	private inFolder(file: TFile) {
		const folder = this.getFolder().replace(/\/+$/, "");
		return file.extension === "md" && (folder === "" || file.path.startsWith(`${folder}/`));
	}

	isCompendiumFile(file: TFile) {
		return this.inFolder(file);
	}

	rebuild() {
		this.byKey.clear();
		this.files = [];
		for (const file of this.app.vault.getMarkdownFiles()) {
			if (!this.inFolder(file)) continue;
			const fm = this.app.metadataCache.getFileCache(file)?.frontmatter as Record<string, unknown> | undefined;
			const kind = fm?.compendium;
			if (kind !== "spell" && kind !== "item" && kind !== "monster") continue;
			const hit: CompendiumHit = { file, kind, fm: fm! };
			this.files.push(hit);
			const keys = new Set<string>([file.basename.toLowerCase()]);
			if (typeof fm!.name === "string") keys.add(fm!.name.toLowerCase());
			for (const a of Array.isArray(fm!.aliases) ? fm!.aliases : []) if (typeof a === "string") keys.add(a.toLowerCase());
			for (const k of keys) this.byKey.set(k, [...(this.byKey.get(k) ?? []), hit]);
		}
		this.trigger("changed");
	}

	find(name: string, kind?: MaterialType): CompendiumHit | undefined {
		const hits = this.byKey.get(name.trim().toLowerCase()) ?? [];
		return kind ? hits.find((h) => h.kind === kind) : hits[0];
	}

	list(kind: MaterialType): CompendiumHit[] {
		return this.files.filter((h) => h.kind === kind).sort((a, b) => a.file.basename.localeCompare(b.file.basename));
	}

	/** Wyszukiwanie po nazwie, aliasach i nazwie pliku: najpierw początek nazwy, potem początek słowa, potem fragment. */
	search(kind: MaterialType, query: string): CompendiumHit[] {
		const q = query.trim().toLowerCase();
		const names = (h: CompendiumHit) =>
			[h.fm.name, ...(Array.isArray(h.fm.aliases) ? h.fm.aliases : []), h.file.basename].filter((x): x is string => typeof x === "string").map((x) => x.toLowerCase());
		const scored: { h: CompendiumHit; score: number }[] = [];
		for (const h of this.list(kind)) {
			const n = names(h);
			const score = !q || n.some((x) => x.startsWith(q)) ? 0 : n.some((x) => x.split(/\s+/).some((w) => w.startsWith(q))) ? 1 : n.some((x) => x.includes(q)) ? 2 : -1;
			if (score >= 0) scored.push({ h, score });
		}
		return scored.sort((a, b) => a.score - b.score || a.h.file.basename.localeCompare(b.h.file.basename)).map((x) => x.h);
	}

	/**
	 * Tekst do wpisania w bloku postaci: sama nazwa, a gdy ta sama nazwa jest w kilku źródłach —
	 * link do konkretnej notatki, żeby karta trafiła we właściwą.
	 */
	entryRef(hit: CompendiumHit, sourcePath: string): { name: string; ref: string; ambiguous: boolean } {
		const name = typeof hit.fm.name === "string" ? hit.fm.name : hit.file.basename;
		const ambiguous = this.list(hit.kind).filter((h) => h.fm.name === name).length > 1;
		return { name, ambiguous, ref: ambiguous ? `[[${this.linkText(hit, sourcePath)}|${name}]]` : name };
	}

	count(kind: MaterialType) {
		return this.files.filter((h) => h.kind === kind).length;
	}

	/** Link do notatki, najkrótszy jednoznaczny z perspektywy `sourcePath`. */
	linkText(hit: CompendiumHit, sourcePath: string) {
		return this.app.metadataCache.fileToLinktext(hit.file, sourcePath, true);
	}
}
