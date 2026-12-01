# Formulas — `{{ }}`

[← Wiki home](README.md)

Instead of recalculating values on level-up, write a formula — the sheet shows the result.

```yaml
features:
  - name: Bardic Inspiration
    uses: "{{max(1, mod.cha)}}"
    desc: An ally adds a d6 to a roll. DC {{spell_dc}}.
attacks:
  - name: Pact Weapon
    damage: 1d8{{+mod.cha}}
```

## Examples

| Written | Result |
|---|---|
| `DC {{spell_dc}}` | `DC 13` |
| `1d8{{+mod.wis}}` | `1d8+3` (a leading `+` prints the sign, so a negative modifier gives `1d8-1`) |
| `{{scale(level, 1:1, 5:2, 11:3, 17:4)}}d10` | `1d10`, `2d10` from level 5… |
| `{{5 * prof}} feet` | `10 feet` |
| `{{passive @Mira}}` | another character's value — works in any note, e.g. a session note |
| `\{{text}}` | literally `{{text}}` |

## Variables

| Variable | Meaning |
|---|---|
| `level` | character level |
| `prof` | proficiency bonus |
| `str` … `cha` | ability scores |
| `mod.str` … `mod.cha` | ability modifiers |
| `save.str` … `save.cha` | saving throw bonuses |
| `skill.<skill>` | skill bonus, e.g. `skill.stealth` |
| `passive` | passive Perception |
| `ac` | AC |
| `hp_max` | max HP (including a temporary change) |
| `hit_dice` | number of Hit Dice |
| `mod.spell` | spellcasting ability modifier |
| `spell_dc` | spell save DC |
| `spell_attack` | spell attack bonus |
| `custom.<id>` | value of a numeric custom field |

## Functions and operators

- `max(a, b, …)`, `min(a, b, …)`
- `scale(value, threshold:result, …)` — e.g. `scale(level, 1:1, 5:2, 11:3, 17:4)`
- `+ - * /` and parentheses; division rounds down, as in 5e.

Type `{{` in the editor and it suggests variables and functions.

## Where formulas work

- In the ` ```character ` block — text fields (`desc`, `damage`, `notes`…) and numeric fields like `uses`.
- In ordinary notes (reading view and hover previews):
  - `{{… @Name}}` — for the named character, anywhere;
  - in the character's own note — for that character;
  - in a note previewed by hovering a link on the sheet (e.g. a spell) — for that sheet's character;
  - anywhere else the formula stays as written.

## Gotchas

- A value that **starts** with a formula must be quoted: `uses: "{{prof}}"` — otherwise YAML reads `{` as a map.
- A broken formula shows in red; the rest of the sheet keeps working.
