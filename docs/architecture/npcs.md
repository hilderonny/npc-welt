# NPCs

Speaking: `speech.md`. Memory: `memory.md`. Food: `food.md`.

## Residents (`residents.mjs`)
- 1–3 per house, id `npc:rx:ry:i` (village region + running number), first name unique in the village, look from `lookSeed`, home = house id, own base rates of the needs.
- Personality 0–100: `sociability`, `curiosity`, `patience`, `courage`.
- `skills` is empty until M6. `residents.mjs` still draws the random numbers of the former skill `farming`; without them all following residents change.
- These traits are not saved; every load computes them from seed + configuration.

## Overrides: `app/config/npcs.json`
Key = NPC id (shown in the detail view). Single traits are enough, the rest stays generated:

```json
{
  "npc:0:0:3": { "name": "Alma", "personality": { "curiosity": 90 } },
  "npc:0:0:5": { "remove": true }
}
```

## Needs
0–10000, shown in percent. Thirst, hunger and fatigue rise per tick (asleep: thirst and hunger at half speed). `social` and `quiet`: `speech.md`.

## Actions (`brain.mjs`)
Score is an integer × learning weight / 1000; weights are fixed at 1000 until M5b.

| Action | Place | Score | Effect |
|---|---|---|---|
| `drink` | ring around the well | thirst²/10000 | thirst −400 per tick |
| `eat` | nearest known food place | hunger²/10000 if one is available | per plant, `food.md` |
| `search` | random point around the village | hunger²/10000 if none is available | ends when food is noticed |
| `sleep` | at home | above 25 % fatigue: fatigue²/10000 | fatigue −40 per tick; then consolidation |
| `wander` | random point in the village | 600 + 15 × curiosity | then stands 10–30 ticks |
| `rest` | here | 900 | 20–40 ticks |
| `talk`, `reply`, `leave`, `hush` | | see `speech.md` | |

- **Choice:** all candidates with at least 60 % of the best score, weighted random with the NPC's own `Rng`.
- **Duration:** goals run to the end. `wander`, `rest` and `search` (not for hunger) may be aborted after 20 ticks when a physical need or `quiet` reaches 85 %.
- **Paths:** A* on tiles (`path.mjs`), one tile per 2 ticks. Houses are entered through the tile in front of the door. No path → log entry, short wait.

## Log
Plain German text with tick: scores when choosing, arrival, result, spoken and heard sentences, learned names, consolidation. Others appear by the name the NPC believes, else "jemand Unbekanntes". At most 200 entries per NPC.
