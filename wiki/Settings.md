# Settings

[← Wiki home](Home.md)

**Settings → D&D Character Sheet.**

## Character sheet

| Setting | Default | What it does |
|---|---|---|
| Default sections | full list | sections of the full sheet (a block without `sheet.show`, and the side panel), in order. **Add section…** adds, the arrow opens the list to reorder (↑ ↓) or remove (×) |
| Section presets | `fight`, `stats`, `magic`, `party` | named section lists for `show: <name>`. Pick a preset from the dropdown to edit its sections; **+** creates a new one, the trash icon deletes it. `party` sets the default party table columns |
| Default layout | Full | Full or Compact (each section in one or two lines); a block can override it with `layout` |
| Hide sheet state in note properties | on | hides the `cs` frontmatter (HP, slots, coins…) in the Properties panel; the data stays in the note |
| Roll dice on click | off | off = paper sheet. On: clicking an ability, skill or attack rolls a d20, **Cast** buttons next to spells, damage dice. Adds the **d20 roll mode** setting and the **Cycle advantage/disadvantage** command |

## Compendium

| Setting | Default | What it does |
|---|---|---|
| Import content | — | opens **Import compendium content** |
| Import single entries | — | opens **Import single entries** |
| 5etools Library | — | opens the library; shows the connected source and imported books |
| Library icon in the ribbon | on | shows the library icon in the left ribbon |
| Homebrew creator | — | **Spell**, **Item**, **Monster** buttons |
| Default homebrew source | `Homebrew` | pre-filled source for new homebrew (e.g. your campaign name) |
| Compendium folder | `Assets/5etools` | where imported notes go and where the sheet looks for entries |
| Link compendium entries from the character sheet | on | names become links and missing fields fill in from the compendium; editor suggestions under `spells`, `inventory`, `attacks` |
| Existing notes when importing again | Skip | Skip or Update (updates only the generated part — **My notes** stay) |
| Download images | on | saves images to `<folder>/Images` and embeds them |
| Statblock for monsters | on | adds a ` ```statblock ` block for the Fantasy Statblocks plugin |
| Compendium contents | — | how many entries of each type; the refresh icon rescans the folder |

The plugin only goes online when you click **Load list**, **Search**, **Preview**, **Import** or **Connect**.
