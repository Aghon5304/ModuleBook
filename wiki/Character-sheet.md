# Character sheet

[← Wiki home](README.md)

- [Creating a character](#creating-a-character)
- [Editing without YAML](#editing-without-yaml)
- [Quick actions (⋯ menus)](#quick-actions--menus)
- [At the table](#at-the-table)
- [Rests](#rests)
- [Features, feats and custom fields](#features-feats-and-custom-fields)
- [Where the data lives](#where-the-data-lives)

## Creating a character

**One character = one note.** Three ways to start:

| Command | What it does |
|---|---|
| **New character (blank sheet in a new note)** | Asks for name, class and level, picks Hit Die, HP, spellcasting ability and spell slots for you, and creates a new note |
| **Insert blank character sheet** | Inserts an empty ` ```character ` block into the open note (the name comes from the note title) |
| **Insert example character (Mira, cleric)** | Inserts a filled-in character to see how the sheet works |

A short filled-in character:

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

- **A name is enough.** Spells and items found in the [compendium](Compendium.md) become links, and level, school, weight or damage fill in automatically. Anything you write yourself takes priority.
- **Editor suggestions.** While typing under `spells:`, `inventory:` and `attacks:`, the editor suggests names from the compendium.
- `race`, `class` and `background` link to their compendium notes (hover to preview).
- All fields: [Character block reference](Character-block-reference.md).

## Editing without YAML

Open the **⋯** menu in the sheet header → **Edit character** (or run **Edit character sheet (current note)**). The sheet turns into a form:

| Part | Fields |
|---|---|
| Header | name, species, class, level, background, alignment, XP, party member |
| Combat | AC, max HP, speed, Hit Dice, initiative bonus |
| Abilities | scores with **−/+** (the modifier updates as you type) and saving throw proficiencies |
| Attacks, features, feats, custom fields | one row per entry, **×** removes, **+ Add …** adds |
| Spellcasting | ability, slots per level, short-rest slots (warlock) |
| Spells and inventory | level, always prepared, quantity, weight, notes |
| Proficiencies, personality, notes | text fields |

Nothing is written while you type. **Save** writes everything at once, **Cancel** throws the changes away. Saving changes only the values you edited — your `#` comments, field order and `{ … }` / `[ … ]` formatting stay as they were.

While a character is being edited, every place that shows it displays an **Editing** bar. Closing the note keeps the draft until you save or cancel (it is lost when Obsidian closes).

**+ Add spell / + Add item** (in the Spells and Inventory sections) work outside edit mode too: search the compendium and click. A spell goes on your list; an item you already have gets +1 quantity. You can also type a name that isn't in the compendium. The Spells section shows only for characters with `spellcasting`.

## Quick actions (⋯ menus)

Every attack, spell, item and feature has a **⋯** menu (or right-click the row):

| Row | Actions |
|---|---|
| any | remove (with **Undo** in the notification), edit the section (opens edit mode) |
| item | **Quantity +1 / −1**, **Add as attack** for weapons — to-hit and damage use the right ability (Finesse → higher of STR/DEX, ranged → DEX) as a [formula](Formulas.md), so they grow with the character |
| spell | **Always prepared** on/off |

The **⋯** menu in the sheet header: **Edit character**, **Short rest**, **Long rest**, **Add to combat**.

## At the table

The sheet **doesn't roll dice** — roll at the table and note the result, like with a pencil.

| What | How |
|---|---|
| HP and temporary HP | type a number; the bar shows the state |
| Temporary max HP | the **Temp. max HP** field, e.g. `5` after *Aid* or `-7` after life drain; resets on a long rest |
| Spell slots, Hit Dice, feature and feat uses, death saves, inspiration | click a box — it ticks up to that box, clicking again unticks |
| Prepared spells | checkbox next to a spell; **Prepared only** hides the rest |
| Skill proficiency | click the dot: ○ none → ● proficient → ◆ expertise |
| Conditions | comma-separated, e.g. `poisoned, prone` |
| Coins | type amounts into the fields |
| Inventory | **Equipped** and **Attuned** checkboxes; the sheet sums up weight and attunements (max 3) |

Calculated for you: ability modifiers, proficiency bonus, saving throws, skills, passive Perception, spell save DC, spell attack.

> Optional: **Settings → Roll dice on click** turns clicks on abilities, skills and attacks into d20 rolls and adds **Cast** buttons. It is off by default and may be removed in a future version.

## Rests

From the **⋯** menu in the sheet header, or the commands **Short rest (current character)** / **Long rest (current character)**. A long rest shows an **Undo** button for a few seconds.

A **short rest** opens a window: enter how many Hit Dice you spend and how many HP you regained (you roll at the table). The plugin ticks off the dice and adds the HP.

| What recharges | Short | Long |
|---|---|---|
| Features and feats with `recharge: short` | ✓ | ✓ |
| Features and feats with `recharge: long` or no `recharge` | — | ✓ |
| Custom counters with `recharge: short` | ✓ | ✓ |
| Custom counters with `recharge: long` | — | ✓ |
| Spell slots | only with `spellcasting.recharge: short` (warlock) | ✓ |
| Hit Dice | you spend them | half come back |
| HP | + the amount you enter | full |
| Temporary max HP, temporary HP, death saves | stay | reset |

No rest removes conditions.

## Features, feats and custom fields

```yaml
features:
  - name: Channel Divinity
    desc: Turn Undead.
    uses: 1
    recharge: short
custom:
  - id: grace
    name: Goddess's Grace
    type: counter      # counter | number | text | list | check
    max: 3
    recharge: long     # without recharge, a counter never resets (e.g. campaign points)
```

Custom field types:

| Type | On the sheet |
|---|---|
| `counter` | boxes to tick, up to `max` |
| `number` | a number field (optionally limited by `max`) |
| `text` | a text field |
| `list` | a comma-separated text field |
| `check` | a single checkbox |

Numeric custom fields can be used in [formulas](Formulas.md) as `custom.<id>`, and shown on their own as the section `custom.<id>` ([Sheet layout](Sheet-layout.md)).

## Where the data lives

- **Fixed data** — the ` ```character ` block (the first one in the note).
- **What changes during play** — HP, temp HP, used slots, prepared spells, used Hit Dice, death saves, inspiration, conditions, coins, feature uses, custom field values — in the note's frontmatter under the `cs` key. It's hidden from the Properties panel by default (see [Settings](Settings.md)).

Both stay in your note — nothing is stored elsewhere.
