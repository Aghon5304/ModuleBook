# Installation

[← Wiki home](Home.md)

1. In your vault, create the folder `.obsidian/plugins/dnd-character-sheet/`.
2. Copy `main.js`, `manifest.json` and `styles.css` into it.
3. In Obsidian: **Settings → Community plugins** → enable **D&D Character Sheet**.

Requires Obsidian **1.7.2** or newer. Works on **desktop and mobile**.

## Building from source

```bash
npm install
npm run build     # type check + production build → main.js
```

Then copy the three files as above. For development, `npm run dev` rebuilds on every change — use a separate test vault, ideally with the Hot-Reload plugin.

## Network access

The plugin goes online **only** when you click **Load list**, **Search**, **Preview**, **Import** or **Connect** — and only to the address shown. Nothing is downloaded in the background.

Next: [Quick start](Quick-start.md)
