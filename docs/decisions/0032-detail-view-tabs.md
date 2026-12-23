# 0032 – Detail view with three tabs, memory strength as dots

- **Status:** accepted
- **Date:** 2026-12-23
- **Note:** two tabs instead of three (0035); dots and bullet lists stay

## Context
Memories need room in the detail view, which covers only half of the screen (0024).

## Decision
- Tabs "Zustand", "Erinnerungen", "Gedanken".
- Strength of a memory: five small round dots in the light brown of secondary text (`--ink-soft`).
- Thoughts and unprocessed experiences are bullet lists, newest first, without numbers.

## Rationale
Less scrolling. A graphic scale is clearer than words and needs less room. Numbers irritate when the newest entry is number 1.

## Alternatives
- One long list: much scrolling.
- Words from "fest" to "verblasst": not recognisable as a scale.
- Boxes, rising steps or a bar as the scale: shown as mockups, not chosen.
- Continuous numbering: grows long and says nothing.
