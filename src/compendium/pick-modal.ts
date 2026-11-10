import { SuggestModal } from "obsidian";
import type CharacterSheetPlugin from "../../main";
import type { MaterialType } from "./common";
import { renderHit } from "./editor-suggest";
import type { CompendiumHit } from "./index";

type Choice = { hit: CompendiumHit } | { custom: string };

/**
 * Wybór czaru albo przedmiotu z kompendium (przycisk „Dodaj” na karcie postaci).
 * Wpisana nazwa spoza kompendium też da się dodać — np. przedmiot fabularny.
 * `onPick` dostaje tekst do zapisania w bloku: nazwę albo link do konkretnej notatki.
 */
export class CompendiumPickModal extends SuggestModal<Choice> {
	constructor(
		private plugin: CharacterSheetPlugin,
		private kind: MaterialType,
		private sourcePath: string,
		private onPick: (ref: string, name: string) => void
	) {
		super(plugin.app);
		this.limit = 50;
		this.setPlaceholder(kind === "spell" ? "Search spells…" : "Search items…");
		this.setInstructions([
			{ command: "↑↓", purpose: "navigate" },
			{ command: "↵", purpose: "add" },
			{ command: "esc", purpose: "close" },
		]);
		this.emptyStateText = plugin.compendium.count(kind)
			? "Nothing matches."
			: "The compendium is empty — import content (Settings → Import content) or type your own name.";
	}

	getSuggestions(query: string): Choice[] {
		const hits: Choice[] = this.plugin.compendium.search(this.kind, query).map((hit) => ({ hit }));
		const q = query.trim();
		// Własna nazwa — gdy nie ma dokładnego trafienia w kompendium
		const exact = hits.some((c) => "hit" in c && String(c.hit.fm.name ?? "").toLowerCase() === q.toLowerCase());
		if (q && !exact) hits.push({ custom: q });
		return hits;
	}

	renderSuggestion(choice: Choice, el: HTMLElement) {
		if ("hit" in choice) return renderHit(choice.hit, el);
		el.addClass("cs-suggest");
		el.createDiv({ text: `Add "${choice.custom}"`, cls: "cs-strong" });
		el.createDiv({ text: "without a compendium note", cls: "cs-label" });
	}

	onChooseSuggestion(choice: Choice) {
		if ("custom" in choice) return this.onPick(choice.custom, choice.custom);
		const { ref, name } = this.plugin.compendium.entryRef(choice.hit, this.sourcePath);
		this.onPick(ref, name);
	}
}
