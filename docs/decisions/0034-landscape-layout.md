# 0034 – Landscape: header top left, detail view on the right in full height

- **Status:** accepted
- **Date:** 2026-12-23

## Context
The owner found that the app is mainly used on PC screens in landscape. There the centred column (0021) and the detail view in the lower half (0024) cover the middle of the world.

## Decision
On PC screens and tablets the header is anchored top left; the detail view takes the full height on the right and keeps its width.

Assumptions by Claude:
- Applies in landscape from 960 px width. Below that, and in portrait, header and detail view do not fit side by side; the layout of 0021 and 0024 stays.
- The followed NPC stands in the middle of the area left of the detail view.
- Zoom buttons sit at the bottom right and the dialogue bar at the bottom centre of the free area.

## Rationale
The world stays visible in the middle, and the detail view shows more without scrolling.

## Alternatives
- Same layout for tablets in portrait: header and detail view would overlap.
