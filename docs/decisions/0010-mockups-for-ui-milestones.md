# 0010 – UI milestones are planned with mockups stored in the repository

- **Status:** accepted
- **Date:** 2026-12-22

## Context
In Zehnfinger (from M8) the owner wanted to see example screens before a plan was written. The first mockups lived only in Claude's project files and would not have reached a fresh session.

## Decision
- A milestone that changes what users see is planned with mockups: Claude draws example screens (light and dark if the app has both), the owner approves them before the plan is written.
- Approved images and the code that drew them go into `plans/Mx-mockups/`; the plan names them as the binding basis.
- Images of the finished result may go there too and be used in `README.md`.

## Rationale
Pictures settle look and layout faster than prose; in the repository they reach every session.

## Alternatives
- Mockups only in project files or chat: lost for the implementing session.
- Plan without mockups: look and layout are guessed.
