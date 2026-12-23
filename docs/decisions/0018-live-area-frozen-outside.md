# 0018 – Only the visible chunk and its neighbours are live

- **Status:** accepted
- **Date:** 2026-12-04

## Context
An unlimited world cannot be simulated completely.

## Decision
Only the chunk under the screen centre and its 8 neighbours are simulated. NPCs outside are frozen and continue when their area is live again. Nothing is simulated in the global view.

## Rationale
Bounded cost. Two runs may differ because scrolling decides the live area; this is accepted.

## Alternatives
- Not recorded when the decision was made.
