# 0021 – PWA with Vue 3 without a build step, world on Canvas

- **Status:** accepted
- **Date:** 2026-12-04
- **Note:** changed for wide landscape screens (0034)

## Context
The app is static, runs on GitHub Pages and is used mainly on phones.

## Decision
Vue 3 global build (`app/vendor/`) for the controls, Canvas 2D for the world, simulation as pure logic (later in a web worker). Portrait first; on wide screens the world fills the width and the controls stay a centred column. No CDN, no runtime dependencies.

## Rationale
Not recorded when the decision was made.

## Alternatives
- Not recorded when the decision was made.
