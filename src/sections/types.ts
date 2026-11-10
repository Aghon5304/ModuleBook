import type { SheetCtx } from "./context";

/** Jedna sekcja (moduł) karty. */
export interface SectionDef {
	id: string;
	label: string;
	/** Widok pełny. */
	render(el: HTMLElement, c: SheetCtx): void;
	/** Widok kompaktowy (zwykle jedna linia). Brak = widok pełny. */
	compact?(el: HTMLElement, c: SheetCtx): void;
	/** Komórka w tabeli drużyny. Brak = widok kompaktowy. */
	cell?(el: HTMLElement, c: SheetCtx): void;
	/** Sekcja nie ma czego pokazać (np. postać bez czarów) — pomijamy ją w pełnej karcie. */
	empty?(c: SheetCtx): boolean;
	/** Bez ramki modułu (np. nagłówek). */
	bare?: boolean;
}
