# Panels and party

[← Wiki home](Home.md)

## Character sheet panel

Open it with the **person** icon in the left ribbon or the command **Open character sheet panel**.

- It shows the **last opened character**.
- The **pin** keeps a chosen character there — handy when you play and write session notes at the same time. You can also pin with the command **Pin current character to the panel**.
- With no character yet, the panel offers **+ New character**.

## Party table for the GM

In any note:

````markdown
```cs
party: true            # or characters: ["[[Mira]]", "[[Thorin]]"]
show: party            # columns from the "party" preset in the settings
```
````

- `party: true` lists every character whose block has `party: true` (set it in **Edit character → Header → party member**).
- `characters:` lists the named characters instead.
- Columns come from the `party` preset (default: header, AC, HP, passive Perception, conditions) — change it in [Settings](Settings.md) or with `show:`.
- HP and the rest are live: change them in the table, on the sheet or in the [initiative tracker](Initiative-tracker.md) and every place updates.

See also: [Sheet layout](Sheet-layout.md), [Spell browser](Spell-browser.md) (another side panel).
