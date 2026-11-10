import { Document, isMap, isScalar, isSeq, parseDocument } from "yaml";
import type { Node as YamlNode } from "yaml";

/*
 * Zapis bloku ```character bez psucia go: zamiast przepisywać cały YAML, zmieniamy tylko te wartości,
 * które się różnią. Komentarze `#`, kolejność pól, zapis w nawiasach (`stats: { str: 10 }`)
 * i cudzysłowy w nietkniętych miejscach zostają takie, jak napisał użytkownik.
 * Ten moduł NIE importuje „obsidian”.
 */

type Plain = Record<string, unknown>;

const isPlainObj = (v: unknown): v is Plain => !!v && typeof v === "object" && !Array.isArray(v);
const isScalarValue = (v: unknown) => v === null || ["string", "number", "boolean"].includes(typeof v);
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** Styl nawiasów jak w oryginale: `{ str: 10 }` (ze spacjami) albo `[insight]` (bez). */
const optsFor = (text: string) => ({ lineWidth: 0, flowCollectionPadding: /[[{] /.test(text) || !/[[{]/.test(text) });

/** Zwraca `source` z naniesionymi zmianami tak, by YAML odpowiadał `next`. */
export function patchYaml(source: string, next: unknown): string {
	const chunks = splitTopLevel(source);
	if (!chunks || !isPlainObj(next)) return patchDocument(source, next);
	// Pole najwyższego poziomu bez zmian zostaje co do znaku; zmienione poprawiamy osobno
	const out: string[] = [chunks.prefix];
	const seen = new Set<string>();
	for (const c of chunks.items) {
		seen.add(c.key);
		if (!(c.key in next) || next[c.key] === undefined) continue; // pole usunięte
		out.push(same(c.value, next[c.key]) ? c.text : ensureNewline(patchDocument(c.text, { [c.key]: next[c.key] })));
	}
	const added = Object.fromEntries(Object.entries(next).filter(([k, v]) => !seen.has(k) && v !== undefined));
	if (Object.keys(added).length) {
		const doc = new Document(added);
		if (out.length && !out[out.length - 1].endsWith("\n")) out.push("\n");
		out.push(doc.toString(optsFor(source)));
	}
	return out.join("");
}

const ensureNewline = (s: string) => (s.endsWith("\n") ? s : `${s}\n`);

interface Chunk {
	key: string;
	value: unknown;
	text: string; // komentarze nad polem + pole z wartością (do następnego pola)
}

/**
 * Dzieli blok na pola najwyższego poziomu (klucz od początku linii). Komentarze i puste linie
 * nad polem należą do niego. Zwraca null, gdy podział jest niepewny (np. błąd YAML) — wtedy
 * poprawiamy cały dokument naraz.
 */
function splitTopLevel(source: string): { prefix: string; items: Chunk[] } | null {
	const whole = parseDocument(source);
	if (whole.errors.length) throw new Error(whole.errors[0].message);
	const data: unknown = whole.toJS() ?? {};
	if (!isPlainObj(data)) return null;
	const lines = source.split(/(?<=\n)/);
	const starts: { line: number; key: string }[] = [];
	for (const [i, l] of lines.entries()) {
		const m = l.match(/^([^\s#\-?:][^:]*?|"[^"]+"|'[^']+'):(\s|$)/);
		if (m) starts.push({ line: i, key: m[1].replace(/^["']|["']$/g, "") });
	}
	if (starts.length !== Object.keys(data).length || starts.some((s) => !(s.key in data))) return null;
	// Komentarze/puste linie tuż nad polem przypisujemy temu polu
	const begin = starts.map((s) => {
		let b = s.line;
		while (b > 0 && /^\s*(#.*)?\r?\n?$/.test(lines[b - 1]) && !starts.some((x) => x.line === b - 1)) b--;
		return b;
	});
	const items = starts.map((s, i) => ({
		key: s.key,
		value: data[s.key],
		text: lines.slice(begin[i], i + 1 < starts.length ? begin[i + 1] : lines.length).join(""),
	}));
	return { prefix: lines.slice(0, begin[0] ?? lines.length).join(""), items };
}

/** Poprawia cały dokument w miejscu (komentarze w środku zostają). */
function patchDocument(source: string, next: unknown): string {
	const doc = parseDocument(source);
	if (doc.errors.length) throw new Error(doc.errors[0].message);
	const prev: unknown = doc.toJS() ?? {};
	if (!isMap(doc.contents) || !isPlainObj(prev) || !isPlainObj(next)) {
		return new Document(next).toString(optsFor(source));
	}
	patchMap(doc, doc.contents, prev, next);
	return doc.toString(optsFor(source));
}

/** Czy węzeł da się zmienić w miejscu (ten sam rodzaj: mapa/lista/skalar)? */
function patchable(node: unknown, prev: unknown, next: unknown): boolean {
	if (isMap(node)) return isPlainObj(prev) && isPlainObj(next);
	if (isSeq(node)) return Array.isArray(prev) && Array.isArray(next);
	if (isScalar(node)) return isScalarValue(prev) && isScalarValue(next);
	return false;
}

function patchValue(doc: Document, node: unknown, prev: unknown, next: unknown) {
	if (isMap(node)) patchMap(doc, node, prev as Plain, next as Plain);
	else if (isSeq(node)) {
		patchSeq(doc, node, prev as unknown[], next as unknown[]);
		// Lista w nawiasach z obiektami (np. `attacks: []` + nowy atak) byłaby nieczytelna — zwykła lista z „-”
		if (node.flow && (next as unknown[]).some((x) => x !== null && typeof x === "object")) node.flow = false;
	} else if (isScalar(node)) node.value = next;
}

function patchMap(doc: Document, node: import("yaml").YAMLMap, prev: Plain, next: Plain) {
	for (const key of Object.keys(prev)) if (!(key in next) || next[key] === undefined) node.delete(key);
	for (const [key, value] of Object.entries(next)) {
		if (value === undefined) continue;
		if (!(key in prev)) {
			node.set(key, doc.createNode(value));
			continue;
		}
		if (same(prev[key], value)) continue;
		const child = node.get(key, true);
		if (patchable(child, prev[key], value)) patchValue(doc, child, prev[key], value);
		else node.set(key, doc.createNode(value));
	}
}

function patchSeq(doc: Document, node: import("yaml").YAMLSeq, prev: unknown[], next: unknown[]) {
	// Jedno usunięcie albo jedno wstawienie w środku — przesuwamy tylko ten element,
	// żeby komentarze przy pozostałych zostały przy swoich pozycjach
	if (next.length === prev.length - 1) {
		const i = prev.findIndex((_, k) => same([...prev.slice(0, k), ...prev.slice(k + 1)], next));
		if (i !== -1) return void node.items.splice(i, 1);
	}
	if (next.length === prev.length + 1) {
		const i = next.findIndex((_, k) => same([...next.slice(0, k), ...next.slice(k + 1)], prev));
		if (i !== -1) return void node.items.splice(i, 0, doc.createNode(next[i]) as YamlNode);
	}
	const common = Math.min(prev.length, next.length);
	for (let i = 0; i < common; i++) {
		if (same(prev[i], next[i])) continue;
		const child = node.get(i, true);
		if (patchable(child, prev[i], next[i])) patchValue(doc, child, prev[i], next[i]);
		else node.set(i, doc.createNode(next[i]));
	}
	if (next.length > prev.length) for (const item of next.slice(prev.length)) node.add(doc.createNode(item));
	else node.items.splice(next.length);
}
