# 0026 – Speech: topics without memory, dialogue bar, medium talkiness

- **Status:** accepted
- **Date:** 2026-12-07
- **Note:** talking about memories starts with M12, not M5 (0030); since M5a greetings depend on memory (0031); the bar stays with one conversation (0036)

## Context
M4 introduced speaking before memory exists.

## Decision
- Topics: greeting, own needs, current activity, small talk about the place, farewell. Talking about memories only from M5 on.
- The dialogue bar at the bottom shows only the latest sentence of a visible NPC; the full history is in the log. A speaker bubble marks the speaker, "…" marks thinking.
- Talkiness is medium and adjustable in `app/config/world.json`.
- The own conversation does not count as noise.

## Rationale
Not recorded when the decision was made.

## Alternatives
- Not recorded when the decision was made.
