# Quick start — from an empty vault to the first fight

[← Wiki home](README.md)

Follow Mira, a level 3 cleric, from nothing to her first fight. Each step says what you do; **More details** opens extra tips, and the **More** links go to the full pages.

The same story is built into the plugin: run **Getting started guide** (or **Settings → Getting started → Open guide**, or the link in the empty character panel). There each step opens up, has **More details** and buttons that do the step for you.

- [1. Get spells and items](#1-get-spells-and-items)
- [2. Create a character](#2-create-a-character)
- [3. Fill in the sheet](#3-fill-in-the-sheet)
- [4. Add spells and gear](#4-add-spells-and-gear)
- [5. Shape the sheet](#5-shape-the-sheet)
- [6. Keep the sheet at hand](#6-keep-the-sheet-at-hand)
- [7. Play a session](#7-play-a-session)
- [8. Run a fight (GM)](#8-run-a-fight-gm)
- [9. See the whole party (GM)](#9-see-the-whole-party-gm)

## 1. Get spells and items

*You want real spells and items to pick from instead of typing every description by hand.*

1. Command palette (`Ctrl/Cmd + P`) → **Import compendium content**.
2. Source **Open5e** → **Load list** (the free SRD is already selected) → **Import**.
3. Notes appear in the compendium folder (default `Assets/5etools`).

<details class="cs-more" markdown>
<summary>More details</summary>

- Optional — the sheet works without it, but then spells and items are just names.
- One entry only: **Import single entries** finds a spell, item, monster, background, species, feat or class by name.
- Own the books? **5etools Library (choose books)** imports whole books from 5etools data you point to.
- Your own content: **Homebrew creator: spell / item / monster** — saved in the same format as imported notes.
- Write your own notes under **My notes** in any entry — importing again with **Update** keeps them.
- The plugin only goes online when you click **Load list**, **Search**, **Preview**, **Import** or **Connect**.

</details>
More: [Compendium](Compendium.md)

## 2. Create a character

*You're making Mira and want her sheet in her own note.*

1. Right-click a folder in the file explorer → **New character** (or the command **New character (blank sheet in a new note)**).
2. Enter the name, class and level → **Create**.
3. The note opens with the sheet at the top and the data under **Data**. Hit Die, HP, spellcasting ability and spell slots are set from the class and level.

<details class="cs-more" markdown>
<summary>More details</summary>

- **One character = one note.** The data lives in a ` ```character ` block; what changes during play (HP, slots, coins…) in the note's frontmatter under `cs`.
- Already have a note for her? Right-click in the editor → **Insert new character here…**.
- Want a finished example? **Insert example character (Mira, cleric)**.

</details>
More: [Creating a character](Character-sheet.md#creating-a-character)

## 3. Fill in the sheet

*The sheet is blank — you want to enter ability scores, AC and HP without touching YAML.*

1. **⋯** in the sheet header → **Edit character**.
2. Fill in ability scores (**−/+**), saving throws, AC, max HP, speed, attacks, features, proficiencies.
3. **Save** (or **Cancel**).
4. On the sheet, click a skill's dot for proficiency: ○ → ● → ◆ (expertise).

<details class="cs-more" markdown>
<summary>More details</summary>

- Modifiers, proficiency bonus, saves, skills, passive Perception, spell save DC and spell attack are calculated for you.
- Values can grow with the character: `1d8{{+mod.wis}}` or `{{scale(level, 1:1, 5:2)}}d10` — see [Formulas](Formulas.md).
- Prefer YAML? Edit the ` ```character ` block by hand — saving from the form keeps your comments and formatting.

</details>
More: [Editing without YAML](Character-sheet.md#editing-without-yaml) · [Formulas](Formulas.md) · [Character block reference](Character-block-reference.md)

## 4. Add spells and gear

*Mira needs her prayers and her mace.*

1. Spells → **+ Add spell**; Inventory → **+ Add item** — search and click.
2. Or **Browse spells** under the spell list: filter by level, class, school… and click **+**.
3. Tick a spell's checkbox to prepare it; **Prepared only** hides the rest.

<details class="cs-more" markdown>
<summary>More details</summary>

- Names found in the compendium become links; level, school, damage or weight fill in from the note.
- The **⋯** menu on each row (or right-click it): remove (with **Undo**), **Quantity +1 / −1**, **Add as attack** for weapons, **Always prepared** for spells.
- While typing under `spells:`, `inventory:` or `attacks:` in the block, the editor suggests compendium names.

</details>
More: [Spell browser](Spell-browser.md) · [Quick actions](Character-sheet.md#quick-actions--menus)

## 5. Shape the sheet

*You only want HP and attacks in your session note, and the full sheet in Mira's note.*

1. In a session note: right-click → **Insert character sheet view** (pick Mira), or **Insert preset view…** → `fight`.
2. Which sections the full sheet shows: **Settings → Character sheet → Default sections**.
3. Your own preset: **Settings → Section presets** → **+**.

<details class="cs-more" markdown>
<summary>More details</summary>

- A ` ```cs ` block shows chosen sections anywhere: `show`, `hide`, `layout: compact`, filters like `spells: { prepared_only: true }`.
- Custom fields (counters, numbers, text) can be shown on their own as `custom.<id>`.

</details>

More: [Sheet layout](Sheet-layout.md)

## 6. Keep the sheet at hand

*While writing session notes you want Mira's sheet on the side.*

1. The **person** icon in the left ribbon (or **Open character sheet panel**).
2. **⇅** next to the name switches characters; the **pin** keeps one there.

<details class="cs-more" markdown>
<summary>More details</summary>

- Ribbon icons can be hidden in **Settings → Ribbon icons** — the commands still work.
- With a pin, choosing another character with **⇅** moves the pin to it.

</details>

More: [Panels and party](Panels-and-party.md)

## 7. Play a session

*Mira takes damage, casts spells and needs a rest.*

1. Type HP and temporary HP into the fields.
2. Click boxes for spell slots, Hit Dice, feature uses and death saves; type conditions and coins.
3. **⋯** → **Short rest** (spent Hit Dice, regained HP) or **Long rest** (with **Undo**).

<details class="cs-more" markdown>
<summary>More details</summary>

- The sheet doesn't roll dice — roll at the table and note the result.
- Everything you change is saved in the note's frontmatter under `cs`; **Settings → Hide sheet state in note properties** keeps it out of the Properties panel.

</details>
More: [At the table](Character-sheet.md#at-the-table) · [Rests](Character-sheet.md#rests)

## 8. Run a fight (GM)

*A goblin ambush — initiative order and HP for everyone in one place.*

1. The **swords** icon (or **Open initiative tracker**).
2. **Add party (characters with party: true)** or **Add character**, then **Add monster from compendium**.
3. The **dice** icon rolls initiative for everyone; **Next turn** moves on; enter damage or healing and click **−** / **+**.

<details class="cs-more" markdown>
<summary>More details</summary>

- Mark party members in **Edit character → Header → Party member**.
- HP is shared: the sheet, the party table and the tracker always show the same value.
- **Next turn** / **Previous turn** are commands too — bind them to hotkeys.

</details>
More: [Initiative tracker](Initiative-tracker.md)

## 9. See the whole party (GM)

*Every player's AC, HP and passive Perception in your campaign note.*

1. Right-click in any note → **Insert preset view…** → `party`.

<details class="cs-more" markdown>
<summary>More details</summary>

- The table lists every character with `party: true`; use `characters: ["[[Mira]]", …]` to pick them yourself.
- Columns come from the `party` preset — change it in **Settings → Section presets**.

</details>

More: [Party table](Panels-and-party.md#party-table-for-the-gm)

Next: [Character sheet](Character-sheet.md)
