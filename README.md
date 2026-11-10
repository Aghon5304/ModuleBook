# D&D Character Sheet — plugin do Obsidiana

Karta postaci D&D 5e prosto w notatce, która działa jak papierowa: wpisujesz PW, odhaczasz sloty i użycia zdolności, a modyfikatory, ST i umiejętności liczą się same. Do tego:

- **kompendium** czarów, przedmiotów i potworów — z darmowych źródeł (SRD), z Twoich książek z 5etools albo własne (homebrew),
- **tracker inicjatywy** do walki, w którym PW postaci są te same co na karcie,
- **panel boczny** z kartą postaci i **tabela drużyny** dla MG.

Spis treści: [Instalacja](#1-instalacja) · [Szybki start](#2-szybki-start) · [Kompendium](#3-kompendium) · [Karta postaci](#4-karta-postaci) · [Walka](#5-walka) · [Drużyna i panel boczny](#6-drużyna-i-panel-boczny) · [Ustawienia](#7-ustawienia) · [Ściąga](#8-ściąga-pola-bloku-character) · [Problemy](#9-częste-problemy)

---

## 1. Instalacja

1. W swoim vaulcie utwórz folder `.obsidian/plugins/dnd-character-sheet/`.
2. Skopiuj do niego pliki `main.js`, `manifest.json` i `styles.css`.
3. W Obsidianie: **Ustawienia → Community plugins** → włącz **D&D Character Sheet**.

Wymaga Obsidiana 1.7.2 lub nowszego. Działa na komputerze i na telefonie.

---

## 2. Szybki start

1. **Pobierz darmowe czary i przedmioty:** paleta komend (`Ctrl/Cmd + P`) → **Pobierz materiały do kompendium** → źródło **Open5e** → **Wczytaj listę** (SRD jest już zaznaczone) → **Pobierz**.
2. **Utwórz postać:** nowa notatka, np. `Mira`, i komenda **Wstaw szablon karty postaci**.
3. **Zobacz kartę:** przejdź poza blok kodu (albo do trybu czytania) — zamiast tekstu pojawi się karta.
4. **Popraw dane** w bloku ` ```character `: imię, klasę, cechy, czary. Czar wystarczy wpisać nazwą (`- Fireball`) — resztę karta weźmie z kompendium.
5. **Graj:** wpisuj PW, odhaczaj sloty i zdolności, klikaj **Krótki / Długi odpoczynek**, a w walce **Do walki**.

---

## 3. Kompendium

Każdy czar, przedmiot i potwór to osobna notatka w folderze kompendium (domyślnie `Assets/5etools`, podfoldery `Spells`, `Items`, `Monsters`). Karta postaci, podpowiedzi w edytorze i tracker inicjatywy korzystają z nich automatycznie. Treść notatek jest w języku źródła (zwykle po angielsku).

### 3.1. Darmowe materiały (SRD)

Komenda **Pobierz materiały do kompendium** (albo Ustawienia → **Pobierz materiały…**):

1. **Źródło:** *Open5e* (SRD 5.1 i 5.2 + otwarte materiały innych wydawców) albo *D&D 5e API* (SRD 2014).
2. **Materiały:** czary, przedmioty, potwory.
3. **Wczytaj listę** i zaznacz dokumenty.
4. **Pobierz** — na końcu zobaczysz, ile notatek utworzono, zaktualizowano i pominięto.

### 3.2. Twoje książki z 5etools — Biblioteka 5etools

> Dane 5etools zawierają treści z płatnych podręczników. Importuj tylko książki, które posiadasz.

Otwórz ikoną **biblioteki** na lewym pasku, komendą **Biblioteka 5etools (wybierz książki)** albo w ustawieniach. Źródło danych wskazujesz **tylko raz**.

**Krok 1 — skąd wziąć dane.** Strona 5etools to aplikacja, która wczytuje pliki z folderu `data/`. Ten folder możesz dostać tak:
- **plik ZIP** z wydaniem (Releases) repozytorium źródeł 5etools na GitHubie,
- **plik ZIP modułu Plutonium** do Foundry VTT — ma w środku pełny folder `data/`,
- albo podać **adres strony** (może blokować automatyczne pobieranie — wtedy użyj ZIP).

**Krok 2 — połącz.** Wybierz *Plik ZIP*, *Folder* albo *Adres online* i kliknij **Połącz**.
- Na komputerze ZIP i folder mogą leżeć gdziekolwiek na dysku — wklej ścieżkę albo kliknij **Wybierz plik…**. Nie musisz kopiować ich do vaulta.
- Na telefonie **Wybierz plik…** wczytuje ZIP na czas sesji (przy następnej aktualizacji wybierz go ponownie) — albo trzymaj ZIP w vaulcie.
- **Adres obrazów** jest opcjonalny — bez niego notatki nie dostaną tokenów ani ilustracji.

**Krok 3 — zaznacz książki.** Książki mają pełne nazwy i są pogrupowane (podręczniki podstawowe, dodatki, settingi, przygody). Pomagają:
- wyszukiwarka i filtr **Zasady 2024 / Zasady 2014**,
- szybkie zestawy: **Podstawowe 2024**, **Podstawowe 2014**, **Moje książki**.

**Krok 4 — opcje.**
- **Ten sam wpis w kilku książkach:** przy *Tylko najnowsza wersja* zaznaczenie PHB 2014 i 2024 da jeden Fireball (z 2024).
- **Obrazy:** bez obrazów · tylko linki (nic nie pobiera, wymaga internetu) · tokeny potworów · wszystkie.
- **Notatki, które już są:** pomiń albo zaktualizuj.

**Krok 5 — podgląd i import.** **Dalej: podgląd** pokazuje, ile notatek powstanie, ile obrazów (i ile mniej więcej MB) oraz ile starszych wersji pominięto. **Importuj** zapisuje notatki; ewentualne uwagi trafią do notatki `Import 5etools — log.md`.

**Później:**
- przy zaimportowanej książce widać datę importu albo **jest nowsza wersja**,
- **Zaktualizuj moje książki** pobiera je ponownie (Twoje dopiski zostają),
- ikona **kosza** usuwa notatki książki — poza tymi, w których coś dopisałeś.

### 3.3. Własne pliki JSON

Pojedyncze pliki (np. homebrew w formacie 5etools albo eksport z Open5e) wczytasz w **Pobierz materiały do kompendium** → źródło **Pliki JSON**: wpisz ścieżki w vaulcie lub adresy, po jednym w linii. Format rozpoznaje się sam.

### 3.4. Homebrew

Komendy **Kreator homebrew: czar / przedmiot / potwór** (albo przyciski w ustawieniach):

1. Wypełnij formularz — pola podpowiadają wartości z SRD i z Twojego kompendium (szkoły, czas rzucania, rzadkość, typy potworów…).
2. **Na podstawie** wypełnia formularz istniejącym wpisem — tak zrobisz własną wersję czaru z podręcznika albo poprawisz swój homebrew.
3. Zapisz. Wpis działa na karcie i w trackerze tak samo jak pobrane.

### 3.5. Twoje notatki w kompendium

- Pod nagłówkiem **Moje notatki** możesz pisać co chcesz — aktualizacja ich nie rusza. Nie usuwaj tylko znaczników `%% kompendium:start %%` i `%% kompendium:end %%`.
- Dopisz polską nazwę w `aliases` (np. `aliases: [Fireball, Kula ognia]`), a karta znajdzie czar także po niej.
- Ta sama nazwa z dwóch źródeł daje dwie notatki, np. `Fireball.md` i `Fireball (XPHB).md`.
- Potwory mogą mieć blok statblock dla pluginu **Fantasy Statblocks** (opcja przy imporcie).

---

## 4. Karta postaci

### 4.1. Tworzenie postaci

**Jedna postać = jedna notatka.** Komenda **Wstaw szablon karty postaci** wstawia gotowy blok — zmień w nim wartości. Najkrótsza postać:

````markdown
```character
name: Mira z Doliny
class: Kleryczka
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

- **Sama nazwa wystarczy:** czary i przedmioty z kompendium stają się linkami, a poziom, szkoła, waga czy obrażenia uzupełniają się same. To, co wpiszesz ręcznie, ma pierwszeństwo.
- **Podpowiedzi:** podczas pisania pod `spells:`, `inventory:` i `attacks:` edytor podpowiada nazwy z kompendium.
- Pełna lista pól: [Ściąga](#8-ściąga-pola-bloku-character).

### 4.2. Gra przy stole

Karta **nie rzuca kośćmi** — rzucasz przy stole, a na karcie notujesz wynik, jak ołówkiem:

| Co | Jak |
|---|---|
| PW i PW tymczasowe | wpisz liczbę w pole; pasek pokazuje stan |
| Tymczasowe maksimum PW | pole **Maks. PW tymczasowo**, np. `5` po *Aid* albo `-7` po wyssaniu życia; kończy się po długim odpoczynku |
| Sloty czarów, kości wytrzymałości, użycia zdolności i atutów, rzuty przeciw śmierci, inspiracja | kliknij kratkę — zaznacza do niej włącznie, ponowne kliknięcie odznacza |
| Przygotowane czary | checkbox przy czarze; **Tylko przygotowane** chowa resztę |
| Biegłość w umiejętności | klik w kropkę: ○ brak → ● biegłość → ◆ ekspertyza |
| Stany | wpisz po przecinku, np. `poisoned, prone` |
| Monety | wpisz ilości w pola |
| Ekwipunek | checkboxy **Założony** i **Dostrojony**; karta liczy wagę i dostrojenia (maks. 3) |

Modyfikatory, premia z biegłości, rzuty obronne, umiejętności, pasywna percepcja, ST i atak czarem liczą się same.

### 4.3. Odpoczynki

Przyciski w nagłówku karty albo komendy **Krótki / Długi odpoczynek (bieżąca postać)**.

**Krótki odpoczynek** otwiera okno: wpisz, ile kości wytrzymałości wydajesz i ile PW odzyskałeś (rzucasz przy stole). Plugin odhaczy kości i doda PW.

| Co się odnawia | Krótki | Długi |
|---|---|---|
| Zdolności i atuty z `recharge: short` | ✓ | ✓ |
| Zdolności i atuty z `recharge: long` lub bez `recharge` | — | ✓ |
| Własne liczniki z `recharge: short` | ✓ | ✓ |
| Własne liczniki z `recharge: long` | — | ✓ |
| Sloty czarów | tylko z `spellcasting.recharge: short` (czarnoksiężnik) | ✓ |
| Kości wytrzymałości | wydajesz | wraca połowa |
| PW | + wpisana wartość | pełne |
| Tymczasowe maksimum PW, PW tymczasowe, rzuty przeciw śmierci | zostają | kończą się |

Stanów żaden odpoczynek nie zdejmuje.

### 4.4. Zdolności, atuty i własne pola

```yaml
features:
  - name: Ukierunkowanie boskości
    desc: Odpędzanie nieumarłych.
    uses: 1
    recharge: short
custom:
  - id: laska
    name: Łaska bogini
    type: counter      # counter | number | text | list | check
    max: 3
    recharge: long     # bez recharge licznik nie resetuje się nigdy (np. punkty kampanii)
```

### 4.5. Formuły `{{ }}` — wartości, które rosną z postacią

Zamiast przeliczać przy awansie, wpisz formułę — karta pokaże wynik:

```yaml
features:
  - name: Inspiracja bardów
    uses: "{{max(1, mod.cha)}}"
    desc: Sojusznik dodaje k6 do rzutu. ST {{spell_dc}}.
attacks:
  - name: Broń paktu
    damage: 1k8{{+mod.cha}}
```

| Zapis | Wynik |
|---|---|
| `ST {{spell_dc}}` | `ST 13` |
| `1k8{{+mod.wis}}` | `1k8+3` |
| `{{scale(level, 1:1, 5:2, 11:3, 17:4)}}k10` | `1k10`, od 5. poziomu `2k10` |
| `{{5 * prof}} stóp` | `10 stóp` |
| `{{passive @Mira}}` | wartość innej postaci — działa w każdej notatce, np. w notatce sesji |

Zmienne: `level`, `prof`, `str`…`cha`, `mod.str`…`mod.cha`, `save.<cecha>`, `skill.<umiejętność>`, `passive`, `ac`, `hp_max`, `mod.spell`, `spell_dc`, `spell_attack`, `custom.<id>`. Po wpisaniu `{{` edytor podpowiada.

**Uwaga:** formułę na początku wartości ujmij w cudzysłów: `uses: "{{prof}}"`. Błędna formuła pokaże się na czerwono, reszta karty działa dalej.

### 4.6. Własny układ karty

Kartę tworzą **sekcje**, które możesz wybrać, ukryć albo rozłożyć po notatce.

```yaml
sheet:
  show: [header, combat, abilities, skills]   # tylko te sekcje
  hide: [attacks]                             # albo: wszystko poza tymi
  layout: compact                             # full | compact
```

Fragment karty w innym miejscu notatki albo w innej notatce — blok ` ```cs `:

````markdown
```cs
show: [inventory, coins]                # postać z tej notatki
```

```cs
character: "[[Mira z Doliny]]"          # inna postać, np. w notatce sesji
show: [hp, spells]
```
````

Filtry: `spells: { prepared_only: true }`, `inventory: { equipped_only: true }`, `skills: [religion, insight]`. Własne zestawy sekcji (np. `walka: hp, combat, attacks`) ustawisz w ustawieniach i użyjesz jako `show: walka`.

**Sekcje:** `header`, `combat`, `hp`, `ac`, `passive`, `conditions`, `abilities`, `saves`, `skills`, `attacks`, `spellcasting`, `spells`, `inventory`, `coins`, `features`, `feats`, `proficiencies`, `personality`, `notes`, `custom`, `custom.<id>`.

---

## 5. Walka

Otwórz **tracker inicjatywy** ikoną **mieczy** na lewym pasku (albo komendą **Otwórz tracker inicjatywy**).

1. **Dodaj uczestników:**
   - **Dodaj postać** — wybierz notatkę postaci (albo przycisk **Do walki** na karcie),
   - **Dodaj drużynę** — wszystkie postacie z `party: true`,
   - **Dodaj potwora z kompendium** — formularz wypełni się sam (nazwa, premia do inicjatywy, PW, KP),
   - **Dodaj potwory** — ręcznie: nazwa, liczba, premia do inicjatywy, PW (liczba albo np. `2d6` — każdy potwór dostaje osobny rzut).
2. **Rzuć inicjatywę wszystkim** albo **tylko brakującym** — wynik możesz poprawić ręcznie, jeśli gracze rzucają sami.
3. **Następna / Poprzednia tura** — tracker pokazuje, czyja jest tura, i liczy rundy.
4. **Obrażenia i leczenie:** wpisz wartość i kliknij **−** albo **+**. Obrażenia najpierw zdejmują PW tymczasowe, leczenie nie przekracza maksimum.
5. PW postaci zapisują się w ich notatkach — karta i tracker zawsze pokazują to samo. Nazwa potwora otwiera jego notatkę z kompendium.
6. **Wyczyść walkę** kończy starcie. Stan walki przetrwa zamknięcie Obsidiana.

---

## 6. Drużyna i panel boczny

- **Panel karty postaci** (ikona **postaci** na lewym pasku) pokazuje ostatnio otwartą postać. **Pinezka** przypina wybraną postać na stałe — wygodne, gdy grasz i jednocześnie piszesz notatki z sesji.
- **Tabela drużyny dla MG** — w dowolnej notatce:

  ````markdown
  ```cs
  party: true            # albo characters: ["[[Mira]]", "[[Thorin]]"]
  show: drużyna          # kolumny z zestawu „drużyna” w ustawieniach
  ```
  ````

---

## 7. Ustawienia

**Ustawienia → D&D Character Sheet:**

- **Karta postaci:** domyślne sekcje, zestawy sekcji, układ pełny/kompaktowy, opcjonalnie **rzuty kośćmi po kliknięciu** (domyślnie wyłączone — karta „papierowa”).
- **Kompendium:** pobieranie materiałów, Biblioteka 5etools (i czy pokazywać jej ikonę na lewym pasku), kreator homebrew, domyślne źródło homebrew, folder kompendium, linkowanie materiałów z karty, co robić z istniejącymi notatkami, obrazy, bloki statblock, liczba wpisów w kompendium.

Plugin łączy się z internetem tylko wtedy, gdy klikniesz **Wczytaj listę**, **Pobierz**, **Połącz** lub **Importuj**.

---

## 8. Ściąga: pola bloku `character`

| Pole | Co wpisać |
|---|---|
| `name`, `race`, `class`, `level`, `background`, `alignment`, `xp` | podstawowe dane |
| `ac`, `hp_max`, `speed`, `initiative_bonus` | walka |
| `hit_dice` | np. `3d8` |
| `stats` | `{ str: 10, dex: 12, con: 14, int: 10, wis: 16, cha: 13 }` |
| `saves`, `skills`, `expertise` | biegłości, np. `skills: [insight, religion]` (albo klikaj kropki na karcie) |
| `attacks` | `name`, `ability` (domyślnie `str`), `bonus`, `damage`, `notes`, `proficient: false` |
| `spellcasting` | `ability`, `slots` (np. `{ 1: 4, 2: 2 }`), `recharge: short` dla czarnoksiężnika |
| `spells` | sama nazwa albo `name`, `level`, `prepared`, `always`, `damage`, `concentration`, `ritual`, `notes` |
| `inventory` | sama nazwa albo `name`, `qty`, `weight`, `equipped`, `attuned`, `notes` |
| `features`, `feats` | `name`, `desc`, `uses`, `recharge: short \| long` |
| `coins` | monety na start: `{ gp: 15, sp: 4 }` |
| `proficiencies` | `armor`, `weapons`, `tools`, `languages` |
| `personality` | `traits`, `ideals`, `bonds`, `flaws` |
| `custom` | własne pola: `id`, `name`, `type`, `max`, `recharge` |
| `party` | `true` — postać należy do drużyny (tracker, tabela drużyny) |
| `sheet` | układ karty: `show`, `hide`, `layout` i filtry |

Umiejętności: `acrobatics, animal_handling, arcana, athletics, deception, history, insight, intimidation, investigation, medicine, nature, perception, performance, persuasion, religion, sleight_of_hand, stealth, survival`.

---

## 9. Częste problemy

- **Widzę tekst zamiast karty** — wyjdź kursorem poza blok ` ```character ` albo przełącz na tryb czytania.
- **„Błąd w YAML karty postaci”** — sprawdź wcięcia (spacje, nie tabulatory) i dwukropki. Wartość zaczynającą się od `{{` ujmij w cudzysłów.
- **Czar nie zamienia się w link** — sprawdź pisownię albo dopisz nazwę do `aliases` w notatce czaru. Kompendium musi być w folderze z ustawień.
- **Biblioteka 5etools nie łączy się z adresem online** — strona może blokować automatyczne pobieranie. Użyj pliku ZIP.
- **Brak obrazów po imporcie 5etools** — podaj **adres obrazów** przy źródle (Biblioteka → **Zmień źródło**).
- **D&D Beyond** — nie jest obsługiwane, bo nie ma publicznego API.
- **Gdzie są moje dane?** Stałe dane postaci są w bloku ` ```character `, a to, co zmieniasz podczas gry (PW, sloty, monety…), we frontmatterze notatki pod kluczem `cs`. Obie rzeczy zostają w Twojej notatce.

---

Informacje dla twórców (budowanie, testy, struktura kodu): [CLAUDE.md](CLAUDE.md).
