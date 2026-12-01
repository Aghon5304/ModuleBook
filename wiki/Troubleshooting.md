# Troubleshooting

[← Wiki home](README.md)

| Problem | Answer |
|---|---|
| **I see text instead of a sheet** | Move the cursor out of the ` ```character ` block or switch to reading view. |
| **"YAML error in the character sheet"** | Check indentation (spaces, not tabs) and colons. Put a value starting with `{{` in quotes. |
| **"Unknown section or preset"** | A typo in `show`/`hide` — the message lists the available names. See [Sheet layout](Sheet-layout.md). |
| **A "Properties" panel appears above the character note** | That's the saved game state (HP, slots, coins). It's hidden by default; see **Hide sheet state in note properties** in [Settings](Settings.md). |
| **An "Editing" bar won't go away** | The character is in edit mode. Click **Save** or **Cancel**. Closing the note keeps the draft until you do; it's lost when Obsidian closes. |
| **A spell or item doesn't turn into a link** | Check the spelling or add the name to `aliases` in its note. The compendium must be in the folder set in the settings, and **Link compendium entries** must be on. Use the refresh icon in **Compendium contents** to rescan. |
| **A formula shows in red** | Unknown variable or syntax error — hover it for the message. See [Formulas](Formulas.md). |
| **The 5etools Library can't connect to an online address** | The site may block automated downloads. Use a ZIP file. |
| **No images after a 5etools import** | Check the **image address** (Library → **Change source**). After fixing it, import the books again with **Update my books**. |
| **D&D Beyond** | Not supported — it has no public API. |
| **Where is my data?** | Fixed data in the ` ```character ` block, play state in the frontmatter under `cs`. Both stay in your note. See [Character block reference](Character-block-reference.md). |
| **Notes from older versions** (Polish markers and headings) | They keep working; **Update** converts them to the current format. |
| **How do I update the plugin?** | Download the three files from the [latest release](https://github.com/Aghon5304/ModuleBook/releases/latest) and replace them in `.obsidian/plugins/dnd-character-sheet/` — see [Installation](Installation.md#updating). |
