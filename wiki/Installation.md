# Installation

[← Wiki home](README.md)

1. Download `main.js`, `manifest.json` and `styles.css` from the **[latest release](https://github.com/Aghon5304/ModuleBook/releases/latest)** (or [build them yourself](#building-from-source)).
2. In your vault, create the folder `.obsidian/plugins/dnd-character-sheet/`.
3. Copy the three files into it.
4. In Obsidian: **Settings → Community plugins** → enable **D&D Character Sheet**.

Requires Obsidian **1.7.2** or newer. Works on **desktop and mobile**.

## Updating

1. Download `main.js`, `manifest.json` and `styles.css` from the **[latest release](https://github.com/Aghon5304/ModuleBook/releases/latest)**.
2. Replace the old files in `.obsidian/plugins/dnd-character-sheet/` (overwrite them).
3. Reload the plugin: **Settings → Community plugins** → turn **D&D Character Sheet** off and on again (or restart Obsidian).

Your characters and settings stay: characters live in your notes, settings in `data.json` in the same plugin folder — don't delete that file. What's new: [Changelog](Changelog.md).

## Building from source

```bash
npm install
npm run build     # type check + production build → main.js
```

Then copy the three files as above. For development, `npm run dev` rebuilds on every change — use a separate test vault, ideally with the Hot-Reload plugin.

## Network access

The plugin goes online **only** when you click **Load list**, **Search**, **Preview**, **Import** or **Connect** — and only to the address shown. Nothing is downloaded in the background.

Next: [Quick start](Quick-start.md)
