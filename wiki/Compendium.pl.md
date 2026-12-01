# Kompendium

[← Strona główna](README.md)

- [Jak to działa](#jak-to-działa)
- [Darmowe treści (SRD)](#darmowe-treści-srd)
- [Twoje książki z 5etools — Biblioteka 5etools](#twoje-książki-z-5etools--biblioteka-5etools)
- [Pojedyncze wpisy](#pojedyncze-wpisy)
- [Własne pliki JSON](#własne-pliki-json)
- [Homebrew](#homebrew)
- [Twoje notatki w kompendium](#twoje-notatki-w-kompendium)

## Jak to działa

Każdy czar, przedmiot, potwór, pochodzenie, gatunek, atut i klasa to **osobna notatka** w folderze kompendium (domyślnie `Assets/5etools`, podfoldery `Spells`, `Items`, `Monsters`, `Backgrounds`, `Species`, `Feats`, `Classes`). Karta postaci, podpowiedzi w edytorze, [przeglądarka czarów](Spell-browser.md) i [tracker inicjatywy](Initiative-tracker.md) korzystają z nich automatycznie.

| Źródło | Co | Skąd |
|---|---|---|
| Open5e | SRD 5.1 i 5.2 + otwarcie licencjonowane treści innych wydawców | z sieci, działa od razu |
| D&D 5e API | SRD 5.1 (zasady z 2014) | z sieci, działa od razu |
| Dane 5etools | Twoje książki | ZIP, folder albo adres, który wskażesz |
| Pliki JSON | homebrew w formacie 5etools, eksporty Open5e / D&D 5e API | ścieżki w vaulcie albo adresy URL |
| Kreator homebrew | Twoje czary, przedmioty, potwory | formularz |

D&D Beyond **nie jest obsługiwane** — nie ma publicznego API.

## Darmowe treści (SRD)

Komenda **Import compendium content** (albo **Settings → Import content…**):

1. **Source:** *Open5e* albo *D&D 5e API*.
2. **Content:** czary, przedmioty, potwory.
3. **Load list** i wybierz dokumenty.
4. **Import** — na koniec widzisz, ile notatek utworzono, zaktualizowano i pominięto.

## Twoje książki z 5etools — Biblioteka 5etools

> Dane 5etools zawierają treści z płatnych książek. Importuj tylko książki, które masz.

Otwierasz ją ikoną **biblioteki** na lewym pasku, komendą **5etools Library (choose books)** albo z ustawień. Dane wskazujesz **tylko raz**.

**Krok 1 — skąd wziąć dane.** Strona 5etools wczytuje pliki ze swojego folderu `data/`. Ten folder możesz zdobyć jako:
- **ZIP** wydania repozytorium źródeł 5etools na GitHubie,
- **ZIP modułu Plutonium** do Foundry VTT (zawiera pełny folder `data/`),
- albo **adres strony** (może blokować automatyczne pobieranie — wtedy użyj ZIP-a).

**Krok 2 — połącz.** Wybierz *ZIP file*, *Folder* albo *Online address* i kliknij **Connect**.
- Na komputerze ZIP albo folder może leżeć w dowolnym miejscu na dysku — wklej ścieżkę albo kliknij **Choose file…**. Nie trzeba kopiować go do vaulta.
- Na telefonie **Choose file…** wczytuje ZIP na bieżącą sesję (przy następnej aktualizacji wybierz go ponownie) — albo trzymaj ZIP w vaulcie.
- **Adres obrazów** jest opcjonalny — bez niego notatki nie dostaną tokenów ani ilustracji. Wystarczy adres strony (np. `https://…/` — plugin dopisze `img/`); przy źródle online pole może zostać puste. Pod polem widać przykładowy adres obrazu, żeby sprawdzić go w przeglądarce.

**Krok 3 — zaznacz swoje książki.** Książki mają pełne nazwy i są pogrupowane (podręczniki podstawowe, dodatki, światy, przygody). Pomocnicy:
- wyszukiwarka i filtr **2024 rules / 2014 rules**,
- szybki wybór: **Core 2024**, **Core 2014**, **My books**.

**Krok 4 — opcje.**
- **Ten sam wpis w kilku książkach:** przy *Newest version only* zaznaczenie PHB 2014 i 2024 da jedną Kulę ognia (tę z 2024).
- **Obrazy:** bez obrazów · tylko linki (bez pobierania, wymaga internetu) · tokeny potworów · wszystko.
- **Notatki, które już istnieją:** pomiń albo zaktualizuj.

**Krok 5 — podgląd i import.** **Next: preview** pokazuje, ile notatek powstanie, ile obrazów (mniej więcej ile MB) i ile starszych wersji pominięto. **Import** zapisuje notatki; ostrzeżenia trafiają do notatki `5etools import log.md`.

**Później:**
- każda zaimportowana książka pokazuje datę importu albo **newer data available**,
- **Update my books** importuje je ponownie (Twoje notatki zostają),
- ikona **kosza** usuwa notatki książki — oprócz tych, w których coś napisałeś,
- **Change source** wskazuje bibliotece inne dane.

## Pojedyncze wpisy

Tylko ten jeden czar, przedmiot albo klasa, których potrzebujesz. Komenda **Import single entries** (albo **Settings → Import single…**, albo ikona pobierania w przeglądarce czarów):

1. **Source:** *5etools data* (dane podłączone w Bibliotece 5etools — nie trzeba importować książek) albo *Open5e* (z sieci).
2. **Type:** czary, przedmioty, potwory, pochodzenia, gatunki (rasy), atuty albo klasy.
3. **Szukaj** po nazwie. Przy 5etools lista filtruje się w trakcie pisania (*Only my books*, *Hide older versions*, *2024 / 2014 rules*); przy Open5e kliknij **Search**.
4. Kliknij nazwę, żeby zobaczyć **podgląd** notatki, zaznacz, co chcesz, i kliknij **Import**. ✓ przy nazwie znaczy, że wpis już jest w kompendium — ponowny import go zaktualizuje i zachowa Twoje notatki.

Co zawierają te rodzaje:

| Rodzaj | Zawartość |
|---|---|
| Pochodzenie | atrybuty, atut, biegłości w umiejętnościach i narzędziach, wyposażenie (frontmatter: `skills`, `feat`, `abilities`) |
| Gatunek | rozmiar, szybkość, widzenie w ciemności, cechy; podrasy z 5etools stają się osobnymi wpisami, np. *Elf (High)* (alias *High Elf*), z cechami rasy |
| Atut | kategoria (Origin, General, Fighting Style, Epic Boon), wymaganie, możliwość wielokrotnego wyboru |
| Klasa | kość wytrzymałości, rzuty obronne, biegłości, wyposażenie startowe, tabela klasy (premia z biegłości, zdolności, sloty czarów i inne kolumny), zdolności na poziomach, podklasy z ich zdolnościami. Domyślnie tylko podklasy z książki klasy i z Twoich książek — włącz *Subclasses from all sources*, żeby dostać wszystkie |

Na karcie `race`, `class` i `background` linkują do tych notatek.

## Własne pliki JSON

**Import compendium content** → źródło **JSON files**: wpisz ścieżki w vaulcie albo adresy URL, po jednym w linii. Format rozpoznaje się sam — 5etools (z homebrew i plikami fluff z obrazami), eksporty Open5e i D&D 5e API.

## Homebrew

Komendy **Homebrew creator: spell / item / monster** (albo przyciski w ustawieniach):

1. Wypełnij formularz — pola podpowiadają wartości z SRD i Twojego kompendium (szkoły, czasy rzucania, rzadkości, typy potworów…).
2. **Based on** wypełnia formularz istniejącym wpisem — zrób własną wersję czaru z książki albo popraw swój homebrew.
3. Zapisz. Wpis działa na karcie i w trackerze tak jak importowane.

Pole **source** wypełnia się z **Settings → Default homebrew source** (np. nazwa Twojej kampanii). Kreator obsługuje na razie czary, przedmioty i potwory.

## Twoje notatki w kompendium

- Pisz co chcesz pod nagłówkiem **My notes** — aktualizacje nigdy go nie ruszają. Nie usuwaj znaczników `%% compendium:start %%` i `%% compendium:end %%`.
- Dopisz inną nazwę w `aliases` (np. `aliases: [Fireball, Kula ognia]`), a karta znajdzie czar także po niej.
- Ta sama nazwa z dwóch źródeł daje dwie notatki, np. `Fireball.md` i `Fireball (XPHB).md`.
- Potwory mogą dostać statblock dla pluginu **Fantasy Statblocks** (ustawienie **Statblock for monsters**).
- Notatki ze starszych wersji pluginu (polskie znaczniki i nagłówki) dalej działają; **Update** je zamienia.

Ustawienia kompendium (folder, obrazy, nadpisywanie, linkowanie): [Ustawienia](Settings.md).
