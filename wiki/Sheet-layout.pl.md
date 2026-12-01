# Układ karty

[← Strona główna](README.md)

Karta składa się z **sekcji**, które możesz wybierać, ukrywać, przestawiać i rozkładać na jedną lub kilka notatek.

## Sekcje

| Id | Sekcja |
|---|---|
| `header` | imię, gatunek, klasa, poziom, pochodzenie… i menu **⋯** |
| `combat` | PW, kości wytrzymałości, rzuty przeciw śmierci, inspiracja i inne wartości bojowe |
| `hp` | tylko punkty wytrzymałości |
| `ac` | tylko KP |
| `passive` | pasywna Percepcja |
| `conditions` | stany |
| `abilities` | wartości i modyfikatory atrybutów |
| `saves` | rzuty obronne |
| `skills` | umiejętności |
| `attacks` | ataki |
| `spellcasting` | ST czarów, atak czarem, sloty |
| `spells` | lista czarów |
| `inventory` | ekwipunek |
| `coins` | monety |
| `features` | zdolności |
| `feats` | atuty |
| `proficiencies` | pancerze, broń, narzędzia, języki |
| `personality` | cechy, ideały, więzi, wady |
| `notes` | notatki |
| `custom` | wszystkie własne pola |
| `custom.<id>` | jedno własne pole |

Kolejność i zawartość pełnej karty ustawiasz w **Settings → Default sections**.

## Wybór sekcji w bloku postaci

```yaml
sheet:
  show: [header, combat, abilities, skills]   # tylko te sekcje, w tej kolejności
  hide: [attacks]                             # albo: wszystko oprócz tych
  layout: compact                             # full | compact
```

`compact` mieści każdą sekcję w jednej lub dwóch liniach. Domyślny układ ustawisz w [Ustawieniach](Settings.md).

## Zestawy

Zestaw (preset) to nazwana lista sekcji. Możesz go użyć wszędzie tam, gdzie podajesz sekcję: `show: fight` albo `show: [header, fight]`.

| Domyślny zestaw | Sekcje |
|---|---|
| `fight` | hp, combat, attacks |
| `stats` | abilities, skills |
| `magic` | spellcasting, spells |
| `party` | header, ac, hp, passive, conditions — także domyślne kolumny [tabeli drużyny](Panels-and-party.md) |

Zestawy tworzysz, zmieniasz i usuwasz w **Settings → Section presets**. Dawne polskie nazwy zestawów (`walka`, `statystyki`, `czary`, `drużyna`) dalej działają.

## Blok ` ```cs ` — część karty w dowolnym miejscu

Wstaw blok ` ```cs ` w dowolne miejsce notatki, żeby pokazać wybrane sekcje:

````markdown
```cs
show: [inventory, coins]                # postać z tej notatki
```

```cs
character: "[[Mira of the Vale]]"       # inna postać, np. w notatce z sesji
show: [hp, spells]
```
````

| Opcja | Znaczenie |
|---|---|
| `character` | link do notatki postaci (domyślnie: postać z tej notatki) |
| `characters` | lista linków do postaci — pokazuje tabelę drużyny |
| `party` | `true` — wszystkie postacie z `party: true` |
| `show`, `hide`, `layout` | jak w `sheet:` wyżej |
| `title` | `true`/`false` — imię postaci nad sekcjami (domyślnie widoczne dla innych notatek) |
| filtry | zobacz niżej |

Prawy przycisk w edytorze wstawia taki blok: **Insert character sheet view** (pełna karta; poza notatką postaci najpierw wybierasz postać) albo **Insert preset view…** (`show: <zestaw>`). Zobacz [Komendy](Commands.md#menu-prawego-przycisku).

Pusty blok ` ```cs ` pokazuje pełną kartę postaci z tej notatki — tak **New character** układa notatkę: karta na górze, dane na dole.

## Filtry

```yaml
spells: { prepared_only: true, levels: [1, 2] }
inventory: { equipped_only: true }
skills: [religion, insight]
```

Filtry działają w `sheet:` i w blokach ` ```cs `.

Nieznana nazwa sekcji albo zestawu pokazuje błąd z listą dostępnych.
