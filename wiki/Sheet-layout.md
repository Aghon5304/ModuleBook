# Sheet layout

[← Wiki home](README.md)

The sheet is made of **sections** you can pick, hide, reorder or spread around one or more notes.

## Sections

| Id | Section |
|---|---|
| `header` | name, species, class, level, background… and the **⋯** menu |
| `combat` | HP, Hit Dice, death saves, inspiration and other combat values |
| `hp` | hit points only |
| `ac` | AC only |
| `passive` | passive Perception |
| `conditions` | conditions |
| `abilities` | ability scores and modifiers |
| `saves` | saving throws |
| `skills` | skills |
| `attacks` | attacks |
| `spellcasting` | spell save DC, spell attack, slots |
| `spells` | spell list |
| `inventory` | inventory |
| `coins` | coins |
| `features` | features |
| `feats` | feats |
| `proficiencies` | armor, weapons, tools, languages |
| `personality` | traits, ideals, bonds, flaws |
| `notes` | notes |
| `custom` | all custom fields |
| `custom.<id>` | one custom field |

The order and contents of the full sheet come from **Settings → Default sections**.

## Choosing sections in the character block

```yaml
sheet:
  show: [header, combat, abilities, skills]   # only these sections, in this order
  hide: [attacks]                             # or: everything except these
  layout: compact                             # full | compact
```

`compact` puts each section in one or two lines. The default layout is set in [Settings](Settings.md).

## Presets

A preset is a named list of sections. Use it anywhere you can name a section: `show: fight` or `show: [header, fight]`.

| Default preset | Sections |
|---|---|
| `fight` | hp, combat, attacks |
| `stats` | abilities, skills |
| `magic` | spellcasting, spells |
| `party` | header, ac, hp, passive, conditions — also the default columns of the [party table](Panels-and-party.md) |

Create, edit and delete presets in **Settings → Section presets**. Old Polish preset names (`walka`, `statystyki`, `czary`, `drużyna`) still work.

## The ` ```cs ` block — part of the sheet anywhere

Put a ` ```cs ` block anywhere in a note to show selected sections:

````markdown
```cs
show: [inventory, coins]                # the character from this note
```

```cs
character: "[[Mira of the Vale]]"       # another character, e.g. in a session note
show: [hp, spells]
```
````

| Option | Meaning |
|---|---|
| `character` | a link to the character note (default: the character in this note) |
| `characters` | a list of character links — shows a party table |
| `party` | `true` — all characters with `party: true` |
| `show`, `hide`, `layout` | as in `sheet:` above |
| `title` | `true`/`false` — show the character name above the sections (default: shown for other notes) |
| filters | see below |

Right-click in the editor to insert one: **Insert character sheet view** (full sheet; outside a character note you pick the character) or **Insert preset view…** (`show: <preset>`). See [Commands](Commands.md#right-click-menus).

An empty ` ```cs ` block shows the full sheet for the character in that note — that's how **New character** sets up the note: sheet at the top, data at the bottom.

## Filters

```yaml
spells: { prepared_only: true, levels: [1, 2] }
inventory: { equipped_only: true }
skills: [religion, insight]
```

Filters work in both `sheet:` and ` ```cs ` blocks.

An unknown section or preset name shows an error listing the available ones.
