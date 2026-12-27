# Graphics

## Tile set (0041)
Drawn by code: `scripts/tiles/` → `npm run tiles` (part of `npm run fix`) → `app/assets/tileset.png` and `tileset.json`. Never edit the two files. `tests/tileset.test.mjs` compares them.

| File in `scripts/tiles/` | Content |
|---|---|
| `palette.mjs` | all colours, ramps from dark (0) to light |
| `ground.mjs`, `nature.mjs`, `buildings.mjs`, `effects.mjs`, `map.mjs` | the tiles; `def(name, w, h, paint, frames)`, `paint(p, frame)` sets pixels with `p(x, y, colour)` |
| `colors.mjs` | one colour per ground and object id for the chunk overview |
| `sheet.mjs`, `png.mjs` | stores equal tiles once, writes the PNG |

`tileset.json`: `tiles` → name → `w`, `h`, `frames` (cells `[column, row]` row by row, `null` = empty); `colors`.

New object id: draw its tile, add its colour, extend `tileOf` in `scene.mjs`. The plants of M13 exist already (`crop_*_bare/sprout/ripe`, `bush_*`, `herb_*`); crops always show `ripe` until then.

## From the world to the picture
World data has one ground and one object per tile; everything else is derived while drawing. The modules in `app/js/render/` are pure except `renderer.mjs`.

| Module | Decides |
|---|---|
| `autotile.mjs` | a tile is made of four 8×8 quarters; `quarterCase` → `full`, `inner`, `hor`, `ver`, `outer` |
| `ground.mjs` | `groundLayers`: grass variant, flower or small stone, sand, then water, stone, dirt or cobble; `tileView` names the ground of fields `field` |
| `scene.mjs` | `objectsIn`: trees, crops, houses, wells, signposts, sorted by foot line. Houses come from `village.buildings`; roof colour, chimney side and smoke from the building id |
| `worldmap.mjs` | global level: tiles, mountains, villages, which names fit |

## Renderer (0043)
- Two canvases: `.scene` (1 pixel = 1 sprite pixel, enlarged ×2 by CSS) and above it `.world` (screen resolution: bubbles, names, chunk overview; receives the pointer).
- Blocks of 16×16 tiles are cached as pictures, one per animation frame, at most 96. They contain ground, shadows and all objects with `still: true`.
- Every frame draws crops, well, smoke and figures over them. `cover()` then repeats the still objects in front, cut to the box of what was drawn. **An object that can change must not be `still`.**
- Clock: `step` = 100 ms; water changes every 2 steps, flowers and crops every 4. `prefers-reduced-motion` → `step` stays 0.
- Target: below 8 ms per frame with 4× CPU slowdown. Measured in M20a: 4.7 ms (village, 1280×800), 2.2 ms (390×844).

## Figures (until M20b)
`app/assets/kenney/characters.png`: Kenney *Roguelike Characters* (kenney.nl/assets/roguelike-characters), CC0, 16×16 px with 1 px gap. `app/assets/tiles.json` lists the cells per layer (`characterLayers`).

Order `body` → `legs` → `torso` → `hair` → `hat` (`character.mjs`). Columns: body 0–1 (rows 0–3), legs 3–4, torso 6–17, hair and beards 19–26, hats 28–31. No walk animation. Portrait: head of the composed sprite, enlarged without smoothing.

## Parchment theme
Colours are CSS variables in `app/css/app.css` (`--paper` …). Frames with stepped corners are drawn with `box-shadow`, no images. Font VT323 (`app/assets/fonts/`, SIL Open Font License 1.1), base size 20 px, also for village names on the canvas. Bars are segmented, orange from 70 %.
