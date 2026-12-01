import { Editor, Notice, TFile, TFolder } from "obsidian";
import type { EditorPosition } from "obsidian";
import type CharacterSheetPlugin from "../main";
import { CharacterSuggestModal, NewCharacterModal, PresetSuggestModal } from "./modals";
import { blankCharacterYaml } from "./new-character";
import { LEGACY_PRESETS } from "./view-config";

/** Sekcja menu kontekstowego — pozycje pluginu trzymają się razem. */
const MENU_SECTION = "dnd-character-sheet";

/**
 * Prawy przycisk „w miejscu”:
 *  - w edytorze: nowa postać w miejscu kursora (albo w nowej notatce), widok karty (blok `cs`), widok zestawu sekcji,
 *  - na folderze w eksploratorze: nowa postać w tym folderze.
 */
export function registerContextMenus(plugin: CharacterSheetPlugin) {
	const { app } = plugin;

	plugin.registerEvent(
		app.workspace.on("editor-menu", (menu, editor, info) => {
			const file = info.file;
			if (!file || file.extension !== "md") return;
			// Jedna postać = jedna notatka: w notatce z kartą nowa postać idzie do nowej notatki
			const hasCharacter = plugin.store.findBlock(editor.getValue()) !== null;
			if (!hasCharacter)
				menu.addItem((i) =>
					i
						.setSection(MENU_SECTION)
						.setTitle("Insert new character here…")
						.setIcon("user-plus")
						.onClick(() => insertCharacter(plugin, editor))
				);
			menu.addItem((i) =>
				i
					.setSection(MENU_SECTION)
					.setTitle("New character in a new note…")
					.setIcon("file-plus")
					.onClick(() => plugin.newCharacter(file.parent ?? undefined))
			);
			menu.addItem((i) =>
				i
					.setSection(MENU_SECTION)
					.setTitle("Insert character sheet view")
					.setIcon("layout-panel-top")
					.onClick(() => insertView(plugin, editor, file, hasCharacter))
			);
			menu.addItem((i) =>
				i
					.setSection(MENU_SECTION)
					.setTitle("Insert preset view…")
					.setIcon("layout-list")
					.onClick(() => {
						const presets = plugin.settings.sheet.presets;
						if (!Object.keys(presets).length) return void new Notice("No section presets — create one in the plugin settings.");
						new PresetSuggestModal(app, presets, (name) => insertView(plugin, editor, file, hasCharacter, name)).open();
					})
			);
		})
	);

	plugin.registerEvent(
		app.workspace.on("file-menu", (menu, target) => {
			if (!(target instanceof TFolder)) return;
			menu.addItem((i) =>
				i
					.setSection(MENU_SECTION)
					.setTitle("New character")
					.setIcon("user-plus")
					.onClick(() => plugin.newCharacter(target))
			);
		})
	);
}

/** Wstawia tekst jako osobne linie w zapamiętanym miejscu kursora (blok kodu musi zaczynać się od nowej linii). */
function insertBlock(editor: Editor, pos: EditorPosition, block: string) {
	const line = editor.getLine(pos.line);
	const before = line.slice(0, pos.ch).trim() ? "\n" : "";
	const after = line.slice(pos.ch).trim() ? "\n" : "";
	editor.replaceRange(before + block + after, pos);
}

/** Nowa, pusta karta (imię, klasa, poziom z okna) w miejscu kursora. */
function insertCharacter(plugin: CharacterSheetPlugin, editor: Editor) {
	const pos = editor.getCursor();
	new NewCharacterModal(plugin.app, ({ name, className, level }) => {
		insertBlock(editor, pos, "```character\n" + blankCharacterYaml({ name, className, level }) + "```\n");
	}).open();
}

/**
 * Blok `cs` w miejscu kursora. W notatce z kartą pokazuje jej postać; w innej notatce najpierw
 * wybór postaci (pole `character`). Zestaw „party” wstawia tabelę drużyny.
 */
function insertView(plugin: CharacterSheetPlugin, editor: Editor, file: TFile, hasCharacter: boolean, preset?: string) {
	const pos = editor.getCursor();
	const write = (lines: string[]) => insertBlock(editor, pos, "```cs\n" + lines.map((l) => l + "\n").join("") + "```\n");
	const show = preset ? [`show: ${preset}`] : [];
	if (preset && (LEGACY_PRESETS[preset.toLowerCase()] ?? preset.toLowerCase()) === "party") return write(["party: true", ...show]);
	if (hasCharacter) return write(show);
	void plugin.store.findCharacters().then((files) => {
		if (!files.length) return void new Notice("No characters yet — create one first (right-click → Insert new character here…).");
		new CharacterSuggestModal(plugin.app, files, (f) => {
			const link = plugin.app.metadataCache.fileToLinktext(f, file.path, true);
			write([`character: "[[${link}]]"`, ...show]);
		}).open();
	});
}
