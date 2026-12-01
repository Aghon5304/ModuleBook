# Pola bloku character

[← Strona główna](README.md)

## Pola ` ```character `

| Pole | Co wpisać |
|---|---|
| `name`, `race`, `class`, `level`, `background`, `alignment`, `xp` | podstawowe dane (`race`, `class`, `background` linkują do notatek w kompendium) |
| `ac`, `hp_max`, `speed`, `initiative_bonus` | walka |
| `hit_dice` | np. `3d8` |
| `stats` | `{ str: 10, dex: 12, con: 14, int: 10, wis: 16, cha: 13 }` |
| `saves`, `skills`, `expertise` | biegłości, np. `skills: [insight, religion]` (albo kliknij kropki na karcie) |
| `attacks` | lista z `name`, `ability` (domyślnie `str`), `bonus`, `damage`, `notes`, `proficient: false` |
| `spellcasting` | `ability`, `slots` (np. `{ 1: 4, 2: 2 }`), `recharge: short` dla czarownika |
| `spells` | nazwa albo `name`, `level`, `prepared`, `always`, `damage`, `concentration`, `ritual`, `notes` |
| `inventory` | nazwa albo `name`, `qty`, `weight`, `equipped`, `attuned`, `notes` |
| `features`, `feats` | `name`, `desc`, `uses`, `recharge: short \| long` |
| `coins` | monety na start: `{ gp: 15, sp: 4 }` |
| `proficiencies` | `armor`, `weapons`, `tools`, `languages` |
| `personality` | `traits`, `ideals`, `bonds`, `flaws` |
| `notes` | dowolny tekst |
| `custom` | własne pola: `id`, `name`, `type` (`counter`, `number`, `text`, `list`, `check`), `max`, `recharge` |
| `party` | `true` — postać należy do drużyny (tracker, tabela drużyny) |
| `sheet` | układ: `show`, `hide`, `layout` i filtry — zobacz [Układ karty](Sheet-layout.md) |

Liczby w rodzaju `uses`, `damage` albo `desc` mogą zawierać [formuły](Formulas.md).

**Umiejętności:** `acrobatics, animal_handling, arcana, athletics, deception, history, insight, intimidation, investigation, medicine, nature, perception, performance, persuasion, religion, sleight_of_hand, stealth, survival`.

**Atrybuty:** `str, dex, con, int, wis, cha`.

## Zapisany stan (frontmatter `cs`)

Zapisuje go karta — zwykle go nie dotykasz. Domyślnie ukryty w Properties.

| Klucz | Znaczenie |
|---|---|
| `hp`, `temp_hp` | bieżące i tymczasowe PW |
| `slots_used` | zużyte sloty czarów na poziomach |
| `prepared` | przygotowane czary |
| `hit_dice_used` | wydane kości wytrzymałości |
| `death` | udane i nieudane rzuty przeciw śmierci |
| `inspiration` | inspiracja |
| `conditions` | bieżące stany |
| `coins` | bieżące monety |
| `uses` | wykorzystane użycia zdolności i atutów |
| `custom` | wartości własnych pól (`custom.<id>`) |

Stan to zwykły YAML, więc Dataview i inne pluginy mogą go czytać.
