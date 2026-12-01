# Compendium

[← Wiki home](README.md)

- [How it works](#how-it-works)
- [Free content (SRD)](#free-content-srd)
- [Your books from 5etools — the 5etools Library](#your-books-from-5etools--the-5etools-library)
- [Single entries](#single-entries)
- [Your own JSON files](#your-own-json-files)
- [Homebrew](#homebrew)
- [Your notes in the compendium](#your-notes-in-the-compendium)

## How it works

Every spell, item, monster, background, species, feat and class is a **separate note** in the compendium folder (default `Assets/5etools`, subfolders `Spells`, `Items`, `Monsters`, `Backgrounds`, `Species`, `Feats`, `Classes`). The character sheet, editor suggestions, the [spell browser](Spell-browser.md) and the [initiative tracker](Initiative-tracker.md) use them automatically.

| Source | What | Where from |
|---|---|---|
| Open5e | SRD 5.1 and 5.2 + openly licensed content from other publishers | online, works out of the box |
| D&D 5e API | SRD 5.1 (2014 rules) | online, works out of the box |
| 5etools data | your books | a ZIP, folder or address you point to |
| JSON files | homebrew in 5etools format, Open5e / D&D 5e API exports | vault paths or URLs |
| Homebrew creator | your own spells, items, monsters | a form |

D&D Beyond is **not supported** — it has no public API.

## Free content (SRD)

Command **Import compendium content** (or **Settings → Import content…**):

1. **Source:** *Open5e* or *D&D 5e API*.
2. **Content:** spells, items, monsters.
3. **Load list** and select documents.
4. **Import** — at the end you see how many notes were created, updated and skipped.

## Your books from 5etools — the 5etools Library

> 5etools data contains content from paid books. Only import books you own.

Open it with the **library** icon in the left ribbon, the **5etools Library (choose books)** command, or from the settings. You point to the data **only once**.

**Step 1 — where to get the data.** The 5etools site loads files from its `data/` folder. You can get that folder as:
- a **ZIP** of a release of the 5etools source repository on GitHub,
- the **ZIP of the Plutonium module** for Foundry VTT (it contains the full `data/` folder),
- or the **site address** (it may block automated downloads — use a ZIP then).

**Step 2 — connect.** Choose *ZIP file*, *Folder* or *Online address* and click **Connect**.
- On desktop, the ZIP or folder can be anywhere on your disk — paste the path or click **Choose file…**. No need to copy it into the vault.
- On mobile, **Choose file…** loads the ZIP for the current session (choose it again for the next update) — or keep the ZIP in your vault.
- The **image address** is optional — without it notes get no tokens or illustrations. The site address is enough (e.g. `https://…/` — the plugin adds `img/`); with an online source the field can stay empty. An example image address is shown below the field so you can check it in a browser.

**Step 3 — tick your books.** Books show full names and are grouped (core rulebooks, supplements, campaign settings, adventures). Helpers:
- a search box and a **2024 rules / 2014 rules** filter,
- quick picks: **Core 2024**, **Core 2014**, **My books**.

**Step 4 — options.**
- **Same entry in several books:** with *Newest version only*, ticking both PHB 2014 and 2024 gives one Fireball (the 2024 one).
- **Images:** no images · links only (no downloads, needs internet) · monster tokens · everything.
- **Notes that already exist:** skip or update.

**Step 5 — preview and import.** **Next: preview** shows how many notes will be created, how many images (roughly how many MB), and how many older versions were skipped. **Import** writes the notes; warnings go to the `5etools import log.md` note.

**Later:**
- each imported book shows its import date or **newer data available**,
- **Update my books** imports them again (your own notes stay),
- the **trash** icon deletes a book's notes — except the ones you wrote something in,
- **Change source** points the library to different data.

## Single entries

Just the one spell, item or class you need. Command **Import single entries** (or **Settings → Import single…**, or the download icon in the spell browser):

1. **Source:** *5etools data* (the data connected in the 5etools Library — no books need to be imported) or *Open5e* (online).
2. **Type:** spells, items, monsters, backgrounds, species (races), feats or classes.
3. **Search** by name. With 5etools the list filters as you type (*Only my books*, *Hide older versions*, *2024 / 2014 rules*); with Open5e click **Search**.
4. Click a name to **preview** the note, tick what you want and click **Import**. A ✓ next to a name means it's already in your compendium — importing again updates it and keeps your notes.

What these types contain:

| Type | Contents |
|---|---|
| Background | ability scores, feat, skill and tool proficiencies, equipment (frontmatter: `skills`, `feat`, `abilities`) |
| Species | size, speed, darkvision, traits; 5etools subraces become their own entries, e.g. *Elf (High)* (alias *High Elf*), with the race's traits included |
| Feat | category (Origin, General, Fighting Style, Epic Boon), prerequisite, repeatable |
| Class | hit die, saving throws, proficiencies, starting equipment, the class table (proficiency bonus, features, spell slots and other columns), features by level, subclasses with their features. By default only subclasses from the class's book and your books — switch on *Subclasses from all sources* for all of them |

On the sheet, `race`, `class` and `background` link to these notes.

## Your own JSON files

**Import compendium content** → source **JSON files**: enter vault paths or URLs, one per line. The format is detected automatically — 5etools (including homebrew and fluff files with images), Open5e and D&D 5e API exports.

## Homebrew

Commands **Homebrew creator: spell / item / monster** (or the buttons in the settings):

1. Fill in the form — fields suggest values from the SRD and your compendium (schools, casting times, rarities, monster types…).
2. **Based on** fills the form from an existing entry — make your own version of a book spell, or edit your homebrew.
3. Save. The entry works on the sheet and in the tracker like imported ones.

The **source** field is pre-filled from **Settings → Default homebrew source** (e.g. your campaign name). The creator currently supports spells, items and monsters.

## Your notes in the compendium

- Write anything under the **My notes** heading — updates never touch it. Don't delete the `%% compendium:start %%` and `%% compendium:end %%` markers.
- Add another name in `aliases` (e.g. `aliases: [Fireball, Kula ognia]`) and the sheet finds the spell by it too.
- The same name from two sources gives two notes, e.g. `Fireball.md` and `Fireball (XPHB).md`.
- Monsters can get a statblock for the **Fantasy Statblocks** plugin (setting **Statblock for monsters**).
- Notes from older plugin versions (Polish markers and headings) keep working; **Update** converts them.

Compendium settings (folder, images, overwrite, linking): [Settings](Settings.md).
