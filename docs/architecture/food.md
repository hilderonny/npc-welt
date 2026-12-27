# Food

`app/js/sim/food.mjs` (pure): plants and their growth. Behaviour in `brain.mjs`, section "food".

## Plants
| Plant | Objects | Nourishes | Regrows in | Harvested |
|---|---|---|---|---|
| crop | `crop_a`, `crop_b` | 2500 | 2400 ticks | `bare`, from half time `sprout` |
| bush | `bush_red`, `bush_blue` | 3000 | 900 ticks | `empty`; blocks the way, not the sight |
| herb | `herb_violet`, `herb_white` | 1000 | 1500 ticks | `gone` |

- The generator only knows ripe plants. `Simulation.food` (`Food`) holds the harvested tiles with the ticks left; no entry = ripe. They grow only in live chunks.
- The renderer asks `stageAt` in every frame.

## Distribution
- `villageLayout`, last step, own `Rng`: bushes in groups of 3–7 of one colour, 8–14 herbs. Natural ground without trees, 2 tiles from structures, 10 from the centre. A bush never closes a way (tested).
- `bushCount`: fills the gap between demand (17 per house) and fields; in the desert 20 % fewer and no herbs.
- Outside villages `nature.mjs` places 4 plants per 1000 tiles in meadow and forest.
- Supply = Σ nourishes / regrows, demand = Σ `rates.hunger`: fields alone below 100 %, everything together 90–180 %, median about 130 % (0040, tested outside the desert).

## Places
A field by its building id, wild food by 8×8 cell: `bush:gx:gy`, `herb:gx:gy`. NPCs know where a place is, not what is ripe there. Memory of places: `memory.md`.

## Eating (`eat`)
1. Nearest known place that is live and not in `state.skip`.
2. There to the nearest ripe plant within 8 tiles in sight: onto it, beside a bush.
3. 20 ticks, harvest, next plant, until hunger ≤ 3 % or nothing is ripe.
4. Nothing ripe left or no way: the place goes into `skip` (`[place, until]`) for 600 ticks.

## Searching (`search`)
- Chosen instead of `eat` when no place is available. Goal: random free point 10–28 tiles from the centre.
- Ends as soon as food is noticed.
- Somebody within 6 tiles who can talk is asked, at most every 200 ticks (`state.asked`): `talk` with one round.

## Asking
- `tell_need` with topic `hunger`: always when asking, otherwise first topic from 50 % hunger without a known place.
- Answer `tell_food` with the best remembered place in `event.place` and its direction from the speaker, else `comment_need`. Then farewell.

## Checked in long runs
50,000 ticks in four villages (meadow, forest, desert): everybody eats within 1400 ticks, mean hunger 34–51 %.
