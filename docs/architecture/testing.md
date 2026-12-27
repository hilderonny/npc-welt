# Testing

| Command | Runs |
|---|---|
| `npm run check` | ESLint, Prettier (check only), all of `tests/*.test.mjs`; pre-commit hook and CI |
| `npm run test:meta` | only the checks of docs and instructions |
| `npm run test:e2e` | `tests/e2e/`: the app in Chromium through Playwright |
| `npm run fix` | formats, regenerates the tile set and `app/sw.js` (tests compare them) |

- Playwright is not a dependency: it is preinstalled in Claude's environment, so CI does not run `tests/e2e/`. Run it before committing changes in `app/`.
- `tests/meta.test.mjs` comes from the template and stays identical to it (0013).
- `tests/app-files.test.mjs` forbids `Math.random()`, `Date.now()`, `new Date()` and `performance.now()` in `app/js/core/`, `app/js/world/`, `app/js/sim/`.
- `tests/generator.test.mjs` holds the reference hash of a chunk, `tests/rng.test.mjs` fixed random values. A changed value means existing worlds change.
- `tests/talk.test.mjs` runs conversations on a small field without a world; use it as a pattern for behaviour tests.
- `tests/tileset.test.mjs` compares the pixels of the PNG, not its bytes: the compression may differ between Node versions.
- `tests/layers.mjs` provides the figure layers every `Simulation` needs.
- E2E tests reach the simulation through the Vue instance (`tests/e2e/speech.test.mjs`) to fast-forward it.
