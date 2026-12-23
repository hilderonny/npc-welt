# M5a: Memory

Done on 2026-12-23. Fading and mix-ups differ from the numbers below (0033); `docs/architecture/memory.md` describes what was built.

## 0. Read first
1. `docs/status.md`, `docs/decisions/README.md` (open 0019, 0030, 0031, 0032), `docs/architecture/npcs.md`, `speech.md`, `savegame.md`, `ui.md`.
2. Affected files: `app/js/sim/{brain,simulation,speech,events,describe}.mjs`, new `app/js/sim/memory.mjs`, `app/js/core/savegame.mjs`, `app/js/main.mjs`, `app/css/app.css`.
3. Mockup (binding): `plans/M5a-mockups/detailansicht.png`; its CSS is in `draw.mjs`. Contents are examples. The script needs the detail view as it was before M5a.
4. Baseline: working tree clean, `npm run check` green.

## 1. Decisions (binding)
| Topic | Decision |
|---|---|
| Scope | memory, recognition, consolidation; no sympathy, trust, danger, no learning weights (M5b) |
| Needs | no new ones |
| Known at the start | only residents of the same house |
| Names | learned at the first conversation |
| Mix-ups | possible when a memory has faded; shown as "Agnes?" |
| Detail view | tabs Zustand, Erinnerungen, Gedanken |
| Strength | five round dots, 8 px, `--ink-soft`; filled = strong |
| Lists | bullets, newest first, no numbers |

Proposed by Claude, adjustable while implementing (record deviations as `assumption`): all numbers below; the dialogue bar keeps real names, because it is the view of the observer; an NPC recognises a voice like a face; memories of places do not influence paths yet.

## 2. Target state
NPCs notice who they see and what they do. Strangers introduce themselves, acquaintances greet by name, sometimes with the wrong one. After sleep, important things are in long-term memory and the rest is gone.

### Data (in the NPC state, saved)
```js
memory: {
  short: [{ t, kind, look, name, place, w, n }],               // at most 20
  persons: [{ look, name, household, place, seen, strength, from }], // at most 20
  places: [{ place, seen, strength, from }],                   // at most 12
}
```
- `look` = result of `appearanceFromSeed`; persons carry **no NPC id**, so recognition is honest and memories survive removed NPCs. `name` is `null` while unknown.
- `place` = building id (`…:well`, `…:fieldN`, own house) or the village id when elsewhere.
- `t`, `seen` = tick; `strength` 0–10000; `from` = `'self'` (M12 stores from whom something was learned, 0030).
- `kind`: `seen`, `talked`, `named`, `did`, `noise`. `did` also has `action`.

### Rules (`memory.mjs`, pure, integers)
| Rule | Value |
|---|---|
| Seeing | every 20 ticks, staggered by the number in the id: awake NPCs within 8 tiles, same place (outside or same house), `obstacles()` = 0 |
| Weight `w` | seen 200, noise 400, did 600, named 800, talked 1500 |
| What counts | `did`: finished drink, eat, work; `talked`: after `farewell` from either side; `noise`: `quiet` crosses 5000 upwards |
| Same again | same kind + look/action + place: update `t`, `n` + 1 (at most 5) instead of a new entry |
| Full | drop the entry with the lowest `w × n`, oldest first; the new entry counts too |
| Start | household: strength 8000 with name; own home and well: strength 8000 |
| Similarity | equal layers, both missing counts as equal: body 3, hair 3, hat 2, torso 1, legs 1 (sum 10) |
| Recognise | exact look first (short and long-term); otherwise the most similar long-term person with strength < 2000, a name and similarity ≥ 5; ties: stronger, then earlier in the list |
| Dots | `clamp(ceil(strength / 2000), 1, 5)`; one dot and a name → "Name?" |

A check over 50 generated villages: about half of all residents have a look-alike with similarity ≥ 5, so mix-ups happen but stay rare.

### Consolidation (when the goal `sleep` finishes)
1. Sum `w × n` per person and per place. A person entry strengthens only the person, `did` and `noise` only the place.
2. Add the sum to the strength (at most 10000); create missing entries; take over newer `name`, `place`, `seen`.
3. Persons and places not refreshed: strength × 850 / 1000.
4. Drop entries below 300 (household stays), then the weakest above the capacity. Empty `short`.
5. Log: `Im Schlaf verarbeitet: 3 Erinnerungen gefestigt, 1 vergessen.`

### Names in speech
- Speech events additionally carry `intro` (speaker says the own name) and `called` (name used for the target, or `null`). `heard` keeps both.
- Speaker does not recognise the target, or was just introduced to → `greet`/`greet_back` with `intro`, from new variants with `{name}` and without `{target}`. No sentence may contain `{target}` when the name is unknown (also `farewell`).
- Initiator who greeted by name but receives an `intro` → next act `introduce` ("Ich bin {name}."), answered with `introduce_reply`. It does not count as a topic round.
- Greeted with a wrong name (`called` ≠ own name) → `correct_name` with `intro` ("Ich bin nicht {called}, ich bin {name}.") instead of `greet_back`; the same applies when an answer uses a wrong name. The conversation continues as after `greet_back`.
- A person addressed with an **understood** `intro` stores `named` with the true look and name. An unknown name in a missed sentence stays unknown.
- `goal.partnerName` becomes what the NPC believes (update after `named`). Log texts use a helper for the unknown: "jemand Unbekanntes" / dative "jemand Unbekanntem". Log "Höre …" uses the recognised name, not `ev.name`.

### Detail view
- Zustand: needs, traits, skills. Gedanken: log. The chosen tab stays when another NPC is tapped; the start is Zustand.
- Persons sorted by strength, then newest; portrait from `look`. Second line: "wohnt im selben Haus" or the place, then the time.
- Places: "Zuhause", "Brunnen", "Feld im Osten" (direction of the field centre from the well). In sentences: "zu Hause", "am Brunnen", "auf dem Feld", "in {village}".
- Time from ticks (4 per second): "gerade eben" below 1 min, "vor N min", from 60 min "vor N h".
- "Noch nicht verarbeitet": bar and "N von 20", then bullets, e.g. "Mit Gerda am Brunnen geredet", "Gerda kennengelernt", "Jemand Unbekanntes auf dem Feld gesehen", "Lärm am Brunnen". Empty: "Nichts Neues seit dem letzten Schlaf."
- Accessibility: `role="tablist"`/`tab`/`tabpanel`, arrow keys switch, `aria-selected`; dots `role="img"` with `aria-label="Erinnerung: Stärke 4 von 5"`.

## 3. Steps
1. `memory.mjs`: `initialMemory`, `remember`, `recognise`, `similarity`, `consolidate`, `dots`, with unit tests.
2. `Simulation`: new option `characterLayers`, look per person, `ctx.lookOf(id)`, `ctx.placeOf(state)`; initial memory for new NPCs and for `memory: null`. `main.mjs` passes `tiles.characterLayers` and reuses the looks.
3. `savegame.mjs`: `SAVE_VERSION` 4. The migration sets `memory: null`, because the household is only known to the simulation, and `intro: false`, `called: null` in `heard`. `checkNpc` accepts `null` or the full structure.
4. `brain.mjs`: seeing, `did`, `noise`, `talked`; consolidation when sleep finishes.
5. `speech.mjs`, `events.mjs`, `brain.mjs`: names, introduction, correction. `fits` must accept several conditions together.
6. `describe.mjs`: memories as text; tabs in `main.mjs`, CSS from the mockup.
7. `npm run fix`, check in the running app (fast-forward as in `tests/e2e/speech.test.mjs`), renew `docs/images/gedanken.png`.

## 4. Tests
| Test | Guards |
|---|---|
| `tests/memory.test.mjs` | capacity and dropping, merging, recognition (exact before similar, only weak ones mixed up), consolidation (strengthen, fade, forget, household stays), dots |
| `tests/talk.test.mjs` | strangers introduce themselves and know the names afterwards; missed introduction → name stays unknown; mutual introduction; wrong name is corrected; no `{target}` for unknown |
| `tests/sim.test.mjs` | only the household is known at the start; after sleep `short` is empty; `describeNpc` memories |
| `tests/savegame.test.mjs` | migration 3 → 4; exact resume with memory |
| `tests/e2e/follow.test.mjs` | tabs switch, log is under Gedanken, no numbers |

## 5. Docs
New `docs/architecture/memory.md` with index row; `npcs.md`, `speech.md`, `savegame.md`, `ui.md`; `docs/glossary.md` (Kurzzeitgedächtnis, Langzeitgedächtnis, Wiedererkennen, Verarbeiten im Schlaf); note in 0026 that greetings now depend on memory; `docs/status.md`. `docs/spec.md`: remove "noch nicht gebaut" only for the built parts.

## 6. Acceptance
- [x] `npm run check` and `npm run test:e2e` green
- [x] In the running app: two strangers introduce themselves and greet by name later; memories change after sleep
- [x] An M4 save loads and continues
- [x] Detail view matches the mockup
- [x] Docs and `docs/status.md` updated in the same commit
