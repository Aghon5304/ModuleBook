# D&D Character Sheet — plugin do Obsidiana

Własny plugin: modułowa karta postaci D&D 5e w notatkach Obsidiana + kompendium czarów, przedmiotów i potworów. Interfejs, README i treść notatek kompendium po angielsku (jak dane źródłowe). Wersja: patrz `manifest.json`.

## Założenia (od autora — trzymaj się ich)

- **Karta ma przypominać papierową.** Żadnej automatyzacji rzutów kośćmi. Edycje „ołówkiem”: wpisywane PW, checkboxy (sloty, przygotowanie, kości wytrzymałości, rzuty przeciw śmierci, użycia zdolności), pola tekstowe.
  - Rzuty kośćmi na karcie usunięte w 1.0.0 (ustawienie „Roll dice on click”, tryb k20, przyciski „Cast”). Losowanie zostało tylko w trackerze inicjatywy (inicjatywa, PW potworów — `rollFormula`).
- **Karta ma pasować do notatek i być modułowa:** sekcje do wyboru, ukrywania i rozkładania po notatce, własne pola. Wygląd na zmiennych motywu Obsidiana, bez własnych czcionek i ciężkich ramek.
- Karta ma zawierać m.in. ekwipunek, spellistę, cechy, umiejętności, atuty.
- Autor sam aktualizuje notatki i kod, gdy zmieniają się założenia — przed większą zmianą sprawdź `docs/` (folderu nie ma w repozytorium — zapytaj autora o notatki).

## Dane

- **Jedna postać = jedna notatka.** Stałe dane w bloku ` ```character ` (YAML, pierwszy blok w pliku). Zmienny stan we frontmatterze pod kluczem `cs` (`hp`, `temp_hp`, `slots_used`, `prepared`, `hit_dice_used`, `death`, `inspiration`, `conditions`, `coins`, `uses`, `custom`), zapis tylko przez `store.updateState()` (`processFrontMatter`).
- Zmiana danych z karty (biegłości, ekwipunek, tryb edycji) idzie przez `store.updateData()` → `patchYaml` (`src/yaml-patch.ts`, czysty TS): zmienia tylko różniące się wartości, komentarze i formatowanie bloku zostają; przy błędzie YAML — `stringifyYaml`.
- **Tryb edycji karty:** szkic w `plugin.drafts` (ścieżka → dane), edytory sekcji w `src/sections/edit.ts` (`EDITORS`), zapis po „Save” (`saveEdit` + `cleanCharacter`). W trybie edycji `SheetCtx.updateData` zmienia szkic zamiast pliku.
- **Widok oddzielony od danych:** `sheet: { show, hide, layout }` w bloku `character` albo osobny blok ` ```cs ` (bieżąca postać, `character: "[[…]]"`, `characters: [...]`, `party: true`).
- **Kontrakt kompendium** (karta, tracker, przeglądarka czarów i podpowiedzi na nim polegają): notatka z frontmatterem `compendium: spell|item|monster|background|species|feat|class` (`EntryKind` w `common.ts`; `MaterialType` = tylko trzy rodzaje importowane hurtowo), `name`, `aliases`, `source`, `source_name` + pola typu; część generowana między `%% compendium:start … %%` i `%% compendium:end %%`, pod nią `## My notes` użytkownika (`GEN_START`/`GEN_END`/`MY_NOTES` w `common.ts`). Dawne polskie znaczniki, nagłówki i tagi (`kompendium/…`) muszą być dalej rozpoznawane (`findGenerated`, parser w `homebrew.ts`) — aktualizacja zamienia je na obecne. Dawne nazwy zestawów sekcji (`walka`, `drużyna`…) działają jako aliasy (`LEGACY_PRESETS`). Import i kreator homebrew muszą pisać **ten sam format** (`spellEntry` / `itemEntry` / `monsterEntry` / `backgroundEntry` / `speciesEntry` / `featEntry` / `classEntry` + `CompendiumWriter`). Kreator homebrew obsługuje na razie tylko czary, przedmioty i potwory.

## Struktura

| Ścieżka | Co robi |
|---|---|
| `main.ts` | rejestracja bloków, paneli, komend, ustawień |
| `src/blocks.ts` | `CharacterBlock` (blok danych) i `CsViewBlock` (blok widoku, drużyna) |
| `src/view-config.ts` | `show`/`hide`/`layout`/filtry/zestawy → lista sekcji (**czysty TS**) |
| `src/sections/` | rejestr sekcji (`index.ts`), kontekst i klocki UI (`context.ts`), sekcje: `core.ts`, `magic.ts`, `gear.ts`, `text.ts` |
| `src/store.ts` | odczyt/zapis bloku i stanu |
| `src/rules.ts` | reguły 5e (modyfikatory, biegłość, sloty…) |
| `src/encounter.ts`, `src/views/` | tracker inicjatywy, panele boczne |
| `src/context-menu.ts` | prawy przycisk: w edytorze nowa postać / widok `cs` / widok zestawu w miejscu kursora, na folderze nowa postać |
| `src/compendium/` | źródła (Open5e, D&D 5e API, pliki JSON/5etools), Biblioteka 5etools (`fivetools-library.ts` + `library-modal.ts`: pełny `data/` z URL/ZIP/folderu → wybór książek → podgląd → import), opcje postaci z 5etools (`fivetools-options.ts`: pochodzenia, rasy/podrasy, atuty, klasy z podklasami), import pojedynczych wpisów (`single-import-modal.ts`: `FiveToolsLibrary.browse` + `plan({ pick })` albo `open5eSearch`/`open5eEntry`), zapis notatek i obrazów, indeks, kreator homebrew, podpowiedzi w edytorze |
| `src/spell-filter.ts`, `src/views/spell-browser-view.ts` | przeglądarka czarów: filtry (**czysty TS**) i panel boczny (opis po kliknięciu, „+” dodaje czar do postaci) |
| `src/settings-tab.ts` | zakładka ustawień: Getting started, Character sheet (Sections and layout, Data), Ribbon icons, Compendium (Getting content, Import options, Homebrew, Storage and linking) |
| `src/guide-modal.ts` | przewodnik „Getting started” (historia krok po kroku, linki do witryny: `DOCS_URL`, `docsUrl`) — treść trzymaj zgodną z `wiki/Quick-start.md` na gałęzi `wiki` |
| `README.md` | krótki opis po angielsku + linki do witryny z dokumentacją |
| `.github/workflows/release.yml`, `.github/release-notes.md` | testy, build, GitHub Release z `main.js`, `manifest.json`, `styles.css`; notatki = sekcja wersji z `wiki/Changelog.md` (gałąź `wiki`) + instrukcja instalacji i aktualizacji z `release-notes.md` |
| `version-bump.mjs`, `.npmrc` | `npm version` przenosi wersję do `manifest.json` i `versions.json`; tagi bez „v” |

**Dokumentacja jest na osobnej gałęzi `wiki`** (bez kodu): `wiki/*.md` (strony, po angielsku), `wiki/assets/` (karta najnowszego wydania `release.js`, style), `mkdocs.yml` (menu `nav`), `.github/workflows/docs.yml` (każdy push na `wiki` buduje MkDocs Material i publikuje na GitHub Pages: https://aghon5304.github.io/ModuleBook/). **Każda strona ma polską wersję** `Strona.pl.md` (wtyczka `mkdocs-static-i18n`, adresy `/pl/…`): zmieniając stronę, zmień obie; polskie kotwice wynikają z polskich nagłówków (np. `#tworzenie-postaci`). Pracuj na niej w worktree: `git worktree add .wiki wiki` (folder `.wiki/` jest w `.gitignore` na main) — ścieżki `wiki/…` poniżej znaczą `.wiki/wiki/…`. Commituj ją osobno.

Nowa sekcja karty: dodaj `SectionDef` (`render`, opcjonalnie `compact`, `cell`, `empty`) w odpowiednim pliku `src/sections/`, zarejestruj w `SECTIONS` w `src/sections/index.ts` i dopisz etykietę w `SECTION_LABELS` w `src/view-config.ts`.

## Zasady kodu

- Moduły **bez importu `obsidian`** (`view-config.ts`, `rules.ts`, `spell-filter.ts`, `compendium/common.ts`, `homebrew.ts`, `completion.ts`, konwertery `open5e.ts` / `dnd5eapi.ts` / `fivetools.ts`, biblioteka `fivetools-library.ts` / `fivetools-copy.ts` / `fivetools-zip.ts` / `fivetools-options.ts`) mają takimi zostać — są testowane w zwykłym Node. Sieć i pliki wstrzykuj przez `Io`.
- Zdarzenia DOM rejestruj przez `component.registerDomEvent` (każde przerysowanie ma własny `Component`), zdarzenia Obsidiana przez `registerEvent`.
- Sieć tylko przez `requestUrl` (działa na telefonie). Plugin łączy się z siecią wyłącznie po akcji użytkownika.
- Treści 5etools tylko z plików wskazanych przez użytkownika; D&D Beyond nieobsługiwany (brak publicznego API).
- Teksty interfejsu (komendy, ustawienia, okna, karta, komunikaty) po angielsku. Komentarze w kodzie po polsku.

## Dokumentacja — aktualizuj przy każdej zmianie

Każda zmiana widoczna dla użytkownika (komenda, ustawienie, sekcja karty, pole bloku `character`/`cs`, zmienna formuły, źródło lub opcja importu, przycisk, menu) **w tym samym zadaniu** aktualizuje dokumentację:

| Co się zmienia | Strona |
|---|---|
| komendy, ikony, przyciski, menu `⋯` | `wiki/Commands.md` (+ strona funkcji) |
| ustawienia (`settings-tab.ts`, `DEFAULT_SETTINGS`) | `wiki/Settings.md` |
| sekcje, zestawy, blok `cs`, filtry | `wiki/Sheet-layout.md` |
| pola bloku `character`, stan `cs` | `wiki/Character-block-reference.md` |
| zmienne/funkcje formuł (`template.ts`) | `wiki/Formulas.md` |
| karta, edycja, odpoczynki, własne pola | `wiki/Character-sheet.md` |
| import, Biblioteka 5etools, homebrew | `wiki/Compendium.md` |
| przeglądarka czarów / tracker / panele | `wiki/Spell-browser.md` / `wiki/Initiative-tracker.md` / `wiki/Panels-and-party.md` |
| nowa funkcja | wiersz w tabeli „Features” w `README.md` na main (link do witryny) + nowa strona dodana do `wiki/README.md` **i do `nav` w `mkdocs.yml`** na gałęzi `wiki` |

Wersję podbijaj przez `npm version` (witryna pokazuje numer najnowszego wydania sama). **Przy każdej wersji** dopisz na gałęzi `wiki` sekcję `## x.y.z` (sam numer w nagłówku, podsekcje `### New` / `### Changed` / `### Fixed`) w `wiki/Changelog.md` i `wiki/Changelog.pl.md` i wypchnij ją **przed** tagiem — workflow Release kopiuje ją do notatek wydania. Linki między stronami wiki zostawiaj jako `Strona.md#kotwica` — działają w repozytorium i na witrynie (kotwice jak na GitHubie); przewodnik w pluginie zamienia je na adresy witryny (`docsUrl`). Nazwy w dokumentacji przepisuj dokładnie z kodu (teksty interfejsu), nie z pamięci.

## Komendy

- `npm install` — zależności
- `npm run dev` — budowanie z obserwowaniem zmian
- `npm run build` — sprawdzenie typów (`tsc`) + build produkcyjny (`main.js`)
- **Wydanie:** 1) wpis w Changelogu (EN + PL) na `wiki` → push `wiki`; 2) `npm version patch|minor|major` → `git push --follow-tags` (albo Actions → Release → Run workflow) — workflow robi testy, build i Release z `main.js`, `manifest.json`, `styles.css` i notatkami (co nowego + jak zainstalować / podmienić pliki).
- **Witryna lokalnie** (w `.wiki/`): `pip install "mkdocs-material>=9,<10" "mkdocs-static-i18n>=1.2,<2"` → `mkdocs serve` (podgląd) albo `mkdocs build --strict`. Material for MkDocs kończy wsparcie w maju 2027 — następca Zensical czyta ten sam `mkdocs.yml`.
- Test w Obsidianie: skopiuj `main.js`, `manifest.json`, `styles.css` do `<testowy-vault>/.obsidian/plugins/dnd-character-sheet/` (zawsze osobny vault), najlepiej z pluginem Hot-Reload.

## Stan i następne kroki

- Kod był sprawdzany kompilatorem (strict, oficjalne typy Obsidiana) i testami logiki, ale **nie był jeszcze uruchomiony w samym Obsidianie** — pierwszy build i test to priorytet.
- Do sprawdzenia w praktyce: format bloku `statblock` dla Fantasy Statblocks, zapis obrazów, ścieżki tokenów 5etools.
- Ustawienia sekcji i zestawów to checklisty ze strzałkami kolejności (bez pól tekstowych). Zostało z planu modułowej karty: szablony własnych pól i komenda „Dodaj własne pole”, tryb ręcznych wyliczeń.
- Testy: `npm test` (folder `test/`). Konwersję 5etools sprawdzisz na prawdziwych danych: `FIVETOOLS_ZIP=<zip z data/> npx tsx test/fivetools.test.ts`.
- Nieprzetestowane w Obsidianie (0.9.0): okno importu pojedynczych wpisów, panel przeglądarki czarów, checklisty sekcji w ustawieniach, linki rasy/klasy/pochodzenia w nagłówku karty. Konwertery opcji postaci 5etools sprawdzone tylko na danych testowych — uruchom test na prawdziwym ZIP-ie. Open5e sprawdzone na żywym API.
- Następne kroki: hurtowy import nowych rodzajów w Bibliotece 5etools (`plan` już je obsługuje — brakuje tylko wyboru w oknie), pojedyncze wpisy z plików JSON (homebrew 5etools), D&D 5e API w imporcie pojedynczych wpisów, kreator homebrew dla nowych rodzajów.
- Nieprzetestowane w Obsidianie (po 0.9.0, tylko kompilator): przełączniki ikon na pasku (Ribbon icons), przełącznik postaci **⇅** w panelu, menu prawego przycisku w edytorze i na folderze (`context-menu.ts`), przewodnik „Getting started” (`guide-modal.ts`), nowy układ ustawień z podsekcjami.
- Nieuruchomione na GitHubie: `release.yml` (brak jeszcze żadnego wydania — `npm version` sprawdzony tylko na sucho), `docs.yml` na gałęzi `wiki` (wymaga Pages → Source: GitHub Actions), karta „Latest release” na witrynie (bez wydania pokazuje sam link).
- Biblioteka 5etools: domyślnie pole adresu jest puste (użytkownik sam wskazuje dane). Nieprzetestowane w Obsidianie: okno biblioteki, wybór pliku ZIP (ścieżka przez `webUtils`), pobieranie z adresu online (strona może zwracać 403).

Szczegóły (poza repozytorium): `docs/03-plugin-karta-postaci.md` (historia wersji, architektura), `docs/04-plan-integracja-5etools.md` (źródła i import), `docs/05-plan-modularna-karta.md` (modułowa karta).
