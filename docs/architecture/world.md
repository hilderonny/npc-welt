# World and generator

- Tiles 16×16 px, chunks of 64×64 tiles (`CHUNK_SIZE`). Chunks are generated on demand and can be dropped at any time.
- Everything follows from seed + coordinates through `hash32` and `Rng` (sfc32), integers only. A reference hash in `tests/generator.test.mjs` detects every change.

## Biomes
From two noise maps (height, moisture): ocean, beach, meadow, forest, desert, mountains. `nature.mjs`: ground, trees and wild food per biome. `chunkBiome()` gives the biome of a chunk from its centre without generating it (global view).

## Villages (`village.mjs`)
- **Region** = 3×3 chunks, at most one village; 75 % of suitable regions get one. Suitable: centre on meadow, forest or desert, and the 61×61 area is land without mountains (sampled). Up to 8 candidate sites. The centre keeps 42 tiles distance to the region border, so villages never overlap.
- **Structure:** cobbled plaza 7×7 with a 3×3 well, signpost, four main roads (3 wide, 8–21 long, ending before water), 4–10 houses along the roads, 1–3 fields at the edge, paths from every door to the road (breadth-first search). Trees in the village and 2 tiles around structures are removed.
- **Signpost:** beside the first road, else on the nearest free land, else on a corner of the plaza; every village has exactly one (tested), `village.sign` is its tile.
- **Houses:** roof on all rows but the lowest; there the wall with door (middle) and windows. One style per village, slightly varied per house; only brown roofs in the desert.
- **Food plants:** `food.md`.
- **Names** from syllables, deterministic per region.
- **Ids:** `village:rx:ry`, buildings `village:rx:ry:well`, `…:house0`, `…:field0` in order of placement. `World.village(rx, ry).buildings` lists position, size and door.
- Objects block, except crops and herbs (`isWalkable` in `tiles.mjs`).
- The generator stamps the village grid into the chunks; `villageSite()` returns position and name without the grid.

## Overrides: `app/config/villages.json`
Key = village id (shown as tooltip of the village name), all values optional:

```json
{
  "village:0:0": { "name": "Mühlbach", "houses": 8, "fields": 2 },
  "village:2:1": { "remove": true },
  "village:5:5": { "add": true }
}
```
- `houses` is the number as far as space allows. `add` forces a village at a suitable place, else at the region centre.
- `houses` and `fields` change the random sequence of the village: other buildings may move.
