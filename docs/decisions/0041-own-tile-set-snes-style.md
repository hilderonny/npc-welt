# 0041 – Own tile set in the style of 16-bit adventure games

- **Status:** accepted
- **Date:** 2026-12-27

## Context
The owner found the graphics too much like the NES era. Mockups of a painted, a 3D and two pixel styles were compared.

## Decision
- An own tile set, 16×16, in the style of adventure games on the Super Nintendo: transition tiles between grounds, large objects from several tiles, small palettes with dark outlines and light from the top left, animated water. No graphics from other games. Replaces 0022.
- Figures 16×24 with four viewing directions and a walk animation. Their look stays the saved combination of layers, only drawn differently, so recognition and saves are untouched.
- World data stays at one ground and one object per tile. Transitions, shadows, flowers and overlaps are derived while drawing and never saved.
- A tile exists only once in the sheet; only animated tiles have several frames.
- Decoration must not look solid if NPCs can walk through it: grass tufts, flowers and small stones yes; fences, barrels and jars only when they exist in the world.
- Parchment theme (0025) stays.
- Two milestones before M13, so that food is drawn in the new style: M20a world, M20b figures (replaces M9). Changes the order in 0039.
- Approved mockups: `plans/M20-mockups/`.

## Rationale
Tiles fit the generator and stay cheap; the look becomes far richer without touching the simulation.

## Alternatives
- Watercolour picture book, 3D diorama: a break with the pixel world; 3D also needs a library and more phone performance.
- Pixel art computed per pixel: no tile set, does not match the technique the owner wants.
