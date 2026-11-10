/*
 * Kiedy podpowiadać nazwy z kompendium w bloku ```character — logika bez Obsidiana (testowalna).
 */
import type { MaterialType } from "./common";

/** Klucz bloku → rodzaj wpisów do podpowiadania. */
const KEY_KINDS: Record<string, MaterialType> = { spells: "spell", inventory: "item", attacks: "item" };

export interface Completion {
	kind: MaterialType;
	query: string;
	startCh: number; // gdzie zaczyna się wpisywana nazwa w bieżącej linii
}

/**
 * `lines` — linie notatki, `line`/`ch` — pozycja kursora.
 * Obsługiwane zapisy (wewnątrz bloku character, pod kluczem spells/inventory/attacks):
 *   - Fireb|            - name: Fireb|           spells: [Bless, Fireb|]
 *     name: Fireb|      (pod pozycją listy)
 */
export function findCompletion(lines: string[], line: number, ch: number): Completion | null {
	const current = lines[line] ?? "";
	if (/^\s*(```|~~~)/.test(current)) return null;

	// Czy jesteśmy w bloku ```character? Szukamy otwierającego płotka w górę.
	let inside = false;
	let key: string | null = null;
	for (let i = line - 1; i >= 0 && i >= line - 500; i--) {
		const l = lines[i];
		if (/^\s*(```|~~~)/.test(l)) {
			inside = /^\s*(```|~~~)\s*character\b/.test(l);
			break;
		}
		const top = l.match(/^([A-Za-z_]+):/);
		if (!key && top) key = top[1];
	}
	if (!inside) return null;

	const before = current.slice(0, ch);

	// Lista w nawiasach w tej samej linii: spells: [Bless, Fireb|
	const inline = before.match(/^([A-Za-z_]+):\s*\[([^\]]*)$/);
	if (inline) {
		const kind = KEY_KINDS[inline[1]];
		if (!kind) return null;
		const token = inline[2].split(",").pop() ?? "";
		return make(kind, token, ch);
	}

	// Klucz w bieżącej linii (np. "inventory:") to nie miejsce na nazwę
	if (/^[A-Za-z_]+:/.test(current)) return null;
	const kind = key ? KEY_KINDS[key] : undefined;
	if (!kind) return null;

	const item = before.match(/^\s*-\s+(?:name:\s*)?(.*)$/) ?? before.match(/^\s+name:\s*(.*)$/);
	if (!item) return null;
	// "- name: X, level: 1" albo inne pola w tej samej linii — nie podpowiadamy
	if (/^\s*-\s+[A-Za-z_]+:/.test(before) && !/^\s*-\s+name:/.test(before)) return null;
	return make(kind, item[1], ch);
}

function make(kind: MaterialType, raw: string, ch: number): Completion | null {
	// Pomijamy cudzysłów i [[ na początku nazwy
	const lead = raw.match(/^\s*["']?(?:\[\[)?/)?.[0] ?? "";
	const query = raw.slice(lead.length);
	if (!query.length || query.length > 60 || /[\]:{}]/.test(query)) return null;
	return { kind, query, startCh: ch - query.length };
}

/** Nazwa do wstawienia w YAML — w cudzysłowie, jeśli zawiera znaki specjalne. */
export function yamlName(name: string): string {
	return /[:#,[\]{}&*!|>'"%@`]|^[-?\s]|\s$/.test(name) ? `"${name.replace(/"/g, '\\"')}"` : name;
}
