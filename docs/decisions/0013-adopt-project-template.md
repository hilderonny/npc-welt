# 0013 – Structure and process follow the template kiprojektvorlage

- **Status:** accepted
- **Date:** 2026-12-23

## Context
npc-welt was started before the template was applied, with its own German concept documents and roadmap. The owner wants the template as the common starting point for further development.

## Decision
- Decisions 0001 to 0011 are taken over from `hilderonny/kiprojektvorlage` (version 3) unchanged.
- `docs/konzept/` became `docs/spec.md` (requirements), `docs/decisions/` and `docs/architecture/`; `docs/fahrplan.md` became `docs/status.md`; stages 0 to 7 became M0 to M7 with the same numbers.
- `test/` and `e2e/` became `tests/` and `tests/e2e/`. Comments and test names are English.
- `npm run check` only checks and never writes files; `npm run fix` formats and regenerates `app/sw.js`.
- Deviations: `tests/meta.test.mjs` is kept identical to the template and therefore excluded from Prettier; workflow actions and Node are newer than in the template; the deploy job retries once.

## Rationale
One process for all projects of the owner; improvements can be carried back and forth. A check that rewrites files would let the pre-commit hook pass while the commit still holds the old content.

## Alternatives
- Keep the German concept beside the template structure: two places for the same facts.
