# CLAUDE.md – NPC-Welt

## Goal
Observation game (PWA): a huge pixel world generated from a seed, with villages and NPCs that decide, remember and learn. The owner only watches and requests changes; Claude implements them.
Product spec (German, authoritative): `docs/spec.md`.

**Start every session by reading `docs/status.md`.** Other docs only when needed (doc map).

## Commands
```
npm install
npm start          # http://127.0.0.1:8080
npm run fix        # format and regenerate app/sw.js, after EVERY change in app/
npm run check      # must be green before a commit (hook, CI)
npm run test:e2e   # UI in Chromium, after changes in app/
```

## Roles
- The owner decides goals, scope and everything users see; Claude proposes and implements.
- Decisions in `docs/decisions/` are binding.
- Missing detail: smallest sensible assumption, recorded as `assumption` (`docs/decisions/README.md`), continue. Ask only if a wrong guess is costly to undo.

## Workflow
1. **Plan** with the owner: `/plan-milestone` writes `plans/Mx-<name>.md`.
2. **Implement**: `/implement-plan` (owner: "Setze `plans/Mx-….md` um").
3. **Close** every session: `/close-session`.
4. **Lessons learned** (`LL`): `docs/lessons-learned.md`.

Small change requests need no plan: prefer `app/config/`, else code.
One session per milestone; subagents only for the milestone-end review and broad research (0007).
One branch with a pull request per session (0012).

## Rules
- Every fact lives in one place.
- Logic in `app/js/core/`, `app/js/world/`, `app/js/sim/` is pure: no DOM, no Vue, no clock, randomness only from `app/js/core/rng.mjs`, integers in the generator (tested).
- The reference hash in `tests/generator.test.mjs` changes only when announced: existing worlds change.
- Id lists (`GROUND`, `OBJECTS`): append only.
- Changed save structure → raise `SAVE_VERSION` and add a migration.
- Relative URLs only (GitHub Pages); no CDN, no runtime dependencies.
- Status never by colour alone; controls have `aria-label`.
- Testable rules get a test.
- Language: everything Claude reads (docs, plans, code, comments, commits) is English; UI, NPC speech, `README.md` and `docs/spec.md` are German. Terms: `docs/glossary.md`.
- Do not build: login, server, cloud sync, multiplayer, language models, day/night cycle.

## Changing instructions or the process
Before editing this file, `docs/meta/`, `plans/README.md` or `.claude/`: use `/change-process`.

## Doc map
| Question | File |
|---|---|
| Done, next | `docs/status.md` |
| Decisions | `docs/decisions/README.md` |
| Code, formats, rules | `docs/architecture/README.md` |
| German term ↔ identifier | `docs/glossary.md` |
| Plan format | `plans/README.md` |
| Instruction style, limits | `docs/meta/authoring.md` |
| History | `docs/archive.md` |
