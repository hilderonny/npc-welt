# 0016 – No day/night cycle; a closed app is a pause

- **Status:** accepted
- **Date:** 2026-12-04

## Context
The simulation needs a notion of time.

## Decision
It is always day. Time counts only simulation ticks. A hidden or closed app pauses; nothing is caught up afterwards. NPCs eat, drink and sleep when the need demands it, not by schedule.

## Rationale
Not recorded when the decision was made.

## Alternatives
- Catching up missed time on return: rejected.
