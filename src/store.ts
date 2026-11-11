import { App, TFile, parseYaml, stringifyYaml } from "obsidian";
import { patchYaml } from "./yaml-patch";
import { applyLongRest, applyShortRest } from "./rules";
import type { CharacterData, CharacterState, ShortRestInput } from "./types";

/** Pierwszy blok ```character w pliku. Zasada: jedna postać = jedna notatka. */
const BLOCK_RE = /^```character[^\n]*\n([\s\S]*?)^```[ \t]*\r?$/m;
const STATE_KEY = "cs";

export interface LoadedCharacter {
	file: TFile;
	data: CharacterData;
	state: CharacterState;
}

export function parseCharacter(source: string): CharacterData {
	const parsed: unknown = parseYaml(source);
	if (parsed === null || parsed === undefined) return {};
	if (typeof parsed !== "object" || Array.isArray(parsed)) {
		throw new Error("the block must contain key: value fields");
	}
	return parsed as CharacterData;
}

export class CharacterStore {
	constructor(private app: App) {}

	findBlock(text: string): { source: string; start: number; end: number } | null {
		const m = BLOCK_RE.exec(text);
		if (!m) return null;
		const start = m.index + m[0].indexOf("\n") + 1;
		return { source: m[1], start, end: start + m[1].length };
	}

	/** Stan z frontmattera (z pamięci podręcznej metadanych — synchronicznie). */
	getState(file: TFile): CharacterState {
		const fm = this.app.metadataCache.getFileCache(file)?.frontmatter;
		const raw: unknown = fm?.[STATE_KEY];
		return raw && typeof raw === "object" ? { ...(raw as CharacterState) } : {};
	}

	async hasCharacter(file: TFile): Promise<boolean> {
		if (file.extension !== "md") return false;
		return this.findBlock(await this.app.vault.cachedRead(file)) !== null;
	}

	/** Zwraca postać, `null` gdy w pliku nie ma bloku, albo rzuca błąd YAML. */
	async load(file: TFile): Promise<LoadedCharacter | null> {
		const block = this.findBlock(await this.app.vault.cachedRead(file));
		if (!block) return null;
		return { file, data: parseCharacter(block.source), state: this.getState(file) };
	}

	/* ---------- indeks notatek z kartą ---------- */

	/** Ścieżki notatek z blokiem character. Budowany raz (przy pierwszym użyciu), potem aktualizowany ze zdarzeń. */
	private known: Set<string> | null = null;
	private building: Promise<Set<string>> | null = null;

	private async buildIndex(): Promise<Set<string>> {
		const set = new Set<string>();
		for (const file of this.app.vault.getMarkdownFiles()) {
			// Notatka bez żadnego bloku kodu (większość vaulta) nie wymaga czytania pliku
			const cache = this.app.metadataCache.getFileCache(file);
			if (cache && !cache.sections?.some((s) => s.type === "code")) continue;
			if (await this.hasCharacter(file)) set.add(file.path);
		}
		this.known = set;
		this.building = null;
		return set;
	}

	/** Zmieniła się treść notatki (zdarzenie `changed` pamięci metadanych podaje ją od razu). */
	noteChanged(path: string, text: string) {
		if (!this.known) return;
		if (this.findBlock(text)) this.known.add(path);
		else this.known.delete(path);
	}

	noteDeleted(path: string) {
		this.known?.delete(path);
	}

	noteRenamed(oldPath: string, newPath: string) {
		if (this.known?.delete(oldPath)) this.known.add(newPath);
	}

	/** Wszystkie notatki z kartą postaci w vaulcie. */
	async findCharacters(): Promise<TFile[]> {
		const paths = this.known ?? (await (this.building ??= this.buildIndex()));
		const out: TFile[] = [];
		for (const path of paths) {
			const file = this.app.vault.getAbstractFileByPath(path);
			if (file instanceof TFile) out.push(file);
		}
		return out.sort((a, b) => a.basename.localeCompare(b.basename));
	}

	/**
	 * Zmienia stałe dane w bloku (np. biegłości, ekwipunek, edycja karty). Zmieniane są tylko
	 * wartości, które się różnią — komentarze i formatowanie użytkownika zostają (patchYaml).
	 * Gdy blok ma błąd YAML, zapisujemy go na nowo przez stringifyYaml.
	 */
	async updateData(file: TFile, fn: (data: CharacterData) => CharacterData): Promise<void> {
		await this.app.vault.process(file, (text) => {
			const block = this.findBlock(text);
			if (!block) return text;
			const next = fn(parseCharacter(block.source));
			let yaml: string;
			try {
				yaml = patchYaml(block.source, next);
			} catch {
				yaml = stringifyYaml(next);
			}
			return text.slice(0, block.start) + yaml + text.slice(block.end);
		});
	}

	/** Zmienia zmienny stan (HP, sloty, przygotowane czary) we frontmatterze. */
	async updateState(file: TFile, fn: (state: CharacterState) => void): Promise<void> {
		await this.app.fileManager.processFrontMatter(file, (fm: Record<string, unknown>) => {
			const raw = fm[STATE_KEY];
			const state: CharacterState = raw && typeof raw === "object" ? (raw as CharacterState) : {};
			fn(state);
			fm[STATE_KEY] = state;
		});
	}

	/** Krótki odpoczynek — reguły w rules.applyShortRest. Zwraca liczbę wydanych kości wytrzymałości. */
	async shortRest(file: TFile, data: CharacterData, input: ShortRestInput): Promise<number> {
		let spent = 0;
		await this.updateState(file, (s) => void (spent = applyShortRest(s, data, input)));
		return spent;
	}

	/** Długi odpoczynek — reguły w rules.applyLongRest. */
	async longRest(file: TFile, data: CharacterData): Promise<void> {
		await this.updateState(file, (s) => applyLongRest(s, data));
	}
}
