# Overview

Static PWA in `app/`, no build step: `.mjs` modules loaded directly, Vue templates as strings marked `/*html*/`. GitHub Actions publishes `app/` after a green check on `main`.

| Folder | Content | Rule |
|---|---|---|
| `app/js/core/` | `rng.mjs` (hash, random with storable state), `savegame.mjs` (format, migrations, check), `storage.mjs` (IndexedDB, the only browser access) | no clock, no `Math.random()` |
| `app/js/world/` | `noise.mjs`, `biome.mjs`, `tiles.mjs` (ids, walkability), `village.mjs`, `generator.mjs` (chunks), `world.mjs` (cache, tile access), `character.mjs` (look) | pure, integers only |
| `app/js/sim/` | `residents.mjs` (fixed traits), `path.mjs` (A*), `brain.mjs` (needs, scoring, goals, conversations, log), `events.mjs` (delivery, noise), `speech.mjs` (templates, speaking time), `dialog.mjs` (sentence in the dialogue bar), `memory.mjs`, `places.mjs` (place ids and names), `simulation.mjs` (ticks, live area), `describe.mjs` (texts of the detail view) | pure, testable in Node |
| `app/js/render/` | `camera.mjs` (zoom, pan), `autotile.mjs`, `ground.mjs`, `scene.mjs`, `worldmap.mjs` (what is drawn where), `figure.mjs` (look → pixels; all pure), `renderer.mjs` (canvas) | displays only |
| `app/js/main.mjs` | Vue app, controls, tick loop, smooth drawing | no domain logic |
| `app/config/` | `world.json`, `villages.json`, `npcs.json` | preferred place for change requests |
| `app/assets/` | generated tile set with figure templates, `tiles.json` (cells and colours of the looks), font | see `graphics.md` |
| `app/vendor/` | Vue global build | do not edit |
| `scripts/` | `serve.mjs` (dev server on all interfaces, so a phone in the same network can open it), `gen-sw.mjs` (service worker), `gen-tiles.mjs` with `tiles/` (tile set) | |

Data flow: seed + `app/config/` → `World` and `residents()` (never stored) → `Simulation` (state, stored) → `main.mjs` → renderer and Vue.
