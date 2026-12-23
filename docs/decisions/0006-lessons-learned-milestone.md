# 0006 – Lessons learned is always the last milestone

- **Status:** accepted
- **Date:** 2026-12-22

## Context
In Zehnfinger, improvements to the process and the template came up during development and were collected only because the owner added a lessons-learned milestone by hand; it had to be renumbered each time a milestone was added.

## Decision
- The milestone table starts with a row `LL` "Lessons learned" that always stays the last row (tested). Its id has no number, so new milestones never renumber it.
- Its agenda is `docs/lessons-learned.md`. A process insight that may also help the template (something slowed down, had to be repeated or was missing) is added there as soon as it comes up, by the owner or by Claude (`/close-session`, `/change-process`).
- In that milestone the owner and Claude compare the project with the template `hilderonny/kiprojektvorlage` and carry accepted changes into the template.

## Rationale
A planned row is not forgotten; the agenda keeps insights from getting lost between sessions.

## Alternatives
- Only a rule to collect insights: nothing schedules the review.
- Only the milestone: insights from early sessions are forgotten by then.
