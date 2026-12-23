# 0005 – Milestone table is the only work list

- **Status:** accepted
- **Date:** 2026-12-22

## Context
From the project Zehnfinger (its decision 0037): `docs/status.md` had a milestone table plus "Next" and "Open questions" lists; ideas lived in prose and got lost. The owner wants one place to look.

## Decision
- The milestone table in `docs/status.md` is the only work list. Every idea gets a row with state `idea`, even if it may never be built; sessions without code are rows too.
- No separate "Next", todo or question lists. Row order is the intended order; a question that blocks a milestone goes into its row.
- `tests/meta.test.mjs` checks that `docs/status.md` has only the sections "Milestones" and "Now".

## Rationale
One list is found without searching and cannot contradict a second one.

## Alternatives
- "Next" and "Open questions" beside the table: two places for the same thing.
