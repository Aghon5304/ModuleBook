# Changelog

[← Wiki home](README.md)

What changed in each version. Download any version from the [releases page](https://github.com/Aghon5304/ModuleBook/releases); how to update: [Installation](Installation.md#updating).

<!-- Każda wersja: nagłówek „## x.y.z” (sam numer) — workflow Release kopiuje tę sekcję do notatek wydania. -->

## 1.0.0

The first stable release.

### New

- **Ribbon icons** settings — hide the character sheet panel, initiative tracker and 5etools Library icons in the left ribbon; the commands keep working.
- **Switch character (⇅)** in the character sheet panel — a list of every character in the vault, plus **New character…**.
- **Right-click menus** — in the editor: **Insert new character here…**, **New character in a new note…**, **Insert character sheet view**, **Insert preset view…**; on a folder in the file explorer: **New character**.
- **Getting started guide** — a step-by-step story from an empty vault to the first fight (command, button in the settings, link in the empty character panel).
- **Documentation website** — <https://aghon5304.github.io/ModuleBook/> with search, dark mode, a Polish translation and this changelog.
- **Releases** — every version is published on GitHub with `main.js`, `manifest.json` and `styles.css`.

### Changed

- Settings are grouped into sections: Getting started, Character sheet (Sections and layout, Data), Ribbon icons, Compendium (Getting content, Import options, Homebrew, Storage and linking).
- **Library icon in the ribbon** moved to **Settings → Ribbon icons → 5etools Library**.

### Removed

- **Dice rolling on the sheet** — the **Roll dice on click** setting, the **d20 roll mode**, the **Cycle advantage/disadvantage** command, **Cast** buttons, clickable damage dice and **Roll the spent dice for me** in the short rest window. The sheet is a paper one: roll at the table and write the result down. The initiative tracker still rolls initiative and monster HP.

## 0.9.0 and earlier

Development versions before the first stable release, without a detailed changelog. Version 0.9.0 added single-entry import (spells, items, monsters, backgrounds, species, feats, classes), the spell browser panel, section checklists in the settings and links to species, class and background notes in the sheet header.
