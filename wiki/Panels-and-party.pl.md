# Panele i drużyna

[← Strona główna](README.md)

## Panel karty postaci

Otwierasz go ikoną **postaci** na lewym pasku (można ją schować w [Ustawieniach](Settings.md)) albo komendą **Open character sheet panel**.

- Pokazuje **ostatnio otwartą postać**.
- Przycisk **⇅** obok imienia (**Switch character**) wyświetla wszystkie postacie z vaulta — wybierz jedną, żeby ją pokazać, albo **New character…**. Bez przypięcia wybrana postać zostaje do otwarcia innej notatki; przy przypięciu przypięcie przechodzi na wybraną postać.
- **Pinezka** trzyma wybraną postać w panelu — przydatne, gdy grasz i jednocześnie piszesz notatki z sesji. Przypiąć możesz też komendą **Pin current character to the panel**.
- Gdy nie ma jeszcze żadnej postaci, panel proponuje **+ New character** i link do **przewodnika na start** (getting started guide).

## Tabela drużyny dla MG

W dowolnej notatce:

````markdown
```cs
party: true            # albo characters: ["[[Mira]]", "[[Thorin]]"]
show: party            # kolumny z zestawu „party” w ustawieniach
```
````

Szybciej: prawy przycisk w edytorze → **Insert preset view…** → `party`.

- `party: true` pokazuje każdą postać, której blok ma `party: true` (ustawisz to w **Edit character → Header → party member**).
- `characters:` pokazuje zamiast tego wskazane postacie.
- Kolumny pochodzą z zestawu `party` (domyślnie: nagłówek, KP, PW, pasywna Percepcja, stany) — zmienisz je w [Ustawieniach](Settings.md) albo przez `show:`.
- PW i reszta są na żywo: zmień je w tabeli, na karcie albo w [trackerze inicjatywy](Initiative-tracker.md), a każde miejsce się zaktualizuje.

Zobacz też: [Układ karty](Sheet-layout.md), [Przeglądarka czarów](Spell-browser.md) (kolejny panel boczny).
