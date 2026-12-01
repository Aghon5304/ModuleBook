# Karta postaci

[← Strona główna](README.md)

- [Tworzenie postaci](#tworzenie-postaci)
- [Edycja bez YAML-a](#edycja-bez-yaml-a)
- [Szybkie akcje (menu ⋯)](#szybkie-akcje-menu-)
- [Przy stole](#przy-stole)
- [Odpoczynki](#odpoczynki)
- [Zdolności, atuty i własne pola](#zdolności-atuty-i-własne-pola)
- [Gdzie są dane](#gdzie-są-dane)

## Tworzenie postaci

**Jedna postać = jedna notatka.** Trzy sposoby na start:

| Komenda | Co robi |
|---|---|
| **New character (blank sheet in a new note)** | Pyta o imię, klasę i poziom, sama dobiera kość wytrzymałości, PW, cechę czarowania i sloty czarów, i tworzy nową notatkę |
| **Insert blank character sheet** | Wstawia pusty blok ` ```character ` do otwartej notatki (imię z tytułu notatki) |
| **Insert example character (Mira, cleric)** | Wstawia wypełnioną postać, żeby zobaczyć, jak działa karta |

Krótka, wypełniona postać:

````markdown
```character
name: Mira of the Vale
class: Cleric
level: 3
ac: 16
hp_max: 24
hit_dice: 3d8
stats: { str: 10, dex: 12, con: 14, int: 10, wis: 16, cha: 13 }
saves: [wis, cha]
skills: [insight, medicine, religion]
spellcasting:
  ability: wis
  slots: { 1: 4, 2: 2 }
spells: [Sacred Flame, Bless, Cure Wounds, Spiritual Weapon]
inventory: [Mace, Shield, Potion of Healing]
```
````

- **Wystarczy nazwa.** Czary i przedmioty znalezione w [kompendium](Compendium.md) stają się linkami, a poziom, szkoła, waga czy obrażenia uzupełniają się same. To, co wpiszesz sam, ma pierwszeństwo.
- **Podpowiedzi w edytorze.** Pod `spells:`, `inventory:` i `attacks:` edytor podpowiada nazwy z kompendium.
- `race`, `class` i `background` linkują do swoich notatek w kompendium (najedź, żeby zobaczyć podgląd).
- Wszystkie pola: [Pola bloku character](Character-block-reference.md).

## Edycja bez YAML-a

Otwórz menu **⋯** w nagłówku karty → **Edit character** (albo uruchom **Edit character sheet (current note)**). Karta zmienia się w formularz:

| Część | Pola |
|---|---|
| Nagłówek | imię, gatunek, klasa, poziom, pochodzenie, charakter, PD, członek drużyny |
| Walka | KP, maks. PW, szybkość, kości wytrzymałości, premia do inicjatywy |
| Atrybuty | wartości z **−/+** (modyfikator zmienia się w trakcie pisania) i biegłość w rzutach obronnych |
| Ataki, zdolności, atuty, własne pola | wiersz na wpis, **×** usuwa, **+ Add …** dodaje |
| Czarowanie | cecha, sloty na poziomach, sloty odnawiane po krótkim odpoczynku (czarownik) |
| Czary i ekwipunek | poziom, zawsze przygotowany, ilość, waga, notatki |
| Biegłości, osobowość, notatki | pola tekstowe |

W trakcie pisania nic się nie zapisuje. **Save** zapisuje wszystko naraz, **Cancel** odrzuca zmiany. Zapis zmienia tylko edytowane wartości — Twoje komentarze `#`, kolejność pól i zapis `{ … }` / `[ … ]` zostają bez zmian.

Dopóki postać jest edytowana, każde miejsce, które ją pokazuje, ma pasek **Editing**. Zamknięcie notatki zachowuje szkic do zapisu albo anulowania (szkic znika po zamknięciu Obsidiana).

**+ Add spell / + Add item** (w sekcjach Spells i Inventory) działają też poza trybem edycji: wyszukaj w kompendium i kliknij. Czar trafia na Twoją listę, a przedmiot, który już masz, dostaje +1 do ilości. Możesz też wpisać nazwę spoza kompendium. Sekcja Spells pokazuje się tylko postaciom z `spellcasting`.

## Szybkie akcje (menu ⋯)

Każdy atak, czar, przedmiot i zdolność ma menu **⋯** (albo kliknij wiersz prawym przyciskiem):

| Wiersz | Akcje |
|---|---|
| każdy | usuń (z **Undo** w powiadomieniu), edytuj sekcję (otwiera tryb edycji) |
| przedmiot | **Quantity +1 / −1**, **Add as attack** dla broni — trafienie i obrażenia używają właściwego atrybutu (finezyjna → wyższa z SIŁ/ZRĘ, dystansowa → ZRĘ) jako [formuły](Formulas.md), więc rosną razem z postacią |
| czar | **Always prepared** wł./wył. |

Menu **⋯** w nagłówku karty: **Edit character**, **Short rest**, **Long rest**, **Add to combat**.

## Przy stole

Karta **nie rzuca kośćmi** — rzucasz przy stole i zapisujesz wynik, jak ołówkiem.

| Co | Jak |
|---|---|
| PW i tymczasowe PW | wpisz liczbę; pasek pokazuje stan |
| Tymczasowa zmiana maks. PW | pole **Temp. max HP**, np. `5` po *Pomocy* albo `-7` po wyssaniu życia; zeruje się po długim odpoczynku |
| Sloty czarów, kości wytrzymałości, użycia zdolności i atutów, rzuty przeciw śmierci, inspiracja | kliknij kratkę — zaznacza się do niej włącznie, ponowne kliknięcie odznacza |
| Przygotowane czary | pole wyboru przy czarze; **Prepared only** chowa resztę |
| Biegłość w umiejętności | kliknij kropkę: ○ brak → ● biegłość → ◆ ekspertyza |
| Stany | po przecinku, np. `poisoned, prone` |
| Monety | wpisz kwoty w pola |
| Ekwipunek | pola **Equipped** i **Attuned**; karta sumuje wagę i dostrojenia (maks. 3) |

Liczone za Ciebie: modyfikatory atrybutów, premia z biegłości, rzuty obronne, umiejętności, pasywna Percepcja, ST czarów, premia do ataku czarem.

> Opcjonalnie: **Settings → Roll dice on click** zamienia kliknięcia w atrybuty, umiejętności i ataki na rzuty k20 i dodaje przyciski **Cast**. Domyślnie jest wyłączone i może zniknąć w przyszłej wersji.

## Odpoczynki

Z menu **⋯** w nagłówku karty albo komendami **Short rest (current character)** / **Long rest (current character)**. Po długim odpoczynku przez kilka sekund widać przycisk **Undo**.

**Krótki odpoczynek** otwiera okno: wpisz, ile kości wytrzymałości wydajesz i ile PW odzyskujesz (rzucasz przy stole). Plugin odhacza kości i dodaje PW.

| Co się odnawia | Krótki | Długi |
|---|---|---|
| Zdolności i atuty z `recharge: short` | ✓ | ✓ |
| Zdolności i atuty z `recharge: long` albo bez `recharge` | — | ✓ |
| Własne liczniki z `recharge: short` | ✓ | ✓ |
| Własne liczniki z `recharge: long` | — | ✓ |
| Sloty czarów | tylko z `spellcasting.recharge: short` (czarownik) | ✓ |
| Kości wytrzymałości | wydajesz je | wraca połowa |
| PW | + wpisana wartość | wszystkie |
| Tymczasowa zmiana maks. PW, tymczasowe PW, rzuty przeciw śmierci | zostają | zerują się |

Żaden odpoczynek nie usuwa stanów.

## Zdolności, atuty i własne pola

```yaml
features:
  - name: Channel Divinity
    desc: Turn Undead.
    uses: 1
    recharge: short
custom:
  - id: grace
    name: Goddess's Grace
    type: counter      # counter | number | text | list | check
    max: 3
    recharge: long     # bez recharge licznik nigdy się nie zeruje (np. punkty kampanii)
```

Rodzaje własnych pól:

| Rodzaj | Na karcie |
|---|---|
| `counter` | kratki do odhaczania, do `max` |
| `number` | pole liczbowe (opcjonalnie ograniczone przez `max`) |
| `text` | pole tekstowe |
| `list` | pole tekstowe z wartościami po przecinku |
| `check` | jedno pole wyboru |

Liczbowych własnych pól można używać w [formułach](Formulas.md) jako `custom.<id>` i pokazywać je osobno jako sekcję `custom.<id>` ([Układ karty](Sheet-layout.md)).

## Gdzie są dane

- **Stałe dane** — blok ` ```character ` (pierwszy w notatce).
- **To, co zmienia się w grze** — PW, tymczasowe PW, zużyte sloty, przygotowane czary, wydane kości wytrzymałości, rzuty przeciw śmierci, inspiracja, stany, monety, użycia zdolności, wartości własnych pól — we frontmatterze notatki pod kluczem `cs`. Domyślnie ukryte w panelu Properties (zobacz [Ustawienia](Settings.md)).

Jedno i drugie zostaje w Twojej notatce — nic nie jest przechowywane gdzie indziej.
