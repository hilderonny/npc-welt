# M4: Speaking

Done on 2026-12-07. Shortened translation of the German plan; the original is in git history (`docs/plaene/stufe-4-sprechen.md` at commit `0a9b6ae`). Where numbers differ, `docs/architecture/speech.md` describes what was built.

## 0. Read first
1. Principles: no direct communication, speech from templates, noise (0015, 0026, 0027).
2. Baseline: M0 to M3 done.

## 1. Decisions (binding)
| Topic | Decision |
|---|---|
| Topics | without memory: greeting, own needs, activity, small talk about the place, farewell |
| Dialogue bar | at the bottom in parchment style, above the detail view if open |
| Talkiness | medium, `speech.talkiness` in `app/config/world.json` |
| Own conversation | is not noise |
| Noise scale | 0–10000 like the needs |
| Called to be quiet | speak more quietly (patience ≥ 50) or end the conversation |
| Mutual greeting | the smaller id leads |
| Inside a house | residents of the same house can talk |

## 2. Target state
NPCs talk through events of the world. Speech appears in the dialogue bar, as a speaker bubble and in the log. Noise disturbs quiet and understanding; NPCs react with fixed scores.

## 3. Steps
1. Templates in `app/js/sim/speech.mjs`.
2. Delivery, range, obstacles, noise in `app/js/sim/events.mjs`.
3. Needs `social` and `quiet`, save version 3 with migration.
4. Actions `talk`, `reply`, `leave`, `hush` and the conversation in `app/js/sim/brain.mjs`.
5. Dialogue bar, speaker bubble, log texts, talkiness.

## 4. Tests
Templates, delivery, a complete conversation, timeout, "Wie bitte?", exact resume in the middle of a conversation, E2E for log and dialogue bar.

## 5. Docs
Concept documents, roadmap, `README.md`, `CLAUDE.md`.

## 6. Acceptance
- [x] `npm run check` green
- [x] Checked in the running app
- [x] Docs updated
