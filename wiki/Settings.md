# Settings

[← Wiki home](README.md)

**Settings → D&D Character Sheet.** The settings are grouped like this:

- [Getting started](#getting-started)
- [Character sheet](#character-sheet) — Sections and layout · Data and dice
- [Ribbon icons](#ribbon-icons)
- [Compendium](#compendium) — Getting content · Import options · Homebrew · Storage and linking

## Getting started

| Setting | What it does |
|---|---|
| Guide | **Open guide** opens the step-by-step [getting started guide](Quick-start.md); **Documentation** opens this website (its address is also shown in the description) |

## Character sheet

### Sections and layout

| Setting | Default | What it does |
|---|---|---|
| Default sections | full list | sections of the full sheet (a block without `sheet.show`, and the side panel), in order. **Add section…** adds, the arrow opens the list to reorder (↑ ↓) or remove (×) |
| Section presets | `fight`, `stats`, `magic`, `party` | named section lists for `show: <name>`. Pick a preset from the dropdown to edit its sections; **+** creates a new one, the trash icon deletes it. `party` sets the default party table columns |
| Default layout | Full | Full or Compact (each section in one or two lines); a block can override it with `layout` |

### Data and dice

| Setting | Default | What it does |
|---|---|---|
| Hide sheet state in note properties | on | hides the `cs` frontmatter (HP, slots, coins…) in the Properties panel; the data stays in the note |
| Roll dice on click | off | off = paper sheet. On: clicking an ability, skill or attack rolls a d20, **Cast** buttons next to spells, damage dice. Adds the **d20 roll mode** setting (right below) and the **Cycle advantage/disadvantage** command |

## Ribbon icons

| Setting | Default | What it does |
|---|---|---|
| Character sheet panel | on | shows the character sheet panel icon in the left ribbon (otherwise use **Open character sheet panel**) |
| Initiative tracker | on | shows the initiative tracker icon in the left ribbon (otherwise use **Open initiative tracker**) |
| 5etools Library | on | shows the 5etools Library icon in the left ribbon (otherwise use **5etools Library (choose books)**) |

## Compendium

### Getting content

| Setting | What it does |
|---|---|
| Import content | opens **Import compendium content** |
| Import single entries | opens **Import single entries** |
| 5etools Library | opens the library; shows the connected source and imported books |

Below these, a short list of the available sources (Open5e, D&D 5e API, JSON files).

### Import options

| Setting | Default | What it does |
|---|---|---|
| Existing notes when importing again | Skip | Skip or Update (updates only the generated part — **My notes** stay) |
| Download images | on | saves images to `<folder>/Images` and embeds them |
| Statblock for monsters | on | adds a ` ```statblock ` block for the Fantasy Statblocks plugin |

### Homebrew

| Setting | Default | What it does |
|---|---|---|
| Homebrew creator | — | **Spell**, **Item**, **Monster** buttons |
| Default homebrew source | `Homebrew` | pre-filled source for new homebrew (e.g. your campaign name) |

### Storage and linking

| Setting | Default | What it does |
|---|---|---|
| Compendium folder | `Assets/5etools` | where imported notes go and where the sheet looks for entries |
| Link compendium entries from the character sheet | on | names become links and missing fields fill in from the compendium; editor suggestions under `spells`, `inventory`, `attacks` |
| Compendium contents | — | how many entries of each type; the refresh icon rescans the folder |

The plugin only goes online when you click **Load list**, **Search**, **Preview**, **Import** or **Connect**.
