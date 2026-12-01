# Rozwiązywanie problemów

[← Strona główna](README.md)

| Problem | Odpowiedź |
|---|---|
| **Widzę tekst zamiast karty** | Wyjdź kursorem z bloku ` ```character ` albo przełącz się na widok czytania. |
| **„YAML error in the character sheet”** | Sprawdź wcięcia (spacje, nie tabulatory) i dwukropki. Wartość zaczynającą się od `{{` weź w cudzysłów. |
| **„Unknown section or preset”** | Literówka w `show`/`hide` — komunikat podaje dostępne nazwy. Zobacz [Układ karty](Sheet-layout.md). |
| **Nad notatką postaci pojawia się panel „Properties”** | To zapisany stan gry (PW, sloty, monety). Domyślnie jest ukryty; zobacz **Hide sheet state in note properties** w [Ustawieniach](Settings.md). |
| **Pasek „Editing” nie znika** | Postać jest w trybie edycji. Kliknij **Save** albo **Cancel**. Zamknięcie notatki zachowuje szkic do tego czasu; znika po zamknięciu Obsidiana. |
| **Czar albo przedmiot nie zamienia się w link** | Sprawdź pisownię albo dopisz nazwę do `aliases` w jego notatce. Kompendium musi być w folderze z ustawień, a **Link compendium entries** musi być włączone. Ikona odświeżania w **Compendium contents** skanuje folder ponownie. |
| **Formuła świeci na czerwono** | Nieznana zmienna albo błąd składni — najedź na nią, żeby zobaczyć komunikat. Zobacz [Formuły](Formulas.md). |
| **Biblioteka 5etools nie łączy się z adresem online** | Strona może blokować automatyczne pobieranie. Użyj pliku ZIP. |
| **Brak obrazów po imporcie z 5etools** | Sprawdź **adres obrazów** (Library → **Change source**). Po poprawce zaimportuj książki ponownie przez **Update my books**. |
| **D&D Beyond** | Nieobsługiwane — nie ma publicznego API. |
| **Gdzie są moje dane?** | Stałe dane w bloku ` ```character `, stan gry we frontmatterze pod `cs`. Jedno i drugie zostaje w Twojej notatce. Zobacz [Pola bloku character](Character-block-reference.md). |
| **Notatki ze starszych wersji** (polskie znaczniki i nagłówki) | Dalej działają; **Update** zamienia je na obecny format. |
| **Jak zaktualizować plugin?** | Pobierz trzy pliki z [najnowszej wersji](https://github.com/Aghon5304/ModuleBook/releases/latest) i podmień je w `.obsidian/plugins/dnd-character-sheet/` — zobacz [Instalacja](Installation.md#aktualizacja). |
