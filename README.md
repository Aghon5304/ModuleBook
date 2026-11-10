# D&D Character Sheet 0.8.0 (plugin do Obsidiana)

Karta postaci D&D 5e z bloku kodu `character`, spellista ze slotami, ekwipunek, panel boczny postaci i tracker inicjatywy oraz kompendium czarów, przedmiotów i potworów pobieranych z otwartych źródeł.

## Instalacja (do testów)

1. `npm install`
2. `npm run build` → powstaje `main.js`
3. Utwórz folder `<testowy-vault>/.obsidian/plugins/dnd-character-sheet/`
4. Skopiuj do niego `main.js`, `manifest.json`, `styles.css`
5. Ustawienia → Community plugins → włącz „D&D Character Sheet”

Wymaga Obsidiana 1.7.2+. Podczas pracy: `npm run dev` + plugin Hot-Reload, zawsze na osobnym vaulcie. `npm test` uruchamia testy reguł odpoczynków, PW i formuł `{{ }}` (bez Obsidiana).

## Modułowa karta (od 0.6.0)

Karta składa się z **sekcji**, które możesz pokazać wszystkie, wybrać, ukryć, rozłożyć po notatce albo wstawić w innej notatce. Wygląd korzysta z motywu Obsidiana (moduły na tle jak callout, natywne tabele i checkboxy).

**Blok danych z pełną kartą** — pole `sheet` w bloku `character`:

```yaml
sheet:
  show: [header, combat, abilities, skills]   # brak = domyślne sekcje z ustawień
  hide: [attacks]
  layout: compact                             # full | compact
  title: true                                 # imię w karcie (domyślnie tylko, gdy różni się od nazwy notatki)
```

`sheet: { show: [] }` — blok trzyma tylko dane, a kartę pokazują bloki `cs`.

**Blok widoku `cs`**:

````markdown
```cs
show: [inventory, coins]                 # postać z bieżącej notatki
```

```cs
character: "[[Mira z Doliny]]"           # inna postać, np. w notatce sesji
show: [hp, abilities, custom.laska]
layout: compact
```

```cs
party: true                              # albo characters: ["[[Mira z Doliny]]", "[[Thorin]]"]
show: drużyna                            # zestaw z ustawień → kolumny tabeli
```
````

**Imię postaci** (od 0.6.1):
- W bloku `character` imię nie powtarza się, gdy jest takie samo jak nazwa notatki (tytuł notatki już je pokazuje). Gdy się różni (notatka „Mira”, imię „Mira z Doliny”), jest w nagłówku karty.
- Blok `cs` z **inną** postacią zawsze pokazuje jej imię: w sekcji `header` albo — gdy `header` nie ma w `show` — jako podpis-link nad sekcjami.
- Blok `cs` w notatce samej postaci domyślnie imienia nie pokazuje.
- `title: true` / `title: false` (w `sheet` albo w bloku `cs`) wymusza albo ukrywa imię.

**Filtry sekcji** (w `sheet` albo w bloku `cs`): `skills: [religion, insight]`, `spells: { prepared_only: true, levels: [1, 2] }`, `inventory: { equipped_only: true }`.

**Zestawy** (Ustawienia → Karta postaci): „nazwa: sekcja, sekcja”, np. `walka: hp, combat, attacks`. Używasz ich w `show`. Zestaw `drużyna` to domyślne kolumny tabeli drużyny. Nieznana sekcja lub zestaw daje komunikat z listą dostępnych.

**Sekcje:** `header` (nagłówek z przyciskami odpoczynków), `combat` (KP, PW i tymczasowe, tymczasowe maksimum PW, szybkość, inicjatywa, biegłość, pasywna percepcja, kości wytrzymałości, rzuty przeciw śmierci, inspiracja), `hp`, `ac`, `passive`, `conditions` (stany), `abilities` (cechy z rzutami obronnymi), `saves`, `skills`, `attacks`, `spellcasting` (cecha, ST, atak, przygotowane, sloty), `spells`, `inventory`, `coins`, `features`, `feats` (z licznikami użyć), `proficiencies`, `personality`, `notes`, `custom` (wszystkie własne pola) i `custom.<id>` (jedno — nazwa pola jest tytułem sekcji).

**Własne pola** w bloku `character`:

```yaml
custom:
  - id: laska
    name: Łaska bogini
    type: counter      # counter | number | text | list | check
    max: 3
    recharge: long     # opcjonalnie: short | long — licznik czyszczony przy odpoczynku
```

Wartości zapisują się w `cs.custom.<id>` we frontmatterze, tak jak PW. Licznik **bez** `recharge` nie jest ruszany przez żaden odpoczynek (np. punkty kampanii).

**Pola danych od 0.6.0:** `alignment`, `xp`, `hit_dice` (np. `3d8`), `feats`, `proficiencies` (`armor`, `weapons`, `tools`, `languages`), `personality` (`traits`, `ideals`, `bonds`, `flaws`), `coins` (stan początkowy `cp/sp/ep/gp/pp`), zdolności z `uses` i `recharge: short|long`. Stan we frontmatterze: `temp_hp`, `temp_max_hp`, `hit_dice_used`, `death`, `inspiration`, `conditions`, `coins`, `uses`, `custom`.

## Karta postaci (karta „papierowa”)

Domyślnie karta **nie rzuca kośćmi** — pokazuje wartości, a zmienne rzeczy poprawiasz jak ołówkiem:

- Modyfikatory, premia z biegłości, rzuty obronne, 18 umiejętności, pasywna percepcja, ST i atak czarem liczą się same.
- **PW i PW tymczasowe** wpisujesz w pola (pasek PW pokazuje stan).
- **Tymczasowe maksimum PW** (od 0.7.0) — pole „Maks. PW tymczasowo” w sekcjach `combat` i `hp`: wpisz `5` po czarze *Aid* albo `-7` po wyssaniu życia. Maksimum na karcie zmienia kolor, a podpowiedź pokazuje wartość bazową. Obniżenie maksimum przycina bieżące PW. Długi odpoczynek kończy zmianę.
- **Checkboxy:** sloty czarów, przygotowane czary, kości wytrzymałości, rzuty przeciw śmierci, inspiracja, użycia zdolności i atutów, przedmioty założone/dostrojone, własne liczniki. Klik zaznacza do tej kratki włącznie albo odznacza od niej.
- **Pola do wpisania:** monety, stany (po przecinku), własne pola tekstowe i liczbowe.
- **Kliknięcie kropki** przy umiejętności zmienia biegłość: ○ brak → ● biegłość → ◆ expertise. Przy rzucie obronnym: brak ↔ biegłość. Zmiana zapisuje się w bloku.
- Obrażenia (`1d8+3`) są zwykłym tekstem.
- **Odpoczynki** — przyciski w nagłówku i komendy (szczegóły niżej).
- **Do walki** dodaje postać do trackera inicjatywy.

**Rzuty kośćmi (opcjonalnie).** Ustawienie „Rzuty kośćmi po kliknięciu” (domyślnie wyłączone) przywraca: rzut k20 po kliknięciu cechy, umiejętności, rzutu obronnego, inicjatywy, trafienia i ataku czarem; przełącznik **Zwykły rzut / Ułatwienie / Utrudnienie** w nagłówku karty; kości obrażeń przez Dice Roller (jeśli włączony) albo wbudowany rzut `NkM+X`; przycisk **Rzuć** przy czarach; przycisk **Rzuć za mnie** w oknie krótkiego odpoczynku.

## Odpoczynki (od 0.7.0)

**Krótki odpoczynek** (przycisk w nagłówku albo komenda) otwiera okno:
- **Wydane kości wytrzymałości** — ile kości wydajesz (nie więcej, niż zostało). Plugin je odhacza.
- **Odzyskane PW** — rzucasz przy stole (kość z `hit_dice` + mod. KON za każdą kość) i wpisujesz sumę. PW nie przekroczą maksimum (z tymczasową zmianą).
- Odnawia się: zdolności i atuty z `recharge: short`, własne liczniki z `recharge: short` i sloty, gdy `spellcasting.recharge: short` (czarnoksiężnik).

**Długi odpoczynek** (przycisk w nagłówku albo komenda):
- kończy tymczasowe maksimum PW i przywraca pełne PW,
- czyści sloty, PW tymczasowe i rzuty przeciw śmierci,
- odnawia **wszystkie** użycia zdolności i atutów (też te bez `recharge`) i własne liczniki z `recharge: short` lub `long`,
- odzyskuje połowę kości wytrzymałości (co najmniej 1).

Stanów (`conditions`) żaden odpoczynek nie rusza.

| Co | Krótki | Długi |
|---|---|---|
| Zdolności/atuty `recharge: short` | ✓ | ✓ |
| Zdolności/atuty `recharge: long` albo bez `recharge` | — | ✓ |
| Własny licznik `recharge: short` | ✓ | ✓ |
| Własny licznik `recharge: long` | — | ✓ |
| Własny licznik bez `recharge` | — | — |
| Sloty czarów | tylko z `spellcasting.recharge: short` | ✓ |
| Kości wytrzymałości | wydajesz | połowa wraca |
| PW | + wpisana wartość | pełne |
| Tymczasowe maksimum PW | zostaje | kończy się |

## Formuły `{{ }}` (od 0.8.0)

To, co zależy od postaci, wpisujesz raz jako formułę — karta pokazuje wynik i poprawia go sama przy awansie. Nic się nie zapisuje (wynik liczy się przy rysowaniu, jak modyfikatory) i nic nie jest rzucane.

```yaml
features:
  - name: Inspiracja bardów
    uses: "{{max(1, mod.cha)}}"       # liczba kratek rośnie z CHA
    recharge: long
    desc: Sojusznik dodaje k6 do rzutu. ST {{spell_dc}}.
attacks:
  - name: Broń paktu
    bonus: "{{mod.cha - mod.str}}"
    damage: 1k8{{+mod.cha}}
```

| Zapis | Wynik (Mira: poz. 3, MDR 16, czary z MDR) |
|---|---|
| `ST {{spell_dc}}` | `ST 13` |
| `{{+mod.wis}}` | `+3` — zawsze ze znakiem |
| `1k8{{+mod.spell}}` | `1k8+3` (przy ujemnym `1k8-1`) |
| `{{scale(level, 1:1, 5:2, 11:3, 17:4)}}k10` | `1k10`, od 5. poziomu `2k10` |
| `{{max(1, mod.cha)}}`, `{{min(…)}}` | największa / najmniejsza wartość |
| `{{5 * prof}} stóp` | `10 stóp` — działania `+ - * /`, dzielenie w dół |
| `{{passive @Mira}}` | wartość wskazanej postaci (nazwa notatki, też `@[[Mira]]`) |
| `\{{tekst}}` | dosłownie `{{tekst}}` |

**Zmienne:** `level`, `prof`, `str`…`cha` (wartości), `mod.str`…`mod.cha`, `save.str`…`save.cha`, `skill.<klucz>` (np. `skill.perception`), `passive`, `ac`, `hp_max`, `hit_dice`, `mod.spell`, `spell_dc`, `spell_attack` (z `spellcasting.ability`), `custom.<id>` (liczbowe własne pole; przy liczniku — zaznaczone kratki). Wielkość liter bez znaczenia.

**Gdzie się liczy:**
- **Na karcie** (blok `character`, blok `cs`, panel) — dla tej postaci: opisy zdolności i atutów, ataki (obrażenia, notatki, `bonus`), czary (też pola z kompendium, np. `damage` czaru homebrew), notatki przedmiotów, osobowość, `notes`, liczby `uses` (zdolności) i `max` (własne liczniki). Wynik ma kropkowane podkreślenie, w podpowiedzi formuła.
- **Podgląd notatki po najechaniu na link na karcie** — dla postaci z karty (np. opis czaru homebrew).
- **Notatka samej postaci** (z blokiem `character`) — dla niej.
- **Formuły z `@Postać`** — w każdej notatce, np. w notatce sesji.
- **Pozostałe notatki** (np. czar z kompendium otwarty zwyczajnie) pokazują **samą formułę**.
- Tryb czytania pokazuje wyniki; tryb edycji — formuły.

**Pisanie:** po wpisaniu `{{` edytor podpowiada zmienne i funkcje (w notatce postaci z wartościami). Kreator homebrew ma ściągę pod opisem. W YAML formułę na początku wartości **ujmij w cudzysłów**: `uses: "{{prof}}"` — bez niego `{` oznacza mapę. Błędna formuła pokazuje się na czerwono jako `{{?formuła}}` (w podpowiedzi opis błędu), reszta karty działa dalej. Dataview widzi formułę, nie wynik.

## Spellista

- ST rzutu obronnego (8 + biegłość + mod) i premia do ataku czarem liczą się z `spellcasting.ability`.
- **Sloty**: checkboxy do odhaczania (zaznaczony = zużyty) z licznikiem wolnych.
- Czary pogrupowane według poziomu. Checkbox = przygotowany, `always: true` = zawsze przygotowany (checkbox zablokowany).
- **Tylko przygotowane** ukrywa resztę (albo filtr `spells: { prepared_only: true }` w bloku).
- Nazwa jako `[[link]]` otwiera notatkę z opisem czaru; w panelu bocznym działa podgląd po najechaniu.
- Przy włączonych rzutach: przycisk **Rzuć** zużywa najniższy wolny slot na poziomie czaru lub wyższym (wzmocnienie) i przypomina o koncentracji.

## Kompendium: pobieranie czarów, przedmiotów i potworów

Ustawienia → D&D Character Sheet → **Pobierz materiały…** (albo komenda „Pobierz materiały do kompendium”):

1. **Źródło** — jedno z trzech poniżej.
2. **Adres źródła** — domyślny działa od razu; możesz podać własny (np. serwer zgodny z API).
3. **Materiały** — czary, przedmioty, potwory.
4. **Książki i dokumenty** — „Wczytaj listę”, zaznacz, co chcesz (z filtrem i „Zaznacz widoczne”).
5. **Pobierz** — postęp i podsumowanie (utworzone / zaktualizowane / pominięte / problemy). Można anulować.

| Źródło | Co daje | Licencja |
|---|---|---|
| **Open5e** (`https://api.open5e.com`) | SRD 5.1 i 5.2 oraz otwarte materiały innych wydawców (np. Kobold Press, Level Up A5E) — lista dokumentów z API | otwarte (CC-BY-4.0, OGL, ORC) — podane przy każdym dokumencie |
| **D&D 5e API** (`https://www.dnd5eapi.co`) | SRD 5.1 (zasady 2014) | CC-BY-4.0 |
| **Pliki JSON** (5etools i inne formaty) | Twoje własne pliki: adresy URL, pliki albo **całe foldery** w vaulcie, po jednym w linii. Format każdego wpisu rozpoznawany jest sam: dane 5etools (pliki danych, homebrew z `_meta`, pliki `fluff` z opisami i obrazami, `index.json` — wtedy pobierane są tylko zaznaczone książki), eksporty Open5e i D&D 5e API (pojedynczy obiekt, tablica albo plik z listą) | dane 5etools zawierają treści z płatnych podręczników — importuj tylko te, które posiadasz |

**Zasada:** niezależnie od formatu, w jakim przyjdą dane (API, plik z jedną książką, plik z wieloma książkami, homebrew, folder plików), każdy czar, przedmiot i potwór staje się **osobną notatką**.

**D&D Beyond** nie ma publicznego API (narzędzia, które go używają, korzystają z nieudokumentowanych endpointów i ciasteczka sesji), więc nie jest obsługiwany.

**Gdzie trafiają notatki:** folder z ustawień (domyślnie `Assets/5etools`), podfoldery `Spells/`, `Items/`, `Monsters/`. Każda notatka ma frontmatter (`compendium`, `name`, `source`, poziom, szkoła, rzadkość, KP, HP, CR…) i jest widoczna w Dataview.
- Ta sama nazwa z innego źródła → plik z dopiskiem, np. `Fireball (XPHB).md`.
- Ponowne pobranie z opcją **Zaktualizuj** podmienia tylko część między znacznikami `%% kompendium:start %%` i `%% kompendium:end %%` — Twoje dopiski pod „Moje notatki” zostają.
- Potwory dostają (opcjonalnie) blok ```statblock dla Fantasy Statblocks.
- **Obrazy** (opcja „Pobieraj obrazy”, domyślnie włączona): jeśli źródło ma obraz, jest pobierany do `<folder>/Images/Spells|Items|Monsters/` (nazwa jak notatki, kolejne z dopiskiem `-2`, `-3`) i osadzany pod tytułem notatki. Pierwszy obraz trafia też do `image` we frontmatterze i do bloku statblock. Skąd są obrazy:
  - **D&D 5e API** — obrazy potworów (pole `image` albo `/api/2014/monsters/<nazwa>.png`),
  - **Open5e** — ilustracje potworów, gdy dokument je ma (pole `illustration`),
  - **5etools** — obrazy z plików `fluff-*.json` i tokeny potworów (`hasToken`); potrzebny jest **adres obrazów 5etools** (URL albo folder w vaulcie) w kreatorze. Obrazy z pełnym adresem w treści pobierają się bez niego.
  - Brak obrazu u źródła nie jest błędem — podsumowanie pokazuje, ile obrazów pobrano, a ilu nie było. Obraz pobrany wcześniej jest używany ponownie, a obraz wskazany jako ścieżka w vaulcie jest tylko linkowany (bez kopiowania).
- Pliki fluff 5etools dodają też do notatek sekcję **Opis** (lore).
- Treść notatek jest w języku źródła (zwykle angielskim). Dopisz polską nazwę do `aliases`, a karta postaci znajdzie czar także po niej.

**Sieć:** plugin łączy się z internetem tylko po kliknięciu „Wczytaj listę” lub „Pobierz” — z adresem źródła, który wpiszesz, i (przy włączonych obrazach) z adresami obrazów podanymi w danych tego źródła lub w polu „Adres obrazów 5etools”.

### Biblioteka 5etools

Ikona biblioteki na wstążce, komenda **„Biblioteka 5etools (wybierz książki)”** albo Ustawienia → **Otwórz bibliotekę…**. Pełne dane 5etools wskazujesz **raz**, potem tylko zaznaczasz książki, które posiadasz.

1. **Połącz źródło** — jedno z trzech:
   - **plik ZIP** (domyślnie, działa offline i na telefonie): wydanie źródeł 5etools (Releases repozytorium na GitHubie) albo ZIP modułu Plutonium do Foundry — oba zawierają cały folder `data/`. Ścieżka w vaulcie albo, na komputerze, dowolna ścieżka na dysku (nie trzeba kopiować pliku do vaulta). Przycisk „Wybierz plik…” na telefonie wczytuje ZIP do pamięci na czas sesji;
   - **folder**: rozpakowany 5etools albo sam `data/` (w vaulcie lub na dysku);
   - **adres online**: adres strony 5etools albo jej kopii — folder `data/` plugin znajdzie sam. Strona może blokować automatyczne pobieranie; wtedy użyj ZIP.
   - Opcjonalnie **adres obrazów** (URL albo folder `img/`) — potrzebny dla tokenów i ilustracji.
2. **Zaznacz książki** — pełne nazwy z `books.json`/`adventures.json`, grupy (podręczniki podstawowe, dodatki, settingi, przygody), edycja 2014/2024, wyszukiwarka, szybkie zestawy („Podstawowe 2024”, „Podstawowe 2014”, „Moje książki”). Przy zaimportowanej książce widać datę importu albo „jest nowsza wersja” (gdy zmieniła się wersja danych), a ikoną kosza usuniesz jej notatki — notatki z Twoimi dopiskami pod „Moje notatki” zostają.
3. **Opcje**: materiały, **ten sam wpis w kilku książkach** („tylko najnowsza wersja” — np. Fireball z PHB 2024 zamiast z 2014, gdy zaznaczysz obie książki — albo wszystkie wersje), **obrazy** (bez obrazów / tylko linki bez pobierania / tokeny potworów / wszystkie), statblock, co zrobić z istniejącymi notatkami.
4. **Podgląd** przed zapisem: ile notatek powstanie, ile zostanie zaktualizowanych lub pominiętych, ile starszych wersji pominięto, ile obrazów i ile mniej więcej MB, podział na książki.
5. **Import** z postępem i możliwością przerwania. Uwagi trafiają do notatki `Import 5etools — log.md` w folderze kompendium. **„Zaktualizuj moje książki”** pobiera ponownie wszystkie zaimportowane książki i podmienia tylko część wygenerowaną.

Co biblioteka bierze z danych 5etools: wpisy-kopie (`_copy`, ok. 1/5 potworów) z ich zmianami, także gdy kopiują z niezaznaczonej książki; czarowanie potworów (2014 jako cecha, 2024 jako akcja/akcja dodatkowa/reakcja); akcje legowiska i efekty regionalne; warianty magicznych przedmiotów (`magicvariants.json`, np. Flame Tongue, +1 Weapon); klasy czarów (`spells/sources.json`); KP, właściwości, mistrzostwo i wymagania broni i zbroi; opisy i obrazy z plików fluff. Etykiety ze znaczników 5etools zostają po angielsku, jak reszta treści.

### Kreator homebrew

Ustawienia → **Kreator homebrew** (Czar / Przedmiot / Potwór) albo komendy „Kreator homebrew: czar / przedmiot / potwór”.

- Formularz z polami dokładnie takimi jak w notatkach z importu; notatka powstaje tymi samymi funkcjami, więc **karta postaci, tracker inicjatywy, indeks kompendium i Dataview obsługują homebrew bez różnic**.
- **Podpowiedzi w polach** (szkoła, czas rzucania, zasięg, czas trwania, klasy, kategoria, rzadkość, rozmiar, typ, charakter, CR, źródło, obraz): wartości z SRD + wartości już obecne w Twoim kompendium — nazewnictwo zostaje spójne (np. „Evocation”, nie „evocation”).
- **Na podstawie:** wybierz istniejący wpis, a formularz się wypełni. Wpis z importu → powstaje jego wersja homebrew (Twoje źródło); własny wpis homebrew → edycja tej samej notatki (dopiski pod „Moje notatki” zostają).
- Wpis dostaje tag `kompendium/homebrew` i pole `homebrew: true`; źródło domyślne ustawisz w ustawieniach („Domyślne źródło homebrew”, np. nazwa kampanii).
- Potwory: cechy i akcje jako akapity „Nazwa. Opis”, PD liczą się z CR, blok statblock jak przy imporcie. Obraz: adres URL (pobierany do kompendium) albo plik z vaulta.

### Podpowiedzi w bloku `character`

Podczas pisania nazw pod `spells:`, `inventory:` i `attacks:` pojawia się lista czarów/przedmiotów z kompendium (z importu i homebrew) — z poziomem, szkołą, rzadkością i źródłem. Działa dla `- Nazwa`, `- name: Nazwa`, `name: Nazwa` pod pozycją listy i list w nawiasach (`spells: [Bless, Fir…]`). Gdy ta sama nazwa jest w kilku źródłach, wstawiany jest link do konkretnej notatki. Podpowiedzi wyłącza ta sama opcja co linkowanie z karty.

### Kompendium na karcie postaci

- Czary i przedmioty wpisane **samą nazwą** stają się linkami do notatek kompendium (wyłączysz to w ustawieniach).
- Brakujące pola czaru (poziom, szkoła, czas, zasięg, koncentracja, rytuał, obrażenia) uzupełniają się z kompendium — wystarczy `spells: [Fireball, Shield, Bless]`. Pola wpisane w karcie mają pierwszeństwo.
- **Ekwipunek** (`inventory`): linki do przedmiotów, ilość, waga z kompendium, łączna waga, checkboxy „Założony” i „Dostrojony”, licznik dostrojeń (maks. 3).
- W trackerze inicjatywy przycisk **„Dodaj potwora z kompendium”** wypełnia formularz (nazwa, premia do inicjatywy, HP z kości, KP); nazwa potwora w trackerze otwiera jego notatkę.

## Panele boczne (ikony na wstążce)

- **Karta postaci**: pokazuje przypiętą postać, a bez przypięcia — ostatnio otwartą notatkę z kartą. Pinezka w nagłówku przypina/odpina. Panel używa domyślnych sekcji z ustawień (pole `sheet` w bloku dotyczy tylko notatki).
- **Inicjatywa**: dodawanie postaci (wybór z listy), całej drużyny (`party: true`) i potworów (z HP z formuły, osobny rzut dla każdego). Rzut inicjatywy wszystkim lub tylko brakującym, ręczna edycja wyniku, poprzednia/następna tura, licznik rund, obrażenia i leczenie o wpisaną wartość. HP postaci zapisuje się w ich notatkach, więc karta i tracker zawsze pokazują to samo. Od 0.7.0 **obrażenia postaci najpierw zbijają PW tymczasowe** (widoczne jako `+5` przy PW), maksimum uwzględnia tymczasową zmianę, a leczenie nie przekracza maksimum. Stan walki przetrwa restart Obsidiana.

## Komendy

Pobierz materiały do kompendium · Biblioteka 5etools (wybierz książki) · Kreator homebrew: czar / przedmiot / potwór · Wstaw szablon karty postaci · Otwórz panel karty postaci · Otwórz tracker inicjatywy · Przypnij bieżącą postać do panelu · Krótki odpoczynek (bieżąca postać) · Długi odpoczynek (bieżąca postać) · Dodaj bieżącą postać do walki · Następna tura · Poprzednia tura · Przełącz ułatwienie/utrudnienie (ma znaczenie tylko przy włączonych rzutach)

## Gdzie są dane

- **Blok `character`** — stałe dane postaci (cechy, biegłości, lista czarów, ekwipunek, własne pola, `sheet`). Zmiana biegłości kropką albo flag ekwipunku zapisuje blok na nowo, więc formatowanie YAML może się ujednolicić (np. `{ str: 16 }` zamieni się na wcięty zapis).
- **Frontmatter notatki, klucz `cs`** — zmienny stan: `hp`, `temp_hp`, `temp_max_hp`, `slots_used`, `prepared`, `hit_dice_used`, `death`, `inspiration`, `conditions`, `coins`, `uses`, `custom`. Widać go też w Dataview.
- Zasada: **jedna postać = jedna notatka** (liczy się pierwszy blok `character`).

## Przykład

````markdown
```character
name: Mira z Doliny
race: Półelfka
class: Kleryczka
level: 3
party: true
ac: 16
hp: 24
hp_max: 24
hit_dice: 3d8
speed: 9 m
stats: { str: 10, dex: 12, con: 14, int: 10, wis: 16, cha: 13 }
saves: [wis, cha]
skills: [insight, medicine, religion]
attacks:
  - name: Buzdygan
    damage: 1d6
spellcasting:
  ability: wis
  slots: { 1: 4, 2: 2 }
spells:
  - name: Święty płomień
    level: 0
    damage: 1d8
  - name: "[[Leczenie ran]]"
    level: 1
    prepared: true
    damage: 1d8+3
  - name: Błogosławieństwo
    level: 1
    prepared: true
    concentration: true
  - Spiritual Weapon   # sama nazwa — reszta z kompendium
inventory:
  - name: Mace
    equipped: true
  - Shield
  - name: Potion of Healing
    qty: 2
features:
  - name: Ukierunkowanie boskości
    desc: Raz na krótki odpoczynek.
    uses: 1
    recharge: short
custom:
  - id: laska
    name: Łaska bogini
    type: counter
    max: 3
    recharge: long
```
````

### Pola

| Pole | Opis |
|---|---|
| `stats` | mapa `{str, dex, con, int, wis, cha}` albo lista 6 liczb w tej kolejności |
| `saves`, `skills`, `expertise` | biegłości (można też klikać kropki na karcie) |
| `initiative_bonus` | dodatkowa premia do inicjatywy |
| `hit_dice` | kości wytrzymałości, np. `3d8` (liczba i rodzaj kości do krótkiego odpoczynku); bez tego liczba = poziom |
| `party` | `true` — postać dodawana przyciskiem „Drużyna” w trackerze i w `cs` z `party: true` |
| `attacks[]` | `name`, `ability` (domyślnie str), `bonus` (liczba albo formuła), `proficient: false`, `damage`, `notes` |
| `spellcasting` | `ability`, `slots` (poziom: liczba slotów) i `recharge: short` dla slotów odnawianych krótkim odpoczynkiem |
| `spells[]` | sama nazwa albo obiekt: `name`, `level` (0 = sztuczka), `prepared`, `always`, `damage`, `school`, `time`, `range`, `concentration`, `ritual`, `notes` |
| `inventory[]` | sama nazwa albo obiekt: `name`, `qty`, `weight` (lb/szt., nadpisuje kompendium), `equipped`, `attuned`, `notes` |
| `features[]`, `feats[]` | sama nazwa albo obiekt: `name`, `desc`, `uses` (liczba albo formuła), `recharge: short\|long` |
| `custom[]` | własne pola: `id`, `name`, `type`, `max` (liczba albo formuła), `recharge: short\|long` (liczniki), `default` |
| `sheet` | `show`, `hide`, `layout`, `title` i filtry (`skills`, `spells`, `inventory`) |

Klucze umiejętności: `acrobatics, animal_handling, arcana, athletics, deception, history, insight, intimidation, investigation, medicine, nature, perception, performance, persuasion, religion, sleight_of_hand, stealth, survival`.

## Struktura kodu

| Plik | Co robi |
|---|---|
| `main.ts` | rejestracja bloków, paneli, komend, wstążki; ustawienia, tryb rzutów i odpoczynki (`shortRest`, `longRest`) |
| `src/blocks.ts` | blok danych `character` i blok widoku `cs` (bieżąca/inna postać, drużyna), zasady pokazywania imienia |
| `src/view-config.ts` | `show` / `hide` / `layout` / filtry / zestawy (bez zależności od Obsidiana) |
| `src/sections/` | rejestr sekcji i podpis z imieniem (`index.ts`), kontekst i klocki UI (`context.ts`), sekcje: `core.ts`, `magic.ts`, `gear.ts`, `text.ts` |
| `src/store.ts` | odczyt/zapis bloku `character` i stanu we frontmatterze |
| `src/rules.ts` | reguły 5e, PW z tymczasowym maksimum, odpoczynki (`applyShortRest`, `applyLongRest`), obrażenia z PW tymczasowymi, rzuty, biegłości, sloty, sortowanie inicjatywy — bez zależności od Obsidiana |
| `src/encounter.ts` | logika trackera inicjatywy |
| `src/views/*.ts` | panele boczne |
| `src/modals.ts` | wybór postaci, formularz potworów, okno krótkiego odpoczynku |
| `src/types.ts` | typy danych i domyślne ustawienia |
| `src/settings-tab.ts` | zakładka ustawień |
| `src/template.ts` | formuły `{{ }}`: zmienne postaci, parser bez `eval`, tekst i pola liczbowe — bez zależności od Obsidiana |
| `src/template-notes.ts` | formuły w notatkach (post-processor: `@Postać`, notatka postaci, podgląd z karty) i ściąga w kreatorze |
| `src/template-suggest.ts` | podpowiedzi po wpisaniu `{{` |
| `test/rest.test.ts`, `test/template.test.ts`, `test/fivetools.test.ts` | testy odpoczynków, PW, obrażeń, formuł i konwersji 5etools (`npm test`; `FIVETOOLS_DATA=<data/>` albo `FIVETOOLS_ZIP=<zip>` dodaje test na prawdziwych danych) |
| `src/compendium/fivetools-library.ts` | Biblioteka 5etools: katalog książek, plan importu, przedruki (bez zależności od Obsidiana) |
| `src/compendium/fivetools-copy.ts`, `fivetools-zip.ts` | wpisy `_copy` z trybami `_mod`; odczyt ZIP (`fflate`) — bez zależności od Obsidiana |
| `src/compendium/library-sources.ts`, `library-modal.ts` | źródła biblioteki (URL, vault, dysk, ZIP) i okno biblioteki |
| `src/compendium/common.ts` | wspólne typy i budowanie notatek (bez zależności od Obsidiana — testowalne w Node) |
| `src/compendium/open5e.ts`, `dnd5eapi.ts`, `fivetools.ts` | dostawcy źródeł i konwersja danych |
| `src/compendium/providers.ts` | sieć (`requestUrl`) i odczyt plików z vaulta |
| `src/compendium/writer.ts` | zapis notatek z zachowaniem dopisków użytkownika |
| `src/compendium/index.ts` | indeks kompendium (nazwy i aliasy → notatki) |
| `src/compendium/import-modal.ts` | okno pobierania |
| `src/compendium/homebrew.ts` | kreator homebrew: formularz ↔ wpis, podpowiedzi (bez zależności od Obsidiana) |
| `src/compendium/homebrew-modal.ts` | okno kreatora z polami z podpowiedziami |
| `src/compendium/completion.ts`, `editor-suggest.ts` | podpowiedzi nazw w bloku `character` |
