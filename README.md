# D&D Character Sheet — documentation (branch `wiki`)

Source of the documentation website: **https://aghon5304.github.io/ModuleBook/**

- Pages are Markdown files in [`wiki/`](wiki/README.md) — start with [wiki/README.md](wiki/README.md).
- Polish translation: `Page.pl.md` next to `Page.md` (served at `/pl/`; plugin `mkdocs-static-i18n`). A page without a translation falls back to English.
- [`wiki/Changelog.md`](wiki/Changelog.md) (+ `.pl.md`): one `## x.y.z` section per version — the Release workflow on `main` copies it into the release notes.
- Menu order: `nav` in [`mkdocs.yml`](mkdocs.yml).
- Every push to this branch rebuilds the site (`.github/workflows/docs.yml`).
- Preview locally: `pip install "mkdocs-material>=9,<10" "mkdocs-static-i18n>=1.2,<2"` → `mkdocs serve`.

The plugin's code lives on the [`main`](https://github.com/Aghon5304/ModuleBook/tree/main) branch.
