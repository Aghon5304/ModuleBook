# Character block reference

[← Wiki home](README.md)

## ` ```character ` fields

| Field | What to write |
|---|---|
| `name`, `race`, `class`, `level`, `background`, `alignment`, `xp` | basic info (`race`, `class`, `background` link to compendium notes) |
| `ac`, `hp_max`, `speed`, `initiative_bonus` | combat |
| `hit_dice` | e.g. `3d8` |
| `stats` | `{ str: 10, dex: 12, con: 14, int: 10, wis: 16, cha: 13 }` |
| `saves`, `skills`, `expertise` | proficiencies, e.g. `skills: [insight, religion]` (or click the dots on the sheet) |
| `attacks` | list of `name`, `ability` (default `str`), `bonus`, `damage`, `notes`, `proficient: false` |
| `spellcasting` | `ability`, `slots` (e.g. `{ 1: 4, 2: 2 }`), `recharge: short` for warlocks |
| `spells` | a name, or `name`, `level`, `prepared`, `always`, `damage`, `concentration`, `ritual`, `notes` |
| `inventory` | a name, or `name`, `qty`, `weight`, `equipped`, `attuned`, `notes` |
| `features`, `feats` | `name`, `desc`, `uses`, `recharge: short \| long` |
| `coins` | starting coins: `{ gp: 15, sp: 4 }` |
| `proficiencies` | `armor`, `weapons`, `tools`, `languages` |
| `personality` | `traits`, `ideals`, `bonds`, `flaws` |
| `notes` | free text |
| `custom` | custom fields: `id`, `name`, `type` (`counter`, `number`, `text`, `list`, `check`), `max`, `recharge` |
| `party` | `true` — the character is in the party (tracker, party table) |
| `sheet` | layout: `show`, `hide`, `layout` and filters — see [Sheet layout](Sheet-layout.md) |

Numbers like `uses`, `damage` or `desc` can contain [formulas](Formulas.md).

**Skills:** `acrobatics, animal_handling, arcana, athletics, deception, history, insight, intimidation, investigation, medicine, nature, perception, performance, persuasion, religion, sleight_of_hand, stealth, survival`.

**Abilities:** `str, dex, con, int, wis, cha`.

## Saved state (frontmatter `cs`)

Written by the sheet — you normally don't touch it. Hidden in Properties by default.

| Key | Meaning |
|---|---|
| `hp`, `temp_hp` | current and temporary HP |
| `slots_used` | used spell slots per level |
| `prepared` | prepared spells |
| `hit_dice_used` | spent Hit Dice |
| `death` | death save successes and failures |
| `inspiration` | inspiration |
| `conditions` | current conditions |
| `coins` | current coins |
| `uses` | used feature and feat uses |
| `custom` | custom field values (`custom.<id>`) |

The state is plain YAML, so Dataview and other plugins can read it.
