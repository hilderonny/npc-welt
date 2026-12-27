# M13: Food in the world

## 0. Read first
1. `docs/status.md`; decisions 0038, 0040, 0018, 0019; `docs/architecture/world.md`, `npcs.md`, `memory.md`, `speech.md`, `savegame.md`, `simulation.md`, `graphics.md`.
2. Affected files: `app/js/world/{tiles,village,generator}.mjs`, new `app/js/sim/food.mjs`, `app/js/sim/{simulation,brain,memory,places,speech,describe,residents,events}.mjs`, `app/js/core/savegame.mjs`, `app/js/render/renderer.mjs`, `app/assets/tiles.json`, `app/js/main.mjs`.
3. Mockups: `plans/M13-mockups/meadow.png`, `desert.png`. Binding are the plants, their states and their distribution, **not** the drawing style: that comes from the tile set of the graphics rebuild. If it has no food tiles yet, draw them in its style.
4. Baseline: graphics rebuild (M20a, planned in its own thread) done, working tree clean, `npm run check` green.

## 1. Decisions (binding)
| Topic | Decision |
|---|---|
| Food | crops on fields, berry bushes, herbs; eaten on the spot, used up, regrows |
| Field after harvest | bare earth → sprout → ripe |
| Bush after harvest | stays, without berries; red and blue berries |
| Herb after harvest | gone, grows again at the same tile |
| Desert | fewer bushes, no herbs |
| Amount | fields alone are not enough, everything together just enough (0040) |
| Known at the start | no food place at all, not even the field (0040) |
| Told by others | "Ich habe Hunger" → "Geh nach Norden, da gibt es was zu essen." (0040) |
| Field work | action `work` and skill `farming` end; eating from nothing at home ends (0038) |
| Ownership | everything belongs to everyone |
| Existing worlds | stay, only bushes and herbs are added; the save survives |
| Not in M13 | carrying, stores, weakness (M14), choosing by success (M5b) |

Proposed by Claude, adjustable while implementing (record deviations as `assumption`): all numbers and texts below.

## 2. Target state
Hungry NPCs walk to food they remember. Who knows none searches, and asks whoever it meets. Plants visibly disappear and come back.

### World
- Append to `OBJECTS`: `bush_red`, `bush_blue`, `herb_violet`, `herb_white`. The generator only knows the ripe plant; `crop_a`, `crop_b` count as ripe. Bushes block, crops and herbs are walkable.
- `villageLayout` places bushes and herbs **as its last step**, so houses, fields and ids do not move. Free grass or sand tiles, 2 tiles away from structures, at least 10 tiles from the centre, never closing off a door, road or field.
- Bushes in groups of 3–7 of one colour. Number per village: `max(6, ceil((17 × houses − crop plants × 25/24) × 3/10))` (17 = estimated demand per house); in the desert 20 % fewer. Herbs: 8–14 single tiles.
- Outside villages the same plants grow sparsely in meadow and forest (own hash seeds; trees keep their places).
- The reference hash in `tests/generator.test.mjs` changes: announced to and accepted by the owner.

### Plants (`food.mjs`, pure, integers)
| Plant | Nourishes | Regrows in |
|---|---|---|
| crop | 2500 | 2400 ticks (first half bare, then sprout) |
| bush | 3000 | 900 ticks |
| herb | 1000 | 1500 ticks |

- State: only harvested tiles, `Map "x,y" → ticks left`. No entry = ripe. Saved as sorted list `food: [[x, y, left], …]`.
- Counts down only in live chunks (0018). `stage(object, left)` → `ripe`, `bare`, `sprout`, `empty`, `gone`.
- The renderer asks the simulation for the stage; nothing is baked into a chunk image.
- Supply = Σ nourishes / regrow time over the 61×61 area; demand = Σ `rates.hunger`. Measured on 44 villages (seed 20261204): 4–23 residents, demand 29–170 per tick, 15–69 crop plants. With the numbers above fields cover 36 % in the median village and 26 % in Moosau.
- Target outside the desert: fields < 100 % in at least 95 % of villages (now 43 of 44); everything together at least 90 % in every village, at least 110 % in 85 %, median about 130 %.

### Memory
- Place ids: `field` ids as before; wild food `bush:gx:gy`, `herb:gx:gy` with `g = floor(coordinate / 8)`.
- `lookAround` also notices ripe plants within `SIGHT` without an obstacle: kind `found`, weight 400, once per place and look.
- Kind `told`, weight 800, with `from: { look, name }` of the speaker; consolidation takes `from` over. Own experience replaces `from` by `'self'`.
- Kind `empty`, weight 200: arrived and nothing ripe. Such a place is skipped for 600 ticks.
- Known food places = `short` and `places` together. Only place ids are known, never which plant is ripe.
- Titles: "Beeren im Osten", "Kräuter im Norden", "Feld im Westen"; second line of told places: "von Berta gehört · vor 3 min". Sentences: "bei den Beeren", "bei den Kräutern". Short-term: "Beeren im Osten entdeckt", "Von Berta gehört: Beeren im Osten", "Auf dem Feld nichts gefunden".

### Actions (`brain.mjs`)
| Action | Label | Score | Course |
|---|---|---|---|
| `eat` | Essen | hunger²/10000 if a food place is known | nearest known place (distance from the NPC); there to the nearest ripe plant in sight (crop, herb: on it; bush: beside it); 20 ticks, harvest, hunger falls; repeat until hunger ≤ 300 or nothing ripe |
| `search` | Essen suchen | hunger²/10000 if none is known | random free point 10–28 tiles from the centre; ends as soon as food is noticed, then a new decision |

- Plant already gone on arrival → next one in sight, else `empty` and a new decision.
- Path only over tiles the NPC may enter; targets outside the live area are not chosen.
- Log: "Weiß nicht, wo es Essen gibt, suche.", "Entdecke Beeren im Osten.", "Esse Beeren. Hunger 40 %.", "Hier ist alles abgeerntet."

### Asking for food
- `tell_need` about hunger is preferred when hunger ≥ 5000 and no food place is known.
- Once per `search`, an NPC within 6 tiles that can talk makes the searcher start `talk` with one round and the topic `tell_need` (hunger).
- Listener knows a food place → new act `tell_food`: event field `place` = its strongest one, text with the direction from the speaker's position ("Geh nach {direction}, da gibt es was zu essen."). At least 4 variants. Otherwise `comment_need` with new hunger variants ("Da kann ich dir nicht helfen.").
- Understood → `told`, then farewell. NPCs do not lie; outdated places are fine (0028).

### Save
`SAVE_VERSION` + 1: top-level `food: []`; `weights` without `work`, with `search`; goals `work` and `eat` → `null`; `heard` entries get `place: null`. Known fields in old memories stay. `parseSave` checks `food`.

## 3. Steps
1. `food.mjs` with unit tests.
2. Tiles, `villageLayout`, generator; new reference hash; supply test.
3. Save version and migration; `Simulation` holds the plants and lets them regrow.
4. Renderer draws stages (normal view; the chunk overview may keep the ripe colour).
5. Memory and places, then `eat` and `search`; remove `work` and `farming`. **Trap:** `residents.mjs` must keep the random draws for `farming`, otherwise rates, personality and names of all following residents change.
6. `tell_food` and asking.
7. Texts in `describe.mjs`; `app/config/npcs.json` example in the docs without `farming`.
8. Run 50,000 ticks in three villages (meadow, forest, desert) and tune: everyone finds food within 3000 ticks, mean hunger 30–60 %, some places are empty at times.
9. `npm run fix`, check in the running app, renew screenshots in `docs/images/` that show fields.

## 4. Tests
| Test | Guards |
|---|---|
| harvest, stages, regrowth, only in live chunks | `food.mjs` |
| supply and demand over the villages of 11×11 regions | scarcity (0040) |
| houses, fields, ids and residents as before M13 | existing worlds survive |
| every door still reaches road, well and field | bushes block nothing |
| new NPC knows no food place, not even the field | 0040 |
| hungry without knowledge searches, sees, remembers, eats | discovery |
| listener who knows food answers with `tell_food`; the asker stores `told` and goes there | asking |
| nobody knows → `comment_need`, no place stored | no invented knowledge |
| place empty → skipped for 600 ticks | no endless loop |
| save and resume in the middle of a meal gives the same course | 0019 |
| old save migrates, running `work` and `eat` end | migration |
| e2e: a harvested plant looks different; "Essen suchen" appears in the detail view | UI |

## 5. Docs
`npcs.md`, `memory.md`, `speech.md`, `world.md`, `savegame.md`, `simulation.md`, `graphics.md`, `docs/glossary.md`, `docs/spec.md` (heading "noch nicht gebaut"), `README.md` if it mentions field work, `docs/status.md`.

## 6. Acceptance
- [ ] `npm run check` and `npm run test:e2e` green
- [ ] Checked in the running app: searching, asking, eating, regrowing
- [ ] An old save loads and continues
- [ ] Docs and `docs/status.md` updated in the same commit
