# Instalacja

[← Strona główna](README.md)

1. Pobierz `main.js`, `manifest.json` i `styles.css` z **[najnowszej wersji](https://github.com/Aghon5304/ModuleBook/releases/latest)** (albo [zbuduj je sam](#budowanie-ze-źródeł)).
2. W vaulcie utwórz folder `.obsidian/plugins/dnd-character-sheet/`.
3. Skopiuj do niego te trzy pliki.
4. W Obsidianie: **Settings → Community plugins** → włącz **D&D Character Sheet**.

Wymaga Obsidiana **1.7.2** lub nowszego. Działa na **komputerze i telefonie**.

## Aktualizacja

1. Pobierz `main.js`, `manifest.json` i `styles.css` z **[najnowszej wersji](https://github.com/Aghon5304/ModuleBook/releases/latest)**.
2. Podmień stare pliki w `.obsidian/plugins/dnd-character-sheet/` (nadpisz je).
3. Przeładuj plugin: **Settings → Community plugins** → wyłącz i włącz **D&D Character Sheet** (albo uruchom Obsidiana ponownie).

Postacie i ustawienia zostają: postacie są w Twoich notatkach, ustawienia w pliku `data.json` w tym samym folderze pluginu — nie usuwaj go. Co nowego: [Lista zmian](Changelog.md).

## Budowanie ze źródeł

```bash
npm install
npm run build     # sprawdzenie typów + build produkcyjny → main.js
```

Potem skopiuj trzy pliki jak wyżej. Przy pracy nad kodem `npm run dev` buduje plugin po każdej zmianie — używaj osobnego, testowego vaulta, najlepiej z pluginem Hot-Reload.

## Dostęp do sieci

Plugin łączy się z siecią **tylko** po kliknięciu **Load list**, **Search**, **Preview**, **Import** albo **Connect** — i tylko z pokazanym adresem. Nic nie jest pobierane w tle.

Dalej: [Szybki start](Quick-start.md)
