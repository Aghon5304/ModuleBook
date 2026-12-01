# Szybki start — od pustego vaulta do pierwszej walki

[← Strona główna](README.md)

Prześledź drogę Miry, kleryczki 3. poziomu, od zera do pierwszej walki. Każdy krok mówi, co robisz; **More details** rozwija dodatkowe wskazówki, a linki **Więcej** prowadzą do pełnych stron.

Ta sama historia jest wbudowana w plugin: uruchom **Getting started guide** (albo **Settings → Getting started → Open guide**, albo link w pustym panelu postaci). Tam każdy krok się rozwija, ma **More details** i przyciski, które wykonują krok za Ciebie.

- [1. Zdobądź czary i przedmioty](#1-zdobądź-czary-i-przedmioty)
- [2. Utwórz postać](#2-utwórz-postać)
- [3. Wypełnij kartę](#3-wypełnij-kartę)
- [4. Dodaj czary i ekwipunek](#4-dodaj-czary-i-ekwipunek)
- [5. Ułóż kartę](#5-ułóż-kartę)
- [6. Miej kartę pod ręką](#6-miej-kartę-pod-ręką)
- [7. Zagraj sesję](#7-zagraj-sesję)
- [8. Poprowadź walkę (MG)](#8-poprowadź-walkę-mg)
- [9. Zobacz całą drużynę (MG)](#9-zobacz-całą-drużynę-mg)

## 1. Zdobądź czary i przedmioty

*Chcesz wybierać z prawdziwych czarów i przedmiotów, zamiast przepisywać każdy opis.*

1. Paleta komend (`Ctrl/Cmd + P`) → **Import compendium content**.
2. Źródło **Open5e** → **Load list** (darmowe SRD jest już zaznaczone) → **Import**.
3. Notatki pojawią się w folderze kompendium (domyślnie `Assets/5etools`).

<details class="cs-more" markdown>
<summary>More details</summary>

- To krok opcjonalny — karta działa i bez niego, ale wtedy czary i przedmioty są tylko nazwami.
- Tylko jeden wpis: **Import single entries** znajduje po nazwie czar, przedmiot, potwora, pochodzenie, gatunek, atut albo klasę.
- Masz książki? **5etools Library (choose books)** importuje całe książki z danych 5etools, które wskażesz.
- Własne treści: **Homebrew creator: spell / item / monster** — zapis w tym samym formacie co importowane notatki.
- Własne notatki pisz pod **My notes** w dowolnym wpisie — ponowny import z **Update** je zachowa.
- Plugin łączy się z siecią tylko po kliknięciu **Load list**, **Search**, **Preview**, **Import** albo **Connect**.

</details>
Więcej: [Kompendium](Compendium.md)

## 2. Utwórz postać

*Tworzysz Mirę i chcesz mieć jej kartę we własnej notatce.*

1. Kliknij folder w eksploratorze plików prawym przyciskiem → **New character** (albo komenda **New character (blank sheet in a new note)**).
2. Wpisz imię, klasę i poziom → **Create**.
3. Otwiera się notatka z kartą na górze i danymi pod **Data**. Kość wytrzymałości, PW, cecha czarowania i sloty czarów są już ustawione na podstawie klasy i poziomu.

<details class="cs-more" markdown>
<summary>More details</summary>

- **Jedna postać = jedna notatka.** Dane są w bloku ` ```character `, a to, co zmienia się w grze (PW, sloty, monety…), we frontmatterze notatki pod `cs`.
- Masz już notatkę dla postaci? Prawy przycisk w edytorze → **Insert new character here…**.
- Chcesz zobaczyć gotowy przykład? **Insert example character (Mira, cleric)**.

</details>
Więcej: [Tworzenie postaci](Character-sheet.md#tworzenie-postaci)

## 3. Wypełnij kartę

*Karta jest pusta — chcesz wpisać atrybuty, KP i PW bez dotykania YAML-a.*

1. **⋯** w nagłówku karty → **Edit character**.
2. Uzupełnij atrybuty (**−/+**), rzuty obronne, KP, maks. PW, szybkość, ataki, zdolności, biegłości.
3. **Save** (albo **Cancel**).
4. Na karcie kliknij kropkę przy umiejętności, żeby zaznaczyć biegłość: ○ → ● → ◆ (ekspertyza).

<details class="cs-more" markdown>
<summary>More details</summary>

- Modyfikatory, premię z biegłości, rzuty obronne, umiejętności, pasywną Percepcję, ST czarów i premię do ataku czarem plugin liczy sam.
- Wartości mogą rosnąć razem z postacią: `1d8{{+mod.wis}}` albo `{{scale(level, 1:1, 5:2)}}d10` — zobacz [Formuły](Formulas.md).
- Wolisz YAML? Edytuj blok ` ```character ` ręcznie — zapis z formularza zachowuje komentarze i formatowanie.

</details>
Więcej: [Edycja bez YAML-a](Character-sheet.md#edycja-bez-yaml-a) · [Formuły](Formulas.md) · [Pola bloku character](Character-block-reference.md)

## 4. Dodaj czary i ekwipunek

*Mira potrzebuje swoich modlitw i buzdyganu.*

1. Spells → **+ Add spell**; Inventory → **+ Add item** — wyszukaj i kliknij.
2. Albo **Browse spells** pod listą czarów: filtruj po poziomie, klasie, szkole… i kliknij **+**.
3. Zaznacz pole przy czarze, żeby go przygotować; **Prepared only** chowa resztę.

<details class="cs-more" markdown>
<summary>More details</summary>

- Nazwy znalezione w kompendium stają się linkami; poziom, szkoła, obrażenia czy waga uzupełniają się z notatki.
- Menu **⋯** przy każdym wierszu (albo prawy przycisk): usuń (z **Undo**), **Quantity +1 / −1**, **Add as attack** dla broni, **Always prepared** dla czarów.
- Gdy piszesz w bloku pod `spells:`, `inventory:` albo `attacks:`, edytor podpowiada nazwy z kompendium.

</details>
Więcej: [Przeglądarka czarów](Spell-browser.md) · [Szybkie akcje](Character-sheet.md#szybkie-akcje-menu-)

## 5. Ułóż kartę

*W notatce z sesji chcesz mieć tylko PW i ataki, a pełną kartę w notatce Miry.*

1. W notatce z sesji: prawy przycisk → **Insert character sheet view** (wybierz Mirę) albo **Insert preset view…** → `fight`.
2. Które sekcje pokazuje pełna karta: **Settings → Character sheet → Default sections**.
3. Własny zestaw: **Settings → Section presets** → **+**.

<details class="cs-more" markdown>
<summary>More details</summary>

- Blok ` ```cs ` pokazuje wybrane sekcje w dowolnym miejscu: `show`, `hide`, `layout: compact`, filtry w rodzaju `spells: { prepared_only: true }`.
- Własne pola (liczniki, liczby, tekst) można pokazać osobno jako `custom.<id>`.

</details>

Więcej: [Układ karty](Sheet-layout.md)

## 6. Miej kartę pod ręką

*Pisząc notatki z sesji, chcesz mieć kartę Miry z boku.*

1. Ikona **postaci** na lewym pasku (albo **Open character sheet panel**).
2. **⇅** obok imienia przełącza postać; **pinezka** przypina ją na stałe.

<details class="cs-more" markdown>
<summary>More details</summary>

- Ikony na pasku można schować w **Settings → Ribbon icons** — komendy dalej działają.
- Gdy postać jest przypięta, wybór innej przez **⇅** przenosi na nią przypięcie.

</details>

Więcej: [Panele i drużyna](Panels-and-party.md)

## 7. Zagraj sesję

*Mira obrywa, rzuca czary i potrzebuje odpoczynku.*

1. Wpisuj PW i tymczasowe PW w pola.
2. Klikaj kratki slotów czarów, kości wytrzymałości, użyć zdolności i rzutów przeciw śmierci; wpisuj stany i monety.
3. **⋯** → **Short rest** (wydane kości wytrzymałości, odzyskane PW) albo **Long rest** (z **Undo**).

<details class="cs-more" markdown>
<summary>More details</summary>

- Karta nie rzuca kośćmi — rzucasz przy stole i zapisujesz wynik.
- Wszystko, co zmieniasz, zapisuje się we frontmatterze notatki pod `cs`; **Settings → Hide sheet state in note properties** chowa to w panelu Properties.

</details>
Więcej: [Przy stole](Character-sheet.md#przy-stole) · [Odpoczynki](Character-sheet.md#odpoczynki)

## 8. Poprowadź walkę (MG)

*Zasadzka goblinów — kolejność inicjatywy i PW wszystkich w jednym miejscu.*

1. Ikona **mieczy** (albo **Open initiative tracker**).
2. **Add party (characters with party: true)** albo **Add character**, potem **Add monster from compendium**.
3. Ikona **kości** rzuca inicjatywę za wszystkich; **Next turn** przechodzi dalej; wpisz obrażenia albo leczenie i kliknij **−** / **+**.

<details class="cs-more" markdown>
<summary>More details</summary>

- Członków drużyny zaznaczasz w **Edit character → Header → Party member**.
- PW są wspólne: karta, tabela drużyny i tracker zawsze pokazują tę samą wartość.
- **Next turn** / **Previous turn** to też komendy — przypisz im skróty klawiszowe.

</details>
Więcej: [Tracker inicjatywy](Initiative-tracker.md)

## 9. Zobacz całą drużynę (MG)

*KP, PW i pasywna Percepcja każdego gracza w notatce kampanii.*

1. Prawy przycisk w dowolnej notatce → **Insert preset view…** → `party`.

<details class="cs-more" markdown>
<summary>More details</summary>

- Tabela pokazuje każdą postać z `party: true`; użyj `characters: ["[[Mira]]", …]`, żeby wybrać je samodzielnie.
- Kolumny pochodzą z zestawu `party` — zmienisz je w **Settings → Section presets**.

</details>

Więcej: [Tabela drużyny](Panels-and-party.md#tabela-drużyny-dla-mg)

Dalej: [Karta postaci](Character-sheet.md)
