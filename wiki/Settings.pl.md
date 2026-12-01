# Ustawienia

[← Strona główna](README.md)

**Settings → D&D Character Sheet.** Ustawienia są pogrupowane tak:

- [Getting started](#getting-started)
- [Character sheet](#character-sheet) — Sections and layout · Data and dice
- [Ribbon icons](#ribbon-icons)
- [Compendium](#compendium) — Getting content · Import options · Homebrew · Storage and linking

## Getting started

| Ustawienie | Co robi |
|---|---|
| Guide | **Open guide** otwiera [przewodnik krok po kroku](Quick-start.md); **Documentation** otwiera tę stronę (jej adres widać też w opisie) |

## Character sheet

### Sections and layout

| Ustawienie | Domyślnie | Co robi |
|---|---|---|
| Default sections | pełna lista | sekcje pełnej karty (blok bez `sheet.show` i panel boczny), w tej kolejności. **Add section…** dodaje, strzałka rozwija listę do zmiany kolejności (↑ ↓) albo usuwania (×) |
| Section presets | `fight`, `stats`, `magic`, `party` | nazwane listy sekcji do `show: <nazwa>`. Wybierz zestaw z listy, żeby edytować jego sekcje; **+** tworzy nowy, ikona kosza usuwa. `party` ustala domyślne kolumny tabeli drużyny |
| Default layout | Full | Full albo Compact (każda sekcja w jednej lub dwóch liniach); blok może to zmienić polem `layout` |

### Data and dice

| Ustawienie | Domyślnie | Co robi |
|---|---|---|
| Hide sheet state in note properties | wł. | chowa frontmatter `cs` (PW, sloty, monety…) w panelu Properties; dane zostają w notatce |
| Roll dice on click | wył. | wył. = karta papierowa. Wł.: kliknięcie atrybutu, umiejętności albo ataku rzuca k20, przyciski **Cast** przy czarach, kości obrażeń. Dodaje ustawienie **d20 roll mode** (zaraz pod spodem) i komendę **Cycle advantage/disadvantage** |

## Ribbon icons

| Ustawienie | Domyślnie | Co robi |
|---|---|---|
| Character sheet panel | wł. | ikona panelu karty postaci na lewym pasku (bez niej: **Open character sheet panel**) |
| Initiative tracker | wł. | ikona trackera inicjatywy na lewym pasku (bez niej: **Open initiative tracker**) |
| 5etools Library | wł. | ikona Biblioteki 5etools na lewym pasku (bez niej: **5etools Library (choose books)**) |

## Compendium

### Getting content

| Ustawienie | Co robi |
|---|---|
| Import content | otwiera **Import compendium content** |
| Import single entries | otwiera **Import single entries** |
| 5etools Library | otwiera bibliotekę; pokazuje podłączone źródło i zaimportowane książki |

Pod nimi krótka lista dostępnych źródeł (Open5e, D&D 5e API, pliki JSON).

### Import options

| Ustawienie | Domyślnie | Co robi |
|---|---|---|
| Existing notes when importing again | Skip | Skip albo Update (zmienia tylko część generowaną — **My notes** zostaje) |
| Download images | wł. | zapisuje obrazy w `<folder>/Images` i osadza je w notatkach |
| Statblock for monsters | wł. | dodaje blok ` ```statblock ` dla pluginu Fantasy Statblocks |

### Homebrew

| Ustawienie | Domyślnie | Co robi |
|---|---|---|
| Homebrew creator | — | przyciski **Spell**, **Item**, **Monster** |
| Default homebrew source | `Homebrew` | źródło wpisywane w nowy homebrew (np. nazwa kampanii) |

### Storage and linking

| Ustawienie | Domyślnie | Co robi |
|---|---|---|
| Compendium folder | `Assets/5etools` | gdzie trafiają importowane notatki i gdzie karta szuka wpisów |
| Link compendium entries from the character sheet | wł. | nazwy stają się linkami, a brakujące pola uzupełniają się z kompendium; podpowiedzi w edytorze pod `spells`, `inventory`, `attacks` |
| Compendium contents | — | ile wpisów każdego rodzaju; ikona odświeżania skanuje folder ponownie |

Plugin łączy się z siecią tylko po kliknięciu **Load list**, **Search**, **Preview**, **Import** albo **Connect**.
