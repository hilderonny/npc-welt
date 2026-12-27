# Memory

`memory.mjs` (pure): short-term experiences, long-term persons and places, recognition, consolidation in sleep. Names in conversations: `speech.md`.

## Data (`state.memory`, saved)
```js
{
  short: [{ t, kind, look, name, place, w, n, action?, from? }], // at most 20, chronological
  persons: [{ look, name, household, place, seen, strength, from }], // at most 20
  places: [{ place, seen, strength, from }], // at most 12
}
```
- `look` = result of `appearanceFromSeed`. Persons carry no NPC id: recognition works by look only, and memories survive removed NPCs. `name: null` = unknown.
- `place` = building id (well, field, own house), village id or wild food (`food.md`); names in `places.mjs`.
- `strength` 0–10000. `from`: `'self'`, or `{ look, name }` of whoever told the place, until the NPC has seen it or been there.
- At the start: housemates with name, own home and well, strength 8000; no food place (0040). `memory: null` (new NPC, old save) is filled by `Simulation.firstMemory`.

## Experiences
| `kind` | Weight | When |
|---|---|---|
| `seen` | 200 | every 20 ticks, staggered by the number in the id: awake NPCs within 8 tiles, same place, no obstacle |
| `empty` | 200 | food place without anything ripe; strengthens nothing |
| `noise` | 400 | `quiet` crosses 5000 upwards |
| `found` | 400 | same look around: ripe plants in sight, once per place |
| `did` | 600 | `drink`, `sleep` finished, a plant eaten |
| `named` | 800 | understood introduction addressed to me, with the true look |
| `told` | 800 | food place heard of |
| `talked` | 1500 | first farewell of a conversation |

- Same kind, look or action, and place: one entry, `n` + 1 (at most 5).
- Full: the entry with the lowest `w × n` goes, oldest first; the new one counts too. `found`, `told` and `did` at food places keep up to 8 slots and only displace each other.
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

`foodStrengths` = known food places from both memories; they decide where NPCs eat. Other memories do not influence decisions yet (M5b).
