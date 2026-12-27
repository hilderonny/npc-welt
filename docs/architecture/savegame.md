# Save, export, import

- Current save in IndexedDB (`npc-welt` → `saves` → `current`), written when the page is hidden, after user actions and every 10 s of play.
- **Format** (`savegame.mjs`): `npc-welt-save` with `version` (`SAVE_VERSION`), seed, tick, camera, `rng` (reserved, always empty), and per activated NPC: position, inside, needs, goal with remaining path, wait, weights, noise, heard, memory, `asked`, `skip`, random state, log. `food`: harvested plants `[x, y, ticks left]`, sorted. Fixed traits are recomputed on load.
- **Export file:** `spielstand-YYYY-MM-DD.npcwelt.json`. Configuration overrides are not included (M10).
- **`parseSave`** checks strictly, for import and for the save from IndexedDB. Older versions go through `MIGRATIONS`, newer ones are rejected. If the stored save is unreadable, a new world starts with a message. `repairNpc` fills missing M4 fields, because a faulty version stored version 3 without migrating.

| Version | Change |
|---|---|
| 1 | no NPCs |
| 2 | NPCs with needs, goals, log |
| 3 | M4: `social`, `quiet`, `noise`, `heard`, last speech act and last `hush` |
| 4 | M5a: `memory` (`null` after migration, filled by the simulation), `intro` and `called` in `heard` |
| 5 | M13: `food`, `asked`, `skip`, `place` in `heard`; weight `search` instead of `work`; running `work` and `eat` end |

A structural change raises `SAVE_VERSION` and adds a migration with a test.

## Configuration changes
The save stays valid: changed traits apply after reload; new NPCs start at their home; removed NPCs are dropped on load, saved conversations with them end, memories of them stay. Moving an NPC to another house (`docs/spec.md`, "umgezogene") is not possible yet: there is no override for it.
