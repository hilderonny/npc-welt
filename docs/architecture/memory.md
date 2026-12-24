# Memory

`memory.mjs` (pure): short-term experiences, long-term persons and places, recognition, consolidation in sleep. Names in conversations: `speech.md`.

## Data (`state.memory`, saved)
```js
{
  short: [{ t, kind, look, name, place, w, n, action? }], // at most 20, chronological
  persons: [{ look, name, household, place, seen, strength, from }], // at most 20
  places: [{ place, seen, strength, from }], // at most 12
}
```
- `look` = result of `appearanceFromSeed`. Persons carry no NPC id: recognition works by look only, and memories survive removed NPCs. `name: null` = unknown.
- `place` = building id (well, field, own house) or village id (`places.mjs`).
- `strength` 0–10000; `from` is always `'self'` until M12 (0030).
- At the start: housemates with name, own home and well, strength 8000. `memory: null` (new NPC, old save) is filled by `Simulation.firstMemory`.

## Experiences
| `kind` | Weight | When |
|---|---|---|
| `seen` | 200 | every 20 ticks, staggered by the number in the id: awake NPCs within 8 tiles, same place, no obstacle |
| `noise` | 400 | `quiet` crosses 5000 upwards |
| `did` | 600 | `drink`, `eat`, `work` finished |
| `named` | 800 | understood introduction addressed to me, with the true look |
| `talked` | 1500 | first farewell of a conversation |

- Same kind, look or action, and place: one entry, `n` + 1 (at most 5).
- Full: the entry with the lowest `w × n` goes, oldest first; the new one counts too.
- After a mix-up the experience is booked on the person it was mistaken for (0033).

## Recognition (`recognise`)
1. Exact look with a name, short-term before long-term.
2. Most similar person with a name, strength < 2000 and similarity ≥ 5; ties: stronger, then earlier. This is a mix-up.
3. Exact look without a name: known face. Otherwise a stranger.

Similarity = sum of equal layers: body 3, hair 3, hat 2, torso 1, legs 1.

## Consolidation (`sleep` finishes)
1. Add `w × n` per person and place, create missing entries, take over newer name, place, time.
2. Everything else fades to 70 %.
3. Below 300 forgotten, then the weakest above the capacity. The household always stays.
4. `short` is emptied, the log names both counts.

Memories do not influence decisions or paths yet (M13, M5b).
