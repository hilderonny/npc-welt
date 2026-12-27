# M20b: Figures in the new style

Needs M20a.

## 0. Read first
1. `docs/status.md`, `docs/decisions/README.md` (open 0041), `docs/architecture/graphics.md`, `memory.md` (recognition), `simulation.md`.
2. Affected files: `scripts/tiles/`, new `app/js/render/figure.mjs`, `app/js/render/renderer.mjs`, `app/js/main.mjs`, `app/js/world/character.mjs` (comment only), `app/assets/`.
3. Mockups (binding for the look): `plans/M20-mockups/weidenheim.png`, `detailansicht.png`. Pixel templates and recolouring: `HEAD`, `BODY`, `figSheet` in `mockup.html`.
4. Baseline: working tree clean, `npm run check` green.

## 1. Decisions (binding)
| Topic | Decision |
|---|---|
| Style | 16×24 figures (32 px high with a pointed hat), four directions, three steps (0041) |
| Look | `appearanceFromSeed`, `characterLayers` and the saved `look` cells do not change |
| Replaces | M9: hair and beard, colours, walk animation |

Proposed by Claude, adjustable (record deviations as `assumption`): the assignment below.

## 2. Target state
### From look to figure (`figure.mjs`, pure)
`figureOf(look, catalogue)` → `{ skin, shirt, trim, legs, hair, hairStyle, beard, hat, hatColor, green }`. It depends only on `look`, because portraits in the memory tab know nothing else.

| Layer | Meaning |
|---|---|
| `body` | row = skin; row 3 = green with pointed ears |
| `legs`, `torso` | main colour; torso also gives the colour of the belt |
| `hair` | colour from the cell; `(column − 19) % 4`: 0 and 2 short hair with beard, 1 long hair, 3 short hair; no layer = bald |
| `hat` | `(column + row) % 4`: band, straw hat, pointed hat, hood; most colourful colour of the cell |

The colours are read once from `kenney/characters.png` by a script and stored in `tiles.json` (`figureColors`: layer → "column,row" → colours); then the Kenney image and its licence file are deleted. Two different looks may resemble each other, but every layer that recognition compares stays visible.

### Drawing
- Templates (rows of characters) live with the tiles in `scripts/tiles/` and end up in `tileset.json`; the renderer recolours them at runtime into one small canvas per look (3 steps × 4 directions, at most 200, oldest dropped first).
- Direction: from the last movement (`sim.moves`), kept per NPC in `main.mjs`, not saved; start: down. During a conversation NPCs look at their partner.
- Steps only while moving, from the progress of the movement: stand, left, stand, right.
- Feet stand on the tile as before; tapping (`pickFigure`) also accepts the head above the tile.
- Portrait: front view, head and shoulders, background `--paper-dark`; same places and sizes as today.
- Shadow below the figure; ring and bubbles fit the new height.

## 3. Steps
1. Script for the colours, `figureColors`, `figure.mjs` with tests.
2. Templates into the tile set, recolouring, cache.
3. Direction and steps, then portraits; remove the Kenney figures.
4. `npm run fix`; check walking in all directions, conversations, following, signpost list, memory tab.
5. Renew `docs/images/` and the README credits.

## 4. Tests
| Test | Guards |
|---|---|
| `tests/figure.test.mjs` (new) | every catalogue cell has colours and a valid figure; same look, same figure; changing one layer changes the figure |
| `tests/tileset.test.mjs` | templates: 4 directions, 3 steps, equal sizes, known characters only |
| `tests/camera.test.mjs` | tapping the head selects the NPC |
| `tests/character.test.mjs`, `tests/memory.test.mjs` | stay green without a change |
| `tests/e2e/follow.test.mjs` | portrait is not empty |

## 5. Docs
`docs/architecture/graphics.md` (figures), `ui.md` (portrait, tapping); `docs/status.md`.

## 6. Acceptance
- [x] `npm run check` and `npm run test:e2e` green
- [x] Figures and portraits match the mockups
- [x] An existing save loads; known persons keep their names and look
- [x] No Kenney file is left in `app/`
- [x] Docs and `docs/status.md` updated in the same commit
