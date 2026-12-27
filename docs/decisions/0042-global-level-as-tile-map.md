# 0042 – Global level is a map of tiles

- **Status:** accepted
- **Date:** 2026-12-27

## Context
In the global level (0020) a chunk is a dot of 4 px. With the new tile set (0041) it can be a real map.

## Decision
One chunk = one map tile, 32 CSS px: sea with coast, beach, desert, forest, mountains, villages as groups of houses with names. It replaces the dots; there are still three levels with two buttons, and the level is still not live.

## Rationale
The map is worth looking at and shows village names.

## Alternatives
- A fourth level that keeps the dots: more to operate, little use. The price is a smaller section, about 12 instead of 97 chunks across a phone.
