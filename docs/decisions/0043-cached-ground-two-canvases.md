# 0043 – Cached pictures with still objects, two canvases

- **Status:** assumption
- **Date:** 2026-12-27

## Context
The plan M20a cached only the ground. In the forest over 1,000 tiles per frame were then drawn, about 33 ms instead of the target of 8 ms (4× CPU slowdown).

## Decision
- The cached blocks also contain what never changes: trees, houses, signposts, shadows. Crops, well, smoke and figures are still drawn in every frame.
- Tiles are drawn on their own canvas in sprite pixels, which the browser enlarges. The camera therefore moves in whole sprite pixels (2 CSS px).
- The sea on the world map moves too; the level is still not live.
- `crop_b` is a pumpkin. Bubbles are small paper notes as in the mockup. The chunk overview shows the roof colours of the normal view.

## Rationale
Below 5 ms everywhere, no gaps at any `devicePixelRatio`.

## Alternatives
- One canvas in screen resolution: about 10 ms in a village.
