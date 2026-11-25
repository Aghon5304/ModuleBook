# D&D Character Sheet — an Obsidian plugin

A D&D 5e character sheet right inside your notes that works like a paper one: you write in HP, tick off spell slots and feature uses, and modifiers, DCs and skills calculate themselves. Plus:

- a **compendium** of spells, items, monsters, backgrounds, species, feats and classes — from free sources (SRD), from your 5etools books, or your own homebrew; whole books at once or single entries,
- a **spell browser** with filters (level, school, class — also your character's class, ritual, concentration, casting time, source…),
- an **initiative tracker** for combat that shares HP with the character sheets,
- a **side panel** with your character sheet and a **party table** for the GM.

Contents: [Installation](#1-installation) · [Quick start](#2-quick-start) · [Compendium](#3-compendium) · [Character sheet](#4-character-sheet) · [Combat](#5-combat) · [Party and side panel](#6-party-and-side-panel) · [Settings](#7-settings) · [Cheat sheet](#8-cheat-sheet-character-block-fields) · [Troubleshooting](#9-troubleshooting)

---

## 1. Installation

1. In your vault, create the folder `.obsidian/plugins/dnd-character-sheet/`.
2. Copy `main.js`, `manifest.json` and `styles.css` into it.
3. In Obsidian: **Settings → Community plugins** → enable **D&D Character Sheet**.

Requires Obsidian 1.7.2 or newer. Works on desktop and mobile.

---

## 2. Quick start

1. **Get free spells and items:** command palette (`Ctrl/Cmd + P`) → **Import compendium content** → source **Open5e** → **Load list** (the SRD is already selected) → **Import**.
2. **Create a character:** command **New character** (or the **+ New character** button in the empty character panel) → enter a name, class and level → a note is created with the sheet at the top (a short `cs` block) and the character data at the bottom under **Data**.
3. **See the sheet:** it is shown right away; the YAML under **Data** only needs touching if you want to edit it by hand.
4. **Fill in the data:** open the **⋯** menu in the sheet header and choose **Edit character** (or click **Edit character** on an empty sheet), fill in ability scores, AC, HP, attacks and features, and click **Save**. Add spells and items with **+ Add spell** and **+ Add item**.
5. **Play:** type in HP, tick off slots and features, use **Short rest / Long rest** and **Add to combat** from the **⋯** menu in the sheet header.

---

## 3. Compendium

Every spell, item, monster, background, species, feat and class is a separate note in the compendium folder (by default `Assets/5etools`, with subfolders `Spells`, `Items`, `Monsters`, `Backgrounds`, `Species`, `Feats`, `Classes`). The character sheet, editor suggestions, the spell browser and the initiative tracker use them automatically.

### 3.1. Free content (SRD)

Command **Import compendium content** (or Settings → **Import content…**):

1. **Source:** *Open5e* (SRD 5.1 and 5.2 + openly licensed content from other publishers) or *D&D 5e API* (2014 SRD).
2. **Content:** spells, items, monsters.
3. **Load list** and select documents.
4. **Import** — at the end you see how many notes were created, updated and skipped.

### 3.2. Your books from 5etools — the 5etools Library

> 5etools data contains content from paid books. Only import books you own.

Open it with the **library** icon in the left ribbon, the **5etools Library (choose books)** command, or from the settings. You point to the data **only once**.

**Step 1 — where to get the data.** The 5etools site is an app that loads files from its `data/` folder. You can get that folder as:
- a **ZIP file** of a release (Releases) of the 5etools source repository on GitHub,
- the **ZIP of the Plutonium module** for Foundry VTT — it contains the full `data/` folder,
- or by entering the **site address** (it may block automated downloads — use a ZIP then).

**Step 2 — connect.** Choose *ZIP file*, *Folder* or *Online address* and click **Connect**.
- On desktop, the ZIP or folder can be anywhere on your disk — paste the path or click **Choose file…**. No need to copy it into the vault.
- On mobile, **Choose file…** loads the ZIP for the current session (choose it again for the next update) — or keep the ZIP in your vault.
- The **image address** is optional — without it, notes get no tokens or illustrations. The site address is enough (e.g. `https://…/` — the plugin adds `img/`), and with an online source the field can stay empty. Below the field you see an example image address that should open in a browser.

**Step 3 — tick your books.** Books show their full names and are grouped (core rulebooks, supplements, campaign settings, adventures). To help you:
- a search box and a **2024 rules / 2014 rules** filter,
- quick picks: **Core 2024**, **Core 2014**, **My books**.

**Step 4 — options.**
- **Same entry in several books:** with *Newest version only*, ticking both PHB 2014 and 2024 gives you one Fireball (the 2024 one).
- **Images:** no images · links only (no downloads, needs internet) · monster tokens · everything.
- **Notes that already exist:** skip or update.

**Step 5 — preview and import.** **Next: preview** shows how many notes will be created, how many images (and roughly how many MB), and how many older versions were skipped. **Import** writes the notes; any warnings go to the `5etools import log.md` note.

**Later:**
- each imported book shows its import date or **newer data available**,
- **Update my books** imports them again (your own notes stay),
- the **trash** icon deletes a book's notes — except the ones you wrote something in.

### 3.3. Single entries — just the one spell, item or class you need

Command **Import single entries** (or Settings → **Import single…**, or the download icon in the spell browser) — nothing is imported in bulk:

1. **Source:** *5etools data* (the data you connected once in the 5etools Library — you don't have to import any books there) or *Open5e* (online, open content).
2. **Type:** spells, items, monsters, **backgrounds**, **species (races)**, **feats** or **classes**.
3. **Search** by name. With 5etools the list filters as you type (*Only my books*, *Hide older versions*, *2024 / 2014 rules*); with Open5e click **Search**.
4. Click a name to **preview** the note, tick what you want and click **Import**. A ✓ next to a name means it's already in your compendium — importing again updates it and keeps your notes.

What the new types contain:
- **Background:** ability scores, feat, skill and tool proficiencies, equipment (frontmatter: `skills`, `feat`, `abilities`).
- **Species:** size, speed, darkvision, traits. 5etools subraces become their own entries, e.g. *Elf (High)* (alias *High Elf*), with the race's traits included.
- **Feat:** category (Origin, General, Fighting Style, Epic Boon), prerequisite, repeatable.
- **Class:** hit die, saving throws, proficiencies, starting equipment, the class table (proficiency bonus, features, spell slots and other columns), features by level and subclasses with their features. By default only subclasses from the class's book and your books — switch on *Subclasses from all sources* to get every one.

On the sheet, `race`, `class` and `background` link to these notes (hover to preview).

### 3.4. Your own JSON files

Single files (e.g. homebrew in the 5etools format or an Open5e export) can be imported with **Import compendium content** → source **JSON files**: enter vault paths or URLs, one per line. The format is detected automatically.

### 3.5. Homebrew

Commands **Homebrew creator: spell / item / monster** (or the buttons in the settings):

1. Fill in the form — the fields suggest values from the SRD and your compendium (schools, casting times, rarities, monster types…).
2. **Based on** fills the form from an existing entry — this is how you make your own version of a book spell or edit your homebrew.
3. Save. The entry works on the character sheet and in the tracker just like imported ones.

### 3.6. Your notes in the compendium

- Write anything under the **My notes** heading — updates never touch it. Just don't delete the `%% compendium:start %%` and `%% compendium:end %%` markers.
- Add another name in `aliases` (e.g. `aliases: [Fireball, Kula ognia]`) and the sheet finds the spell by it too.
- The same name from two sources gives two notes, e.g. `Fireball.md` and `Fireball (XPHB).md`.
- Monsters can get a statblock for the **Fantasy Statblocks** plugin (an import option).

---

## 4. Character sheet

### 4.1. Creating a character

**One character = one note.** There are three ways to start:

- **New character (blank sheet in a new note)** — enter a name, class and level, and the sheet picks the Hit Die, HP, spellcasting ability and spell slots for you,
- **Insert blank character sheet** — in the note that is already open (the name comes from the note title),
- **Insert example character (Mira, cleric)** — a filled-in character to see how the sheet works.

Then click **Edit** on the sheet (see [Editing](#42-editing-without-yaml)) — or, if you prefer, change the values in the block directly. A short filled-in character looks like this:

````markdown
```character
name: Mira of the Vale
class: Cleric
level: 3
ac: 16
hp_max: 24
hit_dice: 3d8
stats: { str: 10, dex: 12, con: 14, int: 10, wis: 16, cha: 13 }
saves: [wis, cha]
skills: [insight, medicine, religion]
spellcasting:
  ability: wis
  slots: { 1: 4, 2: 2 }
spells: [Sacred Flame, Bless, Cure Wounds, Spiritual Weapon]
inventory: [Mace, Shield, Potion of Healing]
```
````

- **+ Add spell / + Add item** (in the Spells and Inventory sections) — search the compendium and click; the spell goes on your list, and an item you already have gets +1 quantity. You can also type a name that isn't in the compendium. The Spells section shows for characters with `spellcasting`.
- **A name is enough:** spells and items from the compendium become links, and level, school, weight or damage fill in automatically. Anything you write yourself takes priority.
- **Suggestions:** while typing under `spells:`, `inventory:` and `attacks:`, the editor suggests names from the compendium.
- Full field list: [Cheat sheet](#8-cheat-sheet-character-block-fields).

### 4.2. Editing without YAML

Click **Edit** in the sheet header (or run **Edit character sheet (current note)**). The sheet turns into a form:

- **Header:** name, species, class, level, background, alignment, XP, party member.
- **Combat:** AC, max HP, speed, Hit Dice, initiative bonus.
- **Abilities:** scores with **−/+** (the modifier updates as you type) and saving throw proficiencies.
- **Attacks, features, feats, custom fields:** one row per entry with **×** to remove and **+ Add …** for a new one.
- **Spellcasting:** ability, slots per level, short-rest slots for warlocks.
- **Spells and inventory:** level, always prepared, quantity, weight, notes.
- **Proficiencies, personality, notes:** text fields.

Nothing is written while you type — **Save** writes everything at once, **Cancel** throws the changes away. Saving only changes the values you edited: your `#` comments, field order and `{ … }` / `[ … ]` formatting in the block stay as they were.

**Quick actions without edit mode:** every attack, spell, item and feature has a **⋯** menu (or right-click the row):

- remove, with **Undo** in the notification that follows,
- for items: quantity +1 / −1, and **Add as attack** for weapons — to-hit and damage use the right ability (Finesse → the higher of STR/DEX, ranged → DEX) as a formula, so they grow with your character,
- for spells: always prepared on/off.

### 4.3. At the table

The sheet **doesn't roll dice** — you roll at the table and note the result on the sheet, like with a pencil:

| What | How |
|---|---|
| HP and temporary HP | type a number in the field; the bar shows the state |
| Temporary max HP | the **Temp. max HP** field, e.g. `5` after *Aid* or `-7` after life drain; resets on a long rest |
| Spell slots, Hit Dice, feature and feat uses, death saves, inspiration | click a box — it ticks up to that box, clicking again unticks |
| Prepared spells | the checkbox next to a spell; **Prepared only** hides the rest |
| Skill proficiency | click the dot: ○ none → ● proficient → ◆ expertise |
| Conditions | comma-separated, e.g. `poisoned, prone` |
| Coins | type amounts into the fields |
| Inventory | **Equipped** and **Attuned** checkboxes; the sheet sums up weight and attunements (max 3) |

Modifiers, proficiency bonus, saving throws, skills, passive Perception, spell save DC and spell attack calculate themselves.

**Spell browser.** **Browse spells** under the spell list (or the command **Spell browser**) opens a side panel with every spell in your compendium:
- search by name — tick **text** to search the descriptions too,
- **Filters:** level, class (*Character: Cleric* uses your character's class, multiclass too), school, casting time, ritual, concentration, material component, source, *on the list / not on the list*, and **Only levels I can cast** (from your spell slots),
- click a spell to unfold its description, **+** adds it to the character's spell list, the page icon opens the note.

The character is the pinned one or the one in the open note — or pick another from the list at the top.

### 4.4. Rests

The **⋯** menu in the sheet header, or the commands **Short rest / Long rest (current character)**. A long rest shows an **Undo** button for a few seconds.

A **short rest** opens a window: enter how many Hit Dice you spend and how many HP you regained (you roll at the table). The plugin ticks off the dice and adds the HP.

| What recharges | Short | Long |
|---|---|---|
| Features and feats with `recharge: short` | ✓ | ✓ |
| Features and feats with `recharge: long` or no `recharge` | — | ✓ |
| Custom counters with `recharge: short` | ✓ | ✓ |
| Custom counters with `recharge: long` | — | ✓ |
| Spell slots | only with `spellcasting.recharge: short` (warlock) | ✓ |
| Hit Dice | you spend them | half come back |
| HP | + the amount you enter | full |
| Temporary max HP, temporary HP, death saves | stay | reset |

No rest removes conditions.

### 4.5. Features, feats and custom fields

```yaml
features:
  - name: Channel Divinity
    desc: Turn Undead.
    uses: 1
    recharge: short
custom:
  - id: grace
    name: Goddess's Grace
    type: counter      # counter | number | text | list | check
    max: 3
    recharge: long     # without recharge, a counter never resets (e.g. campaign points)
```

### 4.6. `{{ }}` formulas — values that grow with your character

Instead of recalculating on level-up, write a formula — the sheet shows the result:

```yaml
features:
  - name: Bardic Inspiration
    uses: "{{max(1, mod.cha)}}"
    desc: An ally adds a d6 to a roll. DC {{spell_dc}}.
attacks:
  - name: Pact Weapon
    damage: 1d8{{+mod.cha}}
```

| Written | Result |
|---|---|
| `DC {{spell_dc}}` | `DC 13` |
| `1d8{{+mod.wis}}` | `1d8+3` |
| `{{scale(level, 1:1, 5:2, 11:3, 17:4)}}d10` | `1d10`, `2d10` from level 5 |
| `{{5 * prof}} feet` | `10 feet` |
| `{{passive @Mira}}` | another character's value — works in any note, e.g. a session note |

Variables: `level`, `prof`, `str`…`cha`, `mod.str`…`mod.cha`, `save.<ability>`, `skill.<skill>`, `passive`, `ac`, `hp_max`, `mod.spell`, `spell_dc`, `spell_attack`, `custom.<id>`. Type `{{` and the editor suggests them.

**Note:** put a formula at the start of a value in quotes: `uses: "{{prof}}"`. A broken formula shows in red; the rest of the sheet keeps working.

### 4.7. Your own sheet layout

The sheet is made of **sections** you can pick, hide or spread around the note.

```yaml
sheet:
  show: [header, combat, abilities, skills]   # only these sections
  hide: [attacks]                             # or: everything except these
  layout: compact                             # full | compact
```

Part of the sheet elsewhere in the note, or in another note — a ` ```cs ` block:

````markdown
```cs
show: [inventory, coins]                # the character from this note
```

```cs
character: "[[Mira of the Vale]]"       # another character, e.g. in a session note
show: [hp, spells]
```
````

Filters: `spells: { prepared_only: true }`, `inventory: { equipped_only: true }`, `skills: [religion, insight]`. You can define your own section presets in the settings (e.g. *fight* with HP, Combat and Attacks ticked) and use them as `show: fight`.

**Sections:** `header`, `combat`, `hp`, `ac`, `passive`, `conditions`, `abilities`, `saves`, `skills`, `attacks`, `spellcasting`, `spells`, `inventory`, `coins`, `features`, `feats`, `proficiencies`, `personality`, `notes`, `custom`, `custom.<id>`.

---

## 5. Combat

Open the **initiative tracker** with the **swords** icon in the left ribbon (or the **Open initiative tracker** command).

1. **Add participants:**
   - **Add character** — pick a character note (or use **Add to combat** in the sheet's **⋯** menu),
   - **Add party** — all characters with `party: true`,
   - **Add monster from compendium** — the form fills itself in (name, initiative bonus, HP, AC),
   - **Add monsters** — manually: name, count, initiative bonus, HP (a number or e.g. `2d6` — each monster gets its own roll).
2. **Roll initiative for everyone** or **only for those missing it** — you can correct results by hand if players roll themselves.
3. **Next / Previous turn** — the tracker shows whose turn it is and counts rounds.
4. **Damage and healing:** enter a value and click **−** or **+**. Damage takes temporary HP first, healing doesn't go above the maximum.
5. Character HP is saved in their notes — the sheet and the tracker always show the same. A monster's name opens its compendium note.
6. **Clear encounter** ends the fight. The encounter survives closing Obsidian.

---

## 6. Party and side panel

- The **character sheet panel** (the **person** icon in the left ribbon) shows the last opened character. The **pin** keeps a chosen character there — handy when you play and write session notes at the same time.
- **A party table for the GM** — in any note:

  ````markdown
  ```cs
  party: true            # or characters: ["[[Mira]]", "[[Thorin]]"]
  show: party            # columns from the "party" preset in the settings
  ```
  ````

---

## 7. Settings

**Settings → D&D Character Sheet:**

- **Character sheet:** default sections and section presets (tick the sections, arrows change the order), full/compact layout, hiding sheet state in note properties, optionally **roll dice on click** (off by default — a "paper" sheet).
- **Compendium:** importing content, importing single entries, the 5etools Library (and whether its icon shows in the left ribbon), the homebrew creator, default homebrew source, compendium folder, linking entries from the sheet, what to do with existing notes, images, statblocks, how many entries the compendium has.

The plugin only goes online when you click **Load list**, **Search**, **Preview**, **Import** or **Connect**.

---

## 8. Cheat sheet: `character` block fields

| Field | What to write |
|---|---|
| `name`, `race`, `class`, `level`, `background`, `alignment`, `xp` | basic info |
| `ac`, `hp_max`, `speed`, `initiative_bonus` | combat |
| `hit_dice` | e.g. `3d8` |
| `stats` | `{ str: 10, dex: 12, con: 14, int: 10, wis: 16, cha: 13 }` |
| `saves`, `skills`, `expertise` | proficiencies, e.g. `skills: [insight, religion]` (or click the dots on the sheet) |
| `attacks` | `name`, `ability` (default `str`), `bonus`, `damage`, `notes`, `proficient: false` |
| `spellcasting` | `ability`, `slots` (e.g. `{ 1: 4, 2: 2 }`), `recharge: short` for warlocks |
| `spells` | a name, or `name`, `level`, `prepared`, `always`, `damage`, `concentration`, `ritual`, `notes` |
| `inventory` | a name, or `name`, `qty`, `weight`, `equipped`, `attuned`, `notes` |
| `features`, `feats` | `name`, `desc`, `uses`, `recharge: short \| long` |
| `coins` | starting coins: `{ gp: 15, sp: 4 }` |
| `proficiencies` | `armor`, `weapons`, `tools`, `languages` |
| `personality` | `traits`, `ideals`, `bonds`, `flaws` |
| `custom` | custom fields: `id`, `name`, `type`, `max`, `recharge` |
| `party` | `true` — the character is in the party (tracker, party table) |
| `sheet` | sheet layout: `show`, `hide`, `layout` and filters |

Skills: `acrobatics, animal_handling, arcana, athletics, deception, history, insight, intimidation, investigation, medicine, nature, perception, performance, persuasion, religion, sleight_of_hand, stealth, survival`.

---

## 9. Troubleshooting

- **I see text instead of a sheet** — move the cursor out of the ` ```character ` block or switch to reading view.
- **"YAML error in the character sheet"** — check indentation (spaces, not tabs) and colons. Put a value starting with `{{` in quotes.
- **A "Properties" panel appears above the character note** — that's the saved game state (HP, slots, coins). It's hidden by default; see **Hide sheet state in note properties** in the settings.
- **Unsaved changes** — while a character is in edit mode, the sheet shows an **Editing** bar everywhere it appears. Click **Save** or **Cancel**; closing the note keeps the draft until you do (it is lost when Obsidian closes).
- **A spell doesn't turn into a link** — check the spelling or add the name to `aliases` in the spell note. The compendium must be in the folder set in the settings.
- **The 5etools Library can't connect to an online address** — the site may block automated downloads. Use a ZIP file.
- **No images after a 5etools import** — check the **image address** for the source (Library → **Change source**). After fixing it, import the books again with **Update**.
- **D&D Beyond** — not supported, because it has no public API.
- **Where is my data?** Your character's fixed data is in the ` ```character ` block, and what changes during play (HP, slots, coins…) is in the note frontmatter under the `cs` key. Both stay in your note.
- **Notes from older versions** of the plugin (with Polish markers and headings) keep working; **Update** converts them to the current format.

---

Developer notes (building, tests, code structure): [CLAUDE.md](CLAUDE.md).
