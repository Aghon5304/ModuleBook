# Initiative tracker

[← Wiki home](README.md)

Open it with the **swords** icon in the left ribbon or the command **Open initiative tracker**.

## Running a fight

1. **Add participants**
   - **Add character** — pick a character note (or **Add to combat** in the sheet's **⋯** menu, or the command **Add current character to the encounter**),
   - **Add party** — every character with `party: true`,
   - **Add monster from compendium** — name, initiative bonus, HP and AC fill in from the monster note,
   - **Add monsters** — manually: name, count, initiative bonus, HP (a number or e.g. `2d6` — each monster gets its own roll).
2. **Roll initiative for everyone** or **only for those missing it**. Correct results by hand if players roll themselves.
3. **Next / Previous turn** (also as commands **Next turn** / **Previous turn** — bind them to hotkeys). The tracker shows whose turn it is and counts rounds.
4. **Damage and healing:** enter a value and click **−** or **+**. Damage takes temporary HP first; healing doesn't go above the maximum.
5. **Clear encounter** ends the fight.

## Good to know

- Character HP is saved in their notes — the sheet, the party table and the tracker always show the same value.
- Name, AC and max HP follow changes made on the sheet.
- A monster's name opens its compendium note.
- The encounter survives closing Obsidian, and follows character notes when they're renamed.
