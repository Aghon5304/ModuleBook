# Commands and controls

[← Wiki home](Home.md)

All commands are in the command palette (`Ctrl/Cmd + P`) under **D&D Character Sheet** and can be bound to hotkeys.

## Commands

### Characters

| Command | What it does | Needs |
|---|---|---|
| New character (blank sheet in a new note) | name, class, level → new note with the sheet | — |
| Insert blank character sheet | empty ` ```character ` block at the cursor | an open editor |
| Insert example character (Mira, cleric) | filled-in example at the cursor | an open editor |
| Edit character sheet (current note) — save if already editing | toggles edit mode; run again to save | a character note |
| Short rest (current character) | short rest window | a character note |
| Long rest (current character) | long rest, with Undo | a character note |
| Pin current character to the panel | keeps it in the side panel | a character note |

### Panels and combat

| Command | What it does |
|---|---|
| Open character sheet panel | side panel with the last opened / pinned character |
| Open initiative tracker | combat tracker panel |
| Spell browser (search and filter spells) | spell browser panel |
| Add current character to the encounter | adds the open character to the tracker |
| Next turn / Previous turn | moves the tracker's turn |

### Compendium

| Command | What it does |
|---|---|
| Import compendium content | bulk import from Open5e, D&D 5e API or JSON files |
| Import single entries (spell, item, monster, background, species, feat, class) | search and import individual entries |
| 5etools Library (choose books) | connect 5etools data and import whole books |
| Homebrew creator: spell / item / monster | form for your own entries |

### Only with "Roll dice on click" enabled

| Command | What it does |
|---|---|
| Cycle advantage/disadvantage | normal → advantage → disadvantage for d20 rolls |

## Ribbon icons (left sidebar)

| Icon | Opens |
|---|---|
| person | Character sheet panel |
| swords | Initiative tracker |
| library | 5etools Library (can be hidden in [Settings](Settings.md)) |

## On the sheet

| Control | Where | What it does |
|---|---|---|
| **⋯** in the header | header section | Edit character, Short rest, Long rest, Add to combat |
| **⋯** / right-click on a row | attacks, spells, items, features | remove (with Undo), edit section, item quantity ±1, Add as attack, Always prepared |
| **+ Add spell**, **+ Add item** | Spells, Inventory | search the compendium and add |
| **Browse spells** | under the spell list | opens the [spell browser](Spell-browser.md) |
| **Prepared only** | Spells | hides unprepared spells |
| **Save / Cancel** | Editing bar | ends edit mode |

## Code blocks

| Block | Purpose |
|---|---|
| ` ```character ` | the character's data — see [Character block reference](Character-block-reference.md) |
| ` ```cs ` | show sections of a character or a party table — see [Sheet layout](Sheet-layout.md) |
