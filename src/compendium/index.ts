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

	count(kind: MaterialType) {
		return this.files.filter((h) => h.kind === kind).length;
	}

	/** Link do notatki, najkrótszy jednoznaczny z perspektywy `sourcePath`. */
	linkText(hit: CompendiumHit, sourcePath: string) {
		return this.app.metadataCache.fileToLinktext(hit.file, sourcePath, true);
	}
}
