# D&D Character Sheet — Wiki

How to use the plugin, page by page. New here? Start here:

<div class="cs-start" markdown>

[**Installation**<br><small>Get the plugin into your vault</small>](Installation.md){ .md-button .md-button--primary }
[**Quick start**<br><small>From an empty vault to the first fight</small>](Quick-start.md){ .md-button .md-button--primary }

</div>

<div class="cs-release" data-latest-release markdown>

**Latest release:** [download from GitHub](https://github.com/Aghon5304/ModuleBook/releases/latest) — `main.js`, `manifest.json`, `styles.css`.

</div>

## Pages

| Page | What's in it |
|---|---|
| [Installation](Installation.md) | Installing the plugin in your vault |
| [Quick start](Quick-start.md) | A user story from an empty vault to the first fight — also in the plugin as **Getting started guide** |
| [Character sheet](Character-sheet.md) | Creating a character, editing without YAML, playing at the table, rests |
| [Formulas](Formulas.md) | `{{ }}` formulas — values that grow with your character |
| [Sheet layout](Sheet-layout.md) | Sections, presets, the ` ```cs ` block, splitting the sheet across notes |
| [Panels and party](Panels-and-party.md) | The character side panel, pinning, the GM party table |
| [Compendium](Compendium.md) | Importing spells, items, monsters, backgrounds, species, feats and classes; the 5etools Library; homebrew |
| [Spell browser](Spell-browser.md) | Searching and filtering spells, adding them to a character |
| [Initiative tracker](Initiative-tracker.md) | Running combat with shared HP |
| [Commands](Commands.md) | Every command, ribbon icon and menu action |
| [Settings](Settings.md) | Every option in the settings tab |
| [Character block reference](Character-block-reference.md) | All fields of the ` ```character ` block and of the saved state |
| [Troubleshooting](Troubleshooting.md) | Common problems and answers |
| [Changelog](Changelog.md) | What's new in each version |

## The idea in one paragraph

The sheet works like a **paper one**: you roll dice at the table and note the results on the sheet — type in HP, tick off spell slots, Hit Dice, feature uses and death saves. Modifiers, proficiency bonus, saving throws, skills, passive Perception, spell save DC and spell attack are calculated for you. Each character lives in **one note**: fixed data in a ` ```character ` block, changing state (HP, slots, coins…) in the note's frontmatter under the `cs` key. The sheet is **modular**: pick which sections to show, hide some, or spread them across one or more notes.

## What the plugin can do

- **Character sheet** in a note, editable with a form (no YAML needed) — [Character sheet](Character-sheet.md)
- **Formulas** like `1d8{{+mod.wis}}` or `{{scale(level, 1:1, 5:2)}}d10` — [Formulas](Formulas.md)
- **Modular layout** — sections, presets, compact mode — [Sheet layout](Sheet-layout.md)
- **Compendium** of spells, items, monsters, backgrounds, species, feats and classes from Open5e, the D&D 5e API, your 5etools books or homebrew — [Compendium](Compendium.md)
- **Spell browser** side panel with filters — [Spell browser](Spell-browser.md)
- **Initiative tracker** that shares HP with the sheets — [Initiative tracker](Initiative-tracker.md)
- **Side panel and party table** for the GM — [Panels and party](Panels-and-party.md)

---

*This documentation follows the latest release — its version is shown in the card at the top of this page. Changes in each version: [Changelog](Changelog.md).*
