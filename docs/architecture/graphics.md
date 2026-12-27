# Graphics

| File | Pack | Licence |
|---|---|---|
| `app/assets/kenney/terrain.png` | Kenney *Roguelike/RPG Pack* (opengameart.org/content/roguelikerpg-pack-1700-tiles) | CC0 |
| `app/assets/kenney/characters.png` | Kenney *Roguelike Characters* (kenney.nl/assets/roguelike-characters) | CC0 |

Tiles 16×16 px with 1 px gap: cell `[column, row]` is at `x = column × 17`, `y = row × 17`.

## Catalogue `app/assets/tiles.json`
- `terrain`: name → cell + average colour (for the chunk overview). Add new tiles here. Entries with `cells` are drawn on top of each other (wall + door).
- `characterLayers`: all non-empty cells per layer.

| Village part | Cells |
|---|---|
| Roof brown / light (3×3) | columns 24–26 / 17–19, rows 21–23 |
| Wall light / grey / wood (left, middle, right) | row 16, from column 17 / 20 / 37 |
| Door, window (over the wall) | [32, 0], [42, 1] |
| Well (3×3) | columns 2–4, rows 3–5 |
| Cobble; crops; signpost | [7, 2]; [22, 10], [22, 11]; [19, 0] |

## Figures
Order `body` → `legs` → `torso` → `hair` → `hat` (`character.mjs`). Columns in the character set: body 0–1 (rows 0–3), legs 3–4, torso 6–17, hair and beards 19–26, hats 28–31, shields and weapons from 33 (unused). The set has no walk animation (M20b).

Portrait: head of the composed sprite, enlarged without smoothing.

## Parchment theme
Colours are CSS variables in `app/css/app.css` (`--paper` …). Frames with stepped corners are drawn with `box-shadow`, no images. Font VT323 (`app/assets/fonts/`, SIL Open Font License 1.1), base size 20 px, also for village names on the canvas. Bars are segmented, orange from 70 %.

## Own tiles
Only when the packs lack something: same style and palette, 16×16, file `app/assets/custom.png`, with a row and its purpose in this document. None so far.
