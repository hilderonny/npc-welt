# M20a: World in the new tile set

## 0. Read first
1. `docs/status.md`, `docs/decisions/README.md` (open 0020, 0041, 0042), `docs/architecture/graphics.md`, `ui.md`, `world.md`.
2. Affected files: new `scripts/gen-tiles.mjs`, `scripts/tiles/`, `app/js/render/{autotile,ground,scene}.mjs`; `app/js/render/{renderer,camera}.mjs`, `app/js/main.mjs`, `app/assets/`.
3. Mockups (binding for the look): `plans/M20-mockups/*.png`. The drawing code is in `mockup.html`: every `def(...)` paints one entry into a pixel array, port it instead of redrawing. The figures in the images belong to M20b.
4. Baseline: working tree clean, `npm run check` green.

## 1. Decisions (binding)
| Topic | Decision |
|---|---|
| Style | own tiles, 16×16, as in the mockups (0041) |
| Scope | ground, transitions, houses, trees, well, signpost, fields, water, world map; figures stay Kenney until M20b |
| World data | unchanged: ids, generator, reference hash, saves |
| Decoration | grass tufts, flowers, small stones; no fences, barrels, jars |
| Zoom | normal 32 CSS px per tile as today; global becomes a tile map (0042); chunk overview stays, with colours of the new tiles |
| Duplicates | a tile is stored once; the well has 9 fixed and 3 × 4 water tiles |

Proposed by Claude, adjustable (record deviations as `assumption`): cache sizes, animation speeds, choice of roof colours, everything not visible in a mockup.

## 2. Target state
### Tile set
`npm run tiles` (`scripts/gen-tiles.mjs`, part of `npm run fix`) writes `app/assets/tileset.png` and `app/assets/tileset.json` from the code in `scripts/tiles/`. Pure Node: pixel arrays, PNG through `node:zlib`, no canvas, no dependency. The same input gives the same bytes.

```js
// tileset.json: cells row by row, [column, row] in the sheet, null = empty; identical tiles share a cell
{ "tileSize": 16, "tiles": { "well_water": { "w": 3, "h": 1, "frames": [[[4, 7], …], …] } },
  "colors": { "grass": "#5aad48", … } } // per GROUND and OBJECTS id, for the chunk overview
```
`tiles.json` keeps only what the figures need (`tileSize`, `spacing`, `characterLayers`) until M20b. Delete `kenney/terrain.png` and its licence file.

### Ground (`autotile.mjs`, `ground.mjs`, pure)
- `quarterCase(h, v, d)` → `full`, `inner`, `hor`, `ver`, `outer`: each tile is put together from four 8×8 quarters by its neighbours (as `autoPut` in the mockup).
- `groundLayers(tileAt, x, y)` → list of tiles from bottom to top: grass variant from `hash32(x, y)`, then sand, then water, stone, dirt or cobble. Dirt next to sand gets sand below and a brown instead of a green rim. The path runs up to the door.
- Stone (mountains) has no mockup: flat rock in the greys of the palette with the same kind of rim. No cliffs, because stone is walkable.

### Objects (`scene.mjs`, pure)
- `objectsIn(world, area)` → `{ tile, x, y, foot }`, sorted by foot line (then x) together with the figures: what stands further down covers what is behind it.
- Houses, wells and signposts come from `village.buildings` and `village.sign`, their single object ids are skipped. A house reaches one row above its footprint; wall two rows high; dormer from width 5; roof colour and smoke from a hash of the building id; wall material from the world data.
- Trees are 2×3 tiles and stand on their one tile. Search the area with a margin (2 columns, 5 rows), so that nothing pops up at the edge.
- Crops and other objects are looked up in every frame, never baked into the ground cache: from M13 on they change.
- Prepared for M13, drawn now: the plants of `plans/M13-food.md`: `crop_a` and `crop_b` each `bare`, `sprout`, `ripe`; `bush_red`, `bush_blue`, `bush_empty` in one shape; `herb_violet`, `herb_white`. Until M13 crops show the ripe state.

### Renderer
- Ground is drawn once per block of 16×16 tiles into a small canvas (native pixels) and reused, at most 96 blocks. Animated cells of a block are kept in a list and drawn on top in every frame.
- Animation clock: 4 water frames, 2 frames each for flowers and crops, smoke; about 5 changes per second. With `prefers-reduced-motion` everything stands still.
- Shadows between ground and objects. Ring, thinking and speaker bubble are drawn last, so a followed NPC behind a house can still be found.
- Tiles are drawn at whole device pixels without gaps, also at fractional `devicePixelRatio`.

### World map
`pxPerTile` of the global level: 32 / `CHUNK_SIZE`. Biomes from `chunkBiome`, transitions through `quarterCase`; mountains on every second tile, forest edges open. Villages lie on their real position, sorted by y; a name is left out if it would cover another one.

## 3. Steps
1. Generator with palette, `def`, duplicate search and PNG writer; port the tiles; add stone, dirt on sand and the food tiles.
2. `autotile.mjs`, `ground.mjs`, `scene.mjs` with tests.
3. `renderer.mjs`: blocks, objects, animation, world map; remove `BIOME_COLORS`, `house()` and the Kenney terrain.
4. `npm run fix`, compare with the mockups at −3778/−1449 (Weidenheim) and at Weidenfurt; also desert, mountains, a coast and a dense forest.
5. Measure the time per frame in Chromium with 4× CPU slowdown at 1280×800 and 390×844: below 8 ms on average. Otherwise enlarge the cache first.
6. Renew `docs/images/` and the README credits.

## 4. Tests
| Test | Guards |
|---|---|
| `tests/tileset.test.mjs` (new) | committed files equal the generator output; every ground and object id has a tile and a colour; no tile twice; size of the sheet matches |
| `tests/autotile.test.mjs` (new) | all five cases; layers on a small map; same result for the same coordinates |
| `tests/scene.test.mjs` (new) | order by foot line; one house per building; margin finds a tree outside the view |
| `tests/camera.test.mjs` | new scale of the global level |
| `tests/village.test.mjs` | catalogue check moves to `tileset.test.mjs` |
| `tests/e2e/foundation.test.mjs` | all three levels without console errors; reduced motion: two frames are equal |

`tests/generator.test.mjs` must stay green without a change.

## 5. Docs
`docs/architecture/graphics.md` (rewrite), `ui.md` (zoom table), `overview.md`, `testing.md`; `docs/glossary.md` (Kachelsatz, Übergangskachel); `docs/status.md`.

## 6. Acceptance
- [ ] `npm run check` and `npm run test:e2e` green
- [ ] Village, beach village, detail view and map match the mockups (except the figures)
- [ ] An existing save loads and continues
- [ ] No gaps or flicker while panning, on phone and PC size
- [ ] Docs and `docs/status.md` updated in the same commit
