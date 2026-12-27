# Graphics

## Tile set (0041)
Drawn by code: `scripts/tiles/` → `npm run tiles` (part of `npm run fix`) → `app/assets/tileset.png` and `tileset.json`. Never edit the two files. `tests/tileset.test.mjs` compares them.

| File in `scripts/tiles/` | Content |
|---|---|
| `palette.mjs` | all colours, ramps from dark (0) to light |
| `ground.mjs`, `nature.mjs`, `buildings.mjs`, `effects.mjs`, `map.mjs` | the tiles; `def(name, w, h, paint, frames)`, `paint(p, frame)` sets pixels with `p(x, y, colour)` |
| `figures.mjs` | templates of the figures, see below |
| `colors.mjs` | one colour per ground and object id for the chunk overview |
| `sheet.mjs`, `png.mjs` | stores equal tiles once, writes the PNG |

`tileset.json`: `tiles` → name → `w`, `h`, `frames` (cells `[column, row]` row by row, `null` = empty); `colors`; `figures`.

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

## Figures
A look (`character.mjs`, saved) is one cell `[column, row]` per layer. The cells are only ids; `figure.mjs` (pure) turns them into a picture, from the look alone, because remembered persons have nothing else.

1. `figureOf(look, figureColors)`: `tiles.json` → `figureColors` lists all colours per cell, most frequent first.

| Layer | Shows |
|---|---|
| `body` | skin; row 3 = green with pointed ears |
| `legs`, `torso` | most frequent colour; second colour of `torso` = belt |
| `hair` | most frequent colour; `(column − 19) % 4`: 0, 2 beard, 1 long, 3 short; none = bald |
| `hat` | most colourful colour; `(column + row) % 4`: band, straw hat (coloured ribbon), pointed hat, hood |

2. `paletteOf`: colour of every template character, with shadows and highlights (0044).
3. `paintFigure(templates, figure, direction, step)`: 16×32 pixels. Templates: `scripts/tiles/figures.mjs` → `tileset.json` → `figures`; right and left share `side`.

- Renderer: one picture per look with 4 directions × 3 steps, at most 200 looks. Feet end 15 px below the top of the tile, so the head reaches into the tile above.
- `main.mjs`: the direction follows the last movement or the partner of a running conversation, kept per NPC, not saved. Steps come from the progress to the next tile (stand, left, stand, right); `prefers-reduced-motion` → always standing.
- Portrait: front view, 16 rows from the head downwards; the tip of a pointed hat is cut off.

## Parchment theme
Colours are CSS variables in `app/css/app.css` (`--paper` …). Frames with stepped corners are drawn with `box-shadow`, no images. Font VT323 (`app/assets/fonts/`, SIL Open Font License 1.1), base size 20 px, also for village names on the canvas. Bars are segmented, orange from 70 %.
