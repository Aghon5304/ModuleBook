# D&D Character Sheet — an Obsidian plugin

A D&D 5e character sheet right inside your notes that works like a paper one: you write in HP, tick off spell slots and feature uses, and modifiers, DCs and skills calculate themselves.

📖 **Full documentation: [aghon5304.github.io/ModuleBook](https://aghon5304.github.io/ModuleBook/)** · [po polsku](https://aghon5304.github.io/ModuleBook/pl/) · [changelog](https://aghon5304.github.io/ModuleBook/Changelog.html)

## Features

| Feature | In short | Wiki |
|---|---|---|
| **Character sheet** | one note = one character; edit with a form, no YAML needed; HP, slots, Hit Dice, death saves, conditions, coins, inventory with weight and attunement; short and long rests | [Character sheet](https://aghon5304.github.io/ModuleBook/Character-sheet.html) |
| **Formulas** | `1d8{{+mod.wis}}`, `{{scale(level, 1:1, 5:2)}}d10` — values that grow with the character | [Formulas](https://aghon5304.github.io/ModuleBook/Formulas.html) |
| **Modular layout** | pick, hide and reorder sections, presets, compact mode, parts of the sheet in other notes (` ```cs ` block) | [Sheet layout](https://aghon5304.github.io/ModuleBook/Sheet-layout.html) |
| **Compendium** | spells, items, monsters, backgrounds, species, feats and classes from Open5e, the D&D 5e API, your 5etools books or homebrew — whole books or single entries | [Compendium](https://aghon5304.github.io/ModuleBook/Compendium.html) |
| **Spell browser** | side panel with filters (level, class — also your character's, school, ritual, concentration, castable levels…); **+** adds to the character | [Spell browser](https://aghon5304.github.io/ModuleBook/Spell-browser.html) |
| **Initiative tracker** | characters, party and monsters from the compendium; HP shared with the sheets | [Initiative tracker](https://aghon5304.github.io/ModuleBook/Initiative-tracker.html) |
| **Getting started guide** | in-app story from an empty vault to the first fight; each step opens into details, buttons and wiki links | [Quick start](https://aghon5304.github.io/ModuleBook/Quick-start.html) |
| **Side panel and party table** | pinned character next to your session notes; a party overview for the GM | [Panels and party](https://aghon5304.github.io/ModuleBook/Panels-and-party.html) |

## Installation

1. Download `main.js`, `manifest.json` and `styles.css` from the **[latest release](https://github.com/Aghon5304/ModuleBook/releases/latest)**.
2. Create the folder `.obsidian/plugins/dnd-character-sheet/` in your vault and copy the three files into it.
3. **Settings → Community plugins** → enable **D&D Character Sheet**.

**Updating:** replace the three files with the ones from the latest release (keep `data.json` — your settings), then turn the plugin off and on.

Requires Obsidian 1.7.2+. Works on desktop and mobile. Details: [Installation](https://aghon5304.github.io/ModuleBook/Installation.html).

## Quick start

1. **Import compendium content** → **Open5e** → **Load list** → **Import** (free SRD spells and items).
2. **New character** → name, class, level.
3. Sheet header **⋯** → **Edit character** → fill in scores, AC, HP → **Save**.
4. Play: type in HP, tick slots, use **Short rest / Long rest / Add to combat** from the **⋯** menu.

New to the plugin? Run **Getting started guide** (also in the settings) — a step-by-step story with details and links.

More: [Quick start](https://aghon5304.github.io/ModuleBook/Quick-start.html) · [Commands](https://aghon5304.github.io/ModuleBook/Commands.html) · [Settings](https://aghon5304.github.io/ModuleBook/Settings.html) · [Character block reference](https://aghon5304.github.io/ModuleBook/Character-block-reference.html) · [Troubleshooting](https://aghon5304.github.io/ModuleBook/Troubleshooting.html)

## A character in a nutshell

````markdown
```character
name: Mira of the Vale
class: Cleric
level: 3
ac: 16
hp_max: 24
hit_dice: 3d8
stats: { str: 10, dex: 12, con: 14, int: 10, wis: 16, cha: 13 }
saves: [wis, cha]
skills: [insight, medicine, religion]
spellcasting:
  ability: wis
  slots: { 1: 4, 2: 2 }
spells: [Sacred Flame, Bless, Cure Wounds, Spiritual Weapon]
inventory: [Mace, Shield, Potion of Healing]
```
````

Fixed data lives in this block; what changes during play (HP, slots, coins…) is saved in the note's frontmatter under `cs`. Everything stays in your note.

## Privacy and sources

- The plugin goes online **only** when you click **Load list**, **Search**, **Preview**, **Import** or **Connect**.
- 5etools content is read only from files or addresses you point to. Only import books you own.
- D&D Beyond is not supported (no public API).

---

Developer notes (building, tests, code structure): [CLAUDE.md](CLAUDE.md). License: [MIT](LICENSE).
