import { App, TFile, TFolder, normalizePath, stringifyYaml } from "obsidian";
import { CompendiumEntry, GEN_END, GEN_START, MATERIAL_FOLDERS, MY_NOTES, attachImages, findGenerated, imageExt, isLegacyTag } from "./common";
import type { ImageData } from "./providers";

const MAX_IMAGE_BYTES = 15 * 1024 * 1024;
const MAX_IMAGES_PER_ENTRY = 4;


export type OverwriteMode = "skip" | "update";

export interface WriteSummary {
	created: number;
	updated: number;
	skipped: number;
	failed: string[];
	paths: string[]; // ścieżki zapisanych (utworzonych lub zaktualizowanych) notatek
	images: number; // zapisane obrazy (nowe)
	imagesMissing: number; // obrazy, których nie udało się pobrać (np. źródło ich nie ma)
}

const FORBIDDEN = /[\\/:*?"<>|#^[\]]/g;
export const safeName = (name: string) => name.replace(FORBIDDEN, "").replace(/\s+/g, " ").trim() || "Untitled";

/** Zapisuje wpisy jako notatki: <folder>/<Spells|Items|Monsters>/<Nazwa>.md */
export class CompendiumWriter {
	/**
	 * `fetchImage` — pobieranie obrazów do vaulta; bez niego, przy `linkImages`, notatki osadzają obrazy
	 * prosto z adresu URL (tryb „tylko linki”: nic nie jest pobierane, obraz wyświetla się z internetu).
	 */
	constructor(
		private app: App,
		private folder: string,
		private mode: OverwriteMode,
		private fetchImage?: (url: string) => Promise<ImageData>,
		private linkImages = false
	) {}

	/** Ścieżka notatki wpisu: <Nazwa>.md, a przy kolizji z innym źródłem <Nazwa> (<źródło>).md */
	private resolvePath(e: CompendiumEntry, usedPaths: Set<string>): string {
		const dir = normalizePath(`${this.folder}/${MATERIAL_FOLDERS[e.kind]}`);
		const base = safeName(e.name);
		let path = normalizePath(`${dir}/${base}.md`);
		const existing = this.app.vault.getAbstractFileByPath(path);
		const existingSource = existing instanceof TFile ? this.app.metadataCache.getFileCache(existing)?.frontmatter?.source : undefined;
		const clash = usedPaths.has(path) || (existing instanceof TFile && existingSource !== e.source);
		if (clash) path = normalizePath(`${dir}/${base} (${safeName(e.source)}).md`);
		usedPaths.add(path);
		return path;
	}

	/** Podgląd bez zapisu: ile notatek powstanie, ile zostanie zaktualizowanych lub pominiętych. */
	preview(entries: CompendiumEntry[]): { create: number; update: number; skip: number } {
		const used = new Set<string>();
		const out = { create: 0, update: 0, skip: 0 };
		for (const e of entries) {
			const exists = !!this.app.vault.getAbstractFileByPath(this.resolvePath(e, used));
			if (!exists) out.create++;
			else if (this.mode === "skip") out.skip++;
			else out.update++;
		}
		return out;
	}

	private async ensureFolder(path: string) {
		const parts = normalizePath(path).split("/");
		let cur = "";
		for (const p of parts) {
			cur = cur ? `${cur}/${p}` : p;
			const existing = this.app.vault.getAbstractFileByPath(cur);
			if (!existing) await this.app.vault.createFolder(cur);
			else if (!(existing instanceof TFolder)) throw new Error(`${cur} exists and is not a folder`);
		}
	}

	private noteText(e: CompendiumEntry): string {
		return `---\n${stringifyYaml(e.fm)}---\n${GEN_START}\n${e.body}\n${GEN_END}\n\n${MY_NOTES}\n\n`;
	}

	async write(entries: CompendiumEntry[], onProgress: (done: number, total: number) => void, isCancelled: () => boolean): Promise<WriteSummary> {
		const summary: WriteSummary = { created: 0, updated: 0, skipped: 0, failed: [], paths: [], images: 0, imagesMissing: 0 };
		// Ta sama nazwa z innego źródła (albo własna notatka użytkownika) → dopisek „(źródło)”
		const usedPaths = new Set<string>();

		for (const kind of new Set(entries.map((e) => e.kind))) await this.ensureFolder(`${this.folder}/${MATERIAL_FOLDERS[kind]}`);

		for (let i = 0; i < entries.length; i++) {
			if (isCancelled()) break;
			const e = entries[i];
			try {
				const path = this.resolvePath(e, usedPaths);
				const file = this.app.vault.getAbstractFileByPath(path);
				if (file && this.mode === "skip") {
					summary.skipped++;
				} else {
					// Obrazy pobieramy tylko dla notatek, które naprawdę zapisujemy
					const noteName = path.split("/").pop()!.replace(/\.md$/, "");
					const images = await this.saveImages(e, noteName, summary);
					const full = attachImages(e, images);
					if (!file) {
						await this.app.vault.create(path, this.noteText(full));
						summary.created++;
						summary.paths.push(path);
					} else if (file instanceof TFile) {
						if (await this.update(file, full)) {
							summary.updated++;
							summary.paths.push(path);
						} else summary.skipped++;
					}
				}
			} catch (err) {
				summary.failed.push(`${e.name}: ${(err as Error).message}`);
			}
			if (i % 25 === 0) {
				onProgress(i + 1, entries.length);
				await new Promise((r) => setTimeout(r, 0)); // oddaj sterowanie interfejsowi
			}
		}
		onProgress(entries.length, entries.length);
		return summary;
	}

	/** Zapisuje obrazy wpisu w <folder>/Images/<Rodzaj>/ i zwraca ich ścieżki w vaulcie. */
	private async saveImages(e: CompendiumEntry, noteName: string, summary: WriteSummary): Promise<string[]> {
		const out: string[] = [];
		const dir = normalizePath(`${this.folder}/Images/${MATERIAL_FOLDERS[e.kind]}`);
		for (const [i, src] of e.images.slice(0, MAX_IMAGES_PER_ENTRY).entries()) {
			const base = `${dir}/${noteName}${i ? `-${i + 1}` : ""}`;
			// Obraz już w vaulcie (np. adres obrazów 5etools to folder w vaulcie) — tylko linkujemy
			if (!/^https?:\/\//i.test(src)) {
				const local = this.app.vault.getAbstractFileByPath(normalizePath(src));
				if (local instanceof TFile) out.push(local.path);
				else summary.imagesMissing++;
				continue;
			}
			// Tryb „tylko linki”: osadzamy adres URL, nic nie pobieramy
			if (this.linkImages) {
				out.push(src);
				continue;
			}
			// Ten sam obraz pobrany wcześniej — użyj ponownie
			const guess = imageExt(src);
			const existing = guess ? this.app.vault.getAbstractFileByPath(`${base}.${guess}`) : null;
			if (existing instanceof TFile) {
				out.push(existing.path);
				continue;
			}
			if (!this.fetchImage) continue;
			try {
				const img = await this.fetchImage(src);
				const ext = imageExt(src, img.contentType);
				if (!ext || !img.data.byteLength || img.data.byteLength > MAX_IMAGE_BYTES) {
					summary.imagesMissing++;
					continue;
				}
				await this.ensureFolder(dir);
				const target = `${base}.${ext}`;
				const prev = this.app.vault.getAbstractFileByPath(target);
				if (prev instanceof TFile) await this.app.vault.modifyBinary(prev, img.data);
				else await this.app.vault.createBinary(target, img.data);
				out.push(target);
				summary.images++;
			} catch {
				summary.imagesMissing++; // brak obrazu u źródła (np. 404) nie jest błędem importu
			}
		}
		return out;
	}

	/** Podmienia tylko część między znacznikami i pola z importu we frontmatterze. */
	private async update(file: TFile, e: CompendiumEntry): Promise<boolean> {
		let replaced = false;
		await this.app.vault.process(file, (text) => {
			const g = findGenerated(text);
			if (!g) return text; // użytkownik usunął znaczniki — nie ruszamy
			replaced = true;
			// Znaczniki zapisujemy na nowo (dawne, polskie zamieniają się na obecne)
			return text.slice(0, g.start) + `${GEN_START}\n${e.body}\n${GEN_END}` + text.slice(g.end);
		});
		if (!replaced) return false;
		await this.app.fileManager.processFrontMatter(file, (fm: Record<string, unknown>) => {
			for (const [k, v] of Object.entries(e.fm)) {
				if (k === "aliases" || k === "tags") {
					// Dawne tagi „kompendium/…” zastępują nowe „compendium/…”; tagi użytkownika zostają
					const own = (Array.isArray(fm[k]) ? (fm[k] as unknown[]) : []).filter((t) => !(k === "tags" && isLegacyTag(t)));
					const merged = new Set([...own, ...(v as unknown[])]);
					fm[k] = [...merged];
				} else fm[k] = v;
			}
		});
		return true;
	}
}
