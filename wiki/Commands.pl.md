# Komendy i przyciski

[← Strona główna](README.md)

Wszystkie komendy są w palecie komend (`Ctrl/Cmd + P`) pod **D&D Character Sheet** i można im przypisać skróty klawiszowe.

## Komendy

### Postacie

| Komenda | Co robi | Wymaga |
|---|---|---|
| Getting started guide | przewodnik krok po kroku od pustego vaulta do pierwszej walki ([Szybki start](Quick-start.md)) | — |
| New character (blank sheet in a new note) | imię, klasa, poziom → nowa notatka z kartą | — |
| Insert blank character sheet | pusty blok ` ```character ` w miejscu kursora | otwartego edytora |
| Insert example character (Mira, cleric) | wypełniony przykład w miejscu kursora | otwartego edytora |
| Edit character sheet (current note) — save if already editing | włącza tryb edycji; ponownie — zapisuje | notatki postaci |
| Short rest (current character) | okno krótkiego odpoczynku | notatki postaci |
| Long rest (current character) | długi odpoczynek, z Undo | notatki postaci |
| Pin current character to the panel | przypina postać w panelu bocznym | notatki postaci |

### Panele i walka

| Komenda | Co robi |
|---|---|
| Open character sheet panel | panel boczny z ostatnio otwartą / przypiętą postacią |
| Open initiative tracker | panel trackera walki |
| Spell browser (search and filter spells) | panel przeglądarki czarów |
| Add current character to the encounter | dodaje otwartą postać do trackera |
| Next turn / Previous turn | przesuwa turę w trackerze |

### Kompendium

| Komenda | Co robi |
|---|---|
| Import compendium content | import hurtowy z Open5e, D&D 5e API albo plików JSON |
| Import single entries (spell, item, monster, background, species, feat, class) | wyszukiwanie i import pojedynczych wpisów |
| 5etools Library (choose books) | podłączenie danych 5etools i import całych książek |
| Homebrew creator: spell / item / monster | formularz własnych wpisów |

### Tylko z włączonym „Roll dice on click”

| Komenda | Co robi |
|---|---|
| Cycle advantage/disadvantage | zwykły → z przewagą → z utrudnieniem dla rzutów k20 |

## Ikony na lewym pasku

| Ikona | Otwiera |
|---|---|
| postać | Panel karty postaci |
| miecze | Tracker inicjatywy |
| biblioteka | Biblioteka 5etools |

Każdą ikonę można schować w **Settings → Ribbon icons**; komendy dalej działają.

## Menu prawego przycisku

| Gdzie | Pozycja | Co robi |
|---|---|---|
| edytor | Insert new character here… | imię, klasa, poziom → pusty blok ` ```character ` w miejscu kursora (tylko w notatkach bez postaci) |
| edytor | New character in a new note… | jak **New character**, w folderze bieżącej notatki |
| edytor | Insert character sheet view | blok ` ```cs ` w miejscu kursora — w notatce postaci pokazuje tę postać, gdzie indziej najpierw wybierasz postać |
| edytor | Insert preset view… | wybierz zestaw sekcji → blok ` ```cs ` z `show: <zestaw>` (zestaw `party` wstawia tabelę drużyny) |
| folder w eksploratorze plików | New character | nowa notatka postaci w tym folderze |

## Na karcie

| Przycisk | Gdzie | Co robi |
|---|---|---|
| **⇅** obok imienia | [panel karty postaci](Panels-and-party.md) | przełącza na inną postać albo tworzy nową |
| **⋯** w nagłówku | sekcja nagłówka | Edit character, Short rest, Long rest, Add to combat |
| **⋯** / prawy przycisk na wierszu | ataki, czary, przedmioty, zdolności | usuń (z Undo), edytuj sekcję, ilość przedmiotu ±1, Add as attack, Always prepared |
| **+ Add spell**, **+ Add item** | Spells, Inventory | wyszukaj w kompendium i dodaj |
| **Browse spells** | pod listą czarów | otwiera [przeglądarkę czarów](Spell-browser.md) |
| **Prepared only** | Spells | chowa nieprzygotowane czary |
| **Save / Cancel** | pasek Editing | kończy tryb edycji |

## Bloki kodu

| Blok | Do czego |
|---|---|
| ` ```character ` | dane postaci — zobacz [Pola bloku character](Character-block-reference.md) |
| ` ```cs ` | sekcje postaci albo tabela drużyny — zobacz [Układ karty](Sheet-layout.md) |
