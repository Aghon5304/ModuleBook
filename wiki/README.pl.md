# D&D Character Sheet — dokumentacja

Jak korzystać z pluginu, strona po stronie. Pierwszy raz? Zacznij tutaj:

<div class="cs-start" markdown>

[**Instalacja**<br><small>Plugin w Twoim vaulcie</small>](Installation.md){ .md-button .md-button--primary }
[**Szybki start**<br><small>Od pustego vaulta do pierwszej walki</small>](Quick-start.md){ .md-button .md-button--primary }

</div>

<div class="cs-release" data-latest-release markdown>

**Najnowsza wersja:** [pobierz z GitHuba](https://github.com/Aghon5304/ModuleBook/releases/latest) — `main.js`, `manifest.json`, `styles.css`.

</div>

Interfejs pluginu jest po angielsku, dlatego nazwy przycisków, komend i ustawień podajemy w oryginale.

## Strony

| Strona | Co w niej jest |
|---|---|
| [Instalacja](Installation.md) | Instalacja pluginu w vaulcie |
| [Szybki start](Quick-start.md) | Historia od pustego vaulta do pierwszej walki — w pluginie także jako **Getting started guide** |
| [Karta postaci](Character-sheet.md) | Tworzenie postaci, edycja bez YAML-a, gra przy stole, odpoczynki |
| [Formuły](Formulas.md) | Formuły `{{ }}` — wartości, które rosną razem z postacią |
| [Układ karty](Sheet-layout.md) | Sekcje, zestawy, blok ` ```cs `, karta rozłożona na kilka notatek |
| [Panele i drużyna](Panels-and-party.md) | Panel boczny z postacią, przypinanie, tabela drużyny dla MG |
| [Kompendium](Compendium.md) | Import czarów, przedmiotów, potworów, pochodzeń, gatunków, atutów i klas; Biblioteka 5etools; homebrew |
| [Przeglądarka czarów](Spell-browser.md) | Wyszukiwanie i filtrowanie czarów, dodawanie ich do postaci |
| [Tracker inicjatywy](Initiative-tracker.md) | Prowadzenie walki ze wspólnymi PW |
| [Komendy](Commands.md) | Wszystkie komendy, ikony i pozycje menu |
| [Ustawienia](Settings.md) | Wszystkie opcje z zakładki ustawień |
| [Pola bloku character](Character-block-reference.md) | Wszystkie pola bloku ` ```character ` i zapisanego stanu |
| [Rozwiązywanie problemów](Troubleshooting.md) | Częste problemy i odpowiedzi |
| [Lista zmian](Changelog.md) | Co nowego w każdej wersji |

## Pomysł w jednym akapicie

Karta działa jak **papierowa**: kośćmi rzucasz przy stole, a wyniki zapisujesz na karcie — wpisujesz PW, odhaczasz sloty czarów, kości wytrzymałości, użycia zdolności i rzuty przeciw śmierci. Modyfikatory, premię z biegłości, rzuty obronne, umiejętności, pasywną Percepcję, ST czarów i premię do ataku czarem plugin liczy sam. Każda postać mieszka w **jednej notatce**: stałe dane w bloku ` ```character `, zmienny stan (PW, sloty, monety…) we frontmatterze notatki pod kluczem `cs`. Karta jest **modułowa**: wybierasz, które sekcje pokazać, część ukrywasz albo rozkładasz je na jedną lub kilka notatek.

## Co potrafi plugin

- **Karta postaci** w notatce, edytowana formularzem (bez YAML-a) — [Karta postaci](Character-sheet.md)
- **Formuły** w rodzaju `1d8{{+mod.wis}}` albo `{{scale(level, 1:1, 5:2)}}d10` — [Formuły](Formulas.md)
- **Modułowy układ** — sekcje, zestawy, tryb kompaktowy — [Układ karty](Sheet-layout.md)
- **Kompendium** czarów, przedmiotów, potworów, pochodzeń, gatunków, atutów i klas z Open5e, D&D 5e API, Twoich książek z 5etools albo homebrew — [Kompendium](Compendium.md)
- **Przeglądarka czarów** w panelu bocznym, z filtrami — [Przeglądarka czarów](Spell-browser.md)
- **Tracker inicjatywy** ze wspólnymi PW z kartami — [Tracker inicjatywy](Initiative-tracker.md)
- **Panel boczny i tabela drużyny** dla MG — [Panele i drużyna](Panels-and-party.md)

---

*Dokumentacja opisuje najnowszą wersję — jej numer widać na karcie u góry tej strony. Zmiany w kolejnych wersjach: [Lista zmian](Changelog.md).*
